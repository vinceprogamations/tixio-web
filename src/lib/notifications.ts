import QRCode from "qrcode";
import { after } from "next/server";
import { FieldPath, FieldValue, type DocumentData, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { getAccountEmail } from "@/lib/request-auth";
import { brazilDay } from "@/lib/brazil-day";
import { sendEmail, unsubscribeLinks, type Email, type EmailResult } from "@/lib/email";
import { csvCell } from "@/utils/csv";
import {
  brl, eventChangedEmail, organizerEmail, promotionEmail, purchaseEmail, refundEmail, reminderEmail, saleEmail, type EmailEvent,
} from "@/lib/email-templates";

const DAY = 24 * 60 * 60 * 1000;
/** Plano gratuito do Resend: 100 e-mails por dia. Reservamos parte para comprovantes de compra. */
const DAILY_PROMOTIONS = 40;
/** Automações aceitam qualquer endereço, então cada organizador tem um teto por execução. */
const AUTOMATIONS_PER_ORGANIZER = 5;
/** Comprovantes e avisos refeitos por dia, de cada tipo. */
const RETRIES_PER_DAY = 20;
/** Depois disso o endereço é dado como recusado, para não ocupar a fila dos outros. */
const MAX_ATTEMPTS = 3;
/** Dias depois do evento em que os relatórios agendados ainda saem. */
const REPORT_DAYS_AFTER = 7;
const PAGE = 200;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export { brazilDay };

const toEmailEvent = (id: string, event: DocumentData): EmailEvent => ({
  id,
  name: event.eventName || event.organizerName || "Evento",
  date: event.date,
  location: event.location,
  imageUrl: event.imageUrl,
});
/** Um cadastro malformado é registrado e pulado, sem impedir os envios das outras pessoas. */
async function eachSafely<T extends { id: string }>(items: T[], task: (item: T) => Promise<unknown>) {
  for (const item of items) {
    await task(item).catch((error) => console.error("Aviso pulado:", item.id, error instanceof Error ? error.message : error));
  }
}
const getUser = async (uid: string) => (await adminDb.collection("users").doc(uid).get()).data();
/** Sem escolha salva, os avisos do serviço ficam ligados e os promocionais, desligados. */
const wants = (user: DocumentData | undefined, option: "emailNotifications" | "eventReminders") => user?.preferences?.[option] !== false;

/** Roda depois da resposta, para o comprador não esperar o e-mail sair. */
export function inBackground(task: () => Promise<unknown>) {
  const safe = () => task().catch((error) => console.error("Falha ao avisar por e-mail:", error));
  try {
    after(safe);
  } catch {
    void safe(); // fora de uma requisição do Next, como nos testes
  }
}

/** Comprovante com QR Code para quem comprou e aviso de venda para o organizador. */
export async function notifyPurchase(paymentIntentId: string, amountPaid: number) {
  const ticketRef = adminDb.collection("tickets").doc(paymentIntentId);
  const ticket = (await ticketRef.get()).data();
  if (!ticket) return;
  const [event, buyer, organizer, organizerAddress] = await Promise.all([
    adminDb.collection("events").doc(ticket.eventId).get().then((doc) => doc.data()),
    getUser(ticket.userUid),
    getUser(ticket.organizerUid),
    getAccountEmail(ticket.organizerUid),
  ]);
  if (!event) return;
  const info = toEmailEvent(ticket.eventId, event);

  const qr = (await QRCode.toBuffer(ticket.code, { width: 440, margin: 2, errorCorrectionLevel: "M" })).toString("base64");
  const receipt = await sendEmail({
    key: `compra_${paymentIntentId}`,
    to: ticket.buyerEmail,
    attachments: [{ filename: "ingresso.png", content: qr, content_id: "qrcode" }],
    ...purchaseEmail({
      event: info,
      name: ticket.buyerName,
      quantity: ticket.quantity,
      ticketType: ticket.ticketType,
      total: amountPaid,
      code: ticket.code,
      guest: buyer?.status === "guest",
    }),
  });
  // O comprovante que falhou fica marcado para a rotina diária tentar de novo
  const attempts = Number(ticket.receiptAttempts || 0) + 1;
  if (receipt === "failed" && attempts < MAX_ATTEMPTS) await ticketRef.update({ receiptPending: amountPaid, receiptAttempts: attempts });
  else if (ticket.receiptPending) await ticketRef.update({ receiptPending: FieldValue.delete(), receiptAttempts: FieldValue.delete() });

  if (organizerAddress && wants(organizer, "emailNotifications")) {
    await sendEmail({
      key: `venda_${paymentIntentId}`,
      to: organizerAddress,
      ...saleEmail({ event: info, quantity: ticket.quantity, total: ticket.price, buyerName: ticket.buyerName, remaining: Number(event.tickets || 0) }),
    });
  }
  await runAutomations({ eventId: ticket.eventId, alertsOnly: true, conditions: ["sales_reach"] });
}

/** Explica a compra que foi paga, mas devolvida porque não havia mais ingresso. */
export async function notifyRefund({ id, eventId, email, name, amount }: { id: string; eventId: string; email: string; name?: string; amount: number }) {
  const event = (await adminDb.collection("events").doc(eventId).get()).data();
  return sendEmail({ key: `devolucao_${id}`, to: email, ...refundEmail({ eventId, eventName: event?.eventName || "o evento", name, total: amount }) });
}

/** Avisa um comprador e guarda no ingresso o que ele já sabe. Em falha, o aviso fica marcado para nova tentativa. */
async function notifyTicketChange(doc: QueryDocumentSnapshot, info: EmailEvent, known: { date?: string; location?: string }) {
  const ticket = doc.data();
  if (known.date === info.date && known.location === info.location) {
    if (ticket.changePending) await doc.ref.update({ changePending: FieldValue.delete() });
    return false;
  }
  let result: EmailResult = "skipped";
  const notices = Number(ticket.notices || 0) + 1; // a data pode ir e voltar: cada mudança tem o próprio número
  if (wants(await getUser(ticket.userUid), "emailNotifications")) {
    const change = Buffer.from(`${known.date}|${known.location}|${info.date}|${info.location}`).toString("base64url").slice(0, 400);
    result = await sendEmail({ key: `mudanca_${doc.id}_${notices}_${change}`, to: ticket.buyerEmail, ...eventChangedEmail(info, known) });
  }
  const attempts = Number(ticket.changeAttempts || 0) + 1;
  await doc.ref.update(result === "failed"
    ? { ...(attempts < MAX_ATTEMPTS ? { changePending: true, changeAttempts: attempts } : { changePending: FieldValue.delete(), changeAttempts: FieldValue.delete() }), notifiedEvent: { date: known.date ?? null, location: known.location ?? null } }
    : { changePending: FieldValue.delete(), changeAttempts: FieldValue.delete(), notices, notifiedEvent: { date: info.date ?? null, location: info.location ?? null } });
  return result === "sent";
}

/** Avisa quem já comprou quando muda a data ou o local. O ingresso guarda o que foi avisado por último. */
export async function notifyEventChange(eventId: string, before: { date?: string; location?: string }) {
  const event = (await adminDb.collection("events").doc(eventId).get()).data();
  if (!event) return 0;
  const info = toEmailEvent(eventId, event);
  const tickets = await adminDb.collection("tickets").where("eventId", "==", eventId).get();
  let sent = 0;
  await eachSafely(tickets.docs, async (doc) => {
    if (await notifyTicketChange(doc, info, doc.data().notifiedEvent ?? before)) sent++;
  });
  return sent;
}

/** Refaz os comprovantes e os avisos de mudança que falharam. */
export async function retryPending() {
  const collection = adminDb.collection("tickets");
  const [receipts, changes] = await Promise.all([
    collection.where("receiptPending", ">", 0).limit(RETRIES_PER_DAY).get(),
    collection.where("changePending", "==", true).limit(RETRIES_PER_DAY).get(),
  ]);
  await eachSafely(receipts.docs, (doc) => notifyPurchase(doc.id, doc.data().receiptPending));
  await eachSafely(changes.docs, async (doc) => {
    const { eventId, notifiedEvent } = doc.data();
    const event = (await adminDb.collection("events").doc(eventId).get()).data();
    if (event) await notifyTicketChange(doc, toEmailEvent(eventId, event), notifiedEvent);
  });
  return receipts.size + changes.size;
}

/** Lembrete na véspera para cada ingresso. */
export async function sendReminders(now = Date.now()) {
  const tomorrow = brazilDay(now + DAY);
  const events = await adminDb.collection("events").where("date", "==", tomorrow).get();
  const results: EmailResult[] = [];
  for (const doc of events.docs) {
    const event = doc.data();
    if (event.draft === true) continue; // com as vendas desativadas, o evento continua para quem comprou
    const tickets = await adminDb.collection("tickets").where("eventId", "==", doc.id).get();
    await eachSafely(tickets.docs, async (ticket) => {
      const { userUid, buyerEmail, quantity } = ticket.data();
      if (!wants(await getUser(userUid), "eventReminders")) return;
      results.push(await sendEmail({ key: `lembrete_${ticket.id}_${tomorrow}`, to: buyerEmail, ...reminderEmail(toEmailEvent(doc.id, event), quantity) }));
    });
  }
  return results;
}

/** Toda quinta-feira, três eventos escolhidos pela cidade e pelos interesses. Só para quem pediu. */
export async function sendPromotions(now = Date.now()) {
  const today = brazilDay(now);
  if (new Date(`${today}T12:00:00Z`).getUTCDay() !== 4) return [];

  const upcoming = (await adminDb.collection("events").where("date", ">", today).orderBy("date").limit(100).get()).docs
    .map((doc) => ({ id: doc.id, data: doc.data() }))
    .filter(({ data }) => data.active !== false && data.draft !== true && Number(data.tickets) > 0);
  if (upcoming.length === 0) return [];
  // Passando do limite diário, cada semana começa em um ponto diferente da lista
  const subscribers = (await adminDb.collection("users").where("preferences.promotionalEmails", "==", true).get()).docs;
  const start = subscribers.length > DAILY_PROMOTIONS ? (Math.floor(now / (7 * DAY)) * DAILY_PROMOTIONS) % subscribers.length : 0;
  const users = [...subscribers.slice(start), ...subscribers.slice(0, start)].slice(0, DAILY_PROMOTIONS);
  const results: EmailResult[] = [];
  await eachSafely(users, async (doc) => {
    const user = doc.data();
    const address = await getAccountEmail(doc.id);
    const links = unsubscribeLinks(doc.id);
    if (!address || !links) return;
    const score = (event: DocumentData) => {
      const categories: unknown[] = Array.isArray(event.categories) ? event.categories : [event.category];
      const interests: unknown[] = Array.isArray(user.interests) ? user.interests : [];
      return (interests.some((interest) => categories.includes(interest)) ? 2 : 0) + (user.city && String(event.location ?? "").includes(user.city) ? 1 : 0);
    };
    const chosen = [...upcoming].sort((a, b) => score(b.data) - score(a.data)).slice(0, 3)
      .map(({ id, data }) => ({ ...toEmailEvent(id, data), price: Number(data.price || 0) * (1 + Number(data.feePercent || 0) / 100) }));
    results.push(await sendEmail({ key: `ofertas_${doc.id}_${today}`, to: address, unsubscribeUrl: links.oneClick, ...promotionEmail(chosen, links.page) }));
  });
  return results;
}

/** Relatórios agendados e alertas que o organizador criou no painel. `conditions` limita os alertas ao que acabou de acontecer. */
export async function runAutomations({ eventId, alertsOnly = false, conditions, now = Date.now() }: { eventId?: string; alertsOnly?: boolean; conditions?: string[]; now?: number } = {}) {
  const collection = adminDb.collection("automations");
  const automations: QueryDocumentSnapshot[] = [];
  if (eventId) {
    const owner = (await adminDb.collection("events").doc(eventId).get()).data()?.organizerUid;
    if (!owner) return [];
    automations.push(...(await collection.where("eventId", "==", eventId).where("organizerUid", "==", owner).get()).docs);
  } else {
    for (let page: QueryDocumentSnapshot[] = [], first = true; first || page.length === PAGE; first = false) {
      const ordered = collection.orderBy(FieldPath.documentId()).limit(PAGE);
      page = (await (first ? ordered : ordered.startAfter(page[page.length - 1])).get()).docs;
      automations.push(...page);
    }
  }
  const today = brazilDay(now);
  const weekday = WEEKDAYS[new Date(`${today}T12:00:00Z`).getUTCDay()];
  const results: EmailResult[] = [];
  const sentBy = new Map<string, number>();

  await eachSafely(automations, async (doc) => {
    const automation = doc.data();
    const organizerUid = automation.organizerUid;
    if ((sentBy.get(organizerUid) ?? 0) >= AUTOMATIONS_PER_ORGANIZER) return;
    const deliver = async (email: Email) => {
      const result = await sendEmail(email);
      if (result === "sent") sentBy.set(organizerUid, (sentBy.get(organizerUid) ?? 0) + 1);
      results.push(result);
    };
    const config = automation.config ?? {};
    const isAlert = automation.type === "trigger_alert";
    if (automation.active === false || (alertsOnly && !isAlert)) return;
    if (isAlert && (config.action !== "email" || (conditions && !conditions.includes(config.condition)))) return;
    // Ler todos os ingressos a cada venda ou entrada custa caro: o alerta que já saiu não precisa disso
    if (isAlert && (await adminDb.collection("emailLog").doc(`alerta_${doc.id}`).get()).data()?.status === "sent") return;
    const due = isAlert || config.schedule === "daily" || (config.schedule === "weekly" && config.scheduleDay === weekday) || (config.schedule === "monthly" && today.endsWith("-01"));
    if (!due) return;

    const event = (await adminDb.collection("events").doc(automation.eventId).get()).data();
    if (!event || event.organizerUid !== automation.organizerUid) return;
    if (!isAlert && event.date < brazilDay(now - REPORT_DAYS_AFTER * DAY)) return;
    const tickets = (await adminDb.collection("tickets").where("eventId", "==", automation.eventId).get()).docs.map((item) => item.data());
    const sold = tickets.reduce((sum, ticket) => sum + Number(ticket.quantity || 1), 0);
    const checkedIn = tickets.filter((ticket) => ticket.checkedIn || ticket.status === "validado").reduce((sum, ticket) => sum + Number(ticket.quantity || 1), 0);
    const revenue = tickets.reduce((sum, ticket) => sum + Number(ticket.price || 0), 0);
    const capacity = sold + Number(event.tickets || 0);
    const summary: Array<[string, string]> = [
      ["Ingressos vendidos", `${sold} de ${capacity}`], ["Receita", brl(revenue)], ["Check-ins", `${checkedIn} de ${sold}`],
    ];
    const info = toEmailEvent(automation.eventId, event);

    if (isAlert) {
      const target = Number(String(config.conditionValue).replace(",", "."));
      if (!(target > 0)) return;
      const lastSale = Math.max(0, ...tickets.map((ticket) => ticket.createdAt?.toMillis?.() ?? 0));
      const reached =
        (config.condition === "sales_reach" && capacity > 0 && (sold / capacity) * 100 >= target) ||
        (config.condition === "sales_stop" && lastSale > 0 && Number(event.tickets) > 0 && event.date >= today && now - lastSale >= target * 3_600_000) ||
        (config.condition === "checkins_reach" && checkedIn >= target);
      if (reached) await deliver({ key: `alerta_${doc.id}`, to: config.actionValue, ...organizerEmail(automation.name || "Alerta do evento", info, summary) });
      return;
    }

    const csv = [["Nome", "E-mail", "Tipo", "Quantidade", "Valor", "Check-in"], ...tickets.map((ticket) => [
      ticket.buyerName, ticket.buyerEmail, ticket.ticketType, ticket.quantity, Number(ticket.price || 0).toFixed(2), ticket.checkedIn ? "Sim" : "Não",
    ])].map((line) => line.map(csvCell).join(",")).join("\n");
    await deliver({
      key: `relatorio_${doc.id}_${today}`,
      to: config.email,
      ...organizerEmail(automation.name || "Relatório do evento", info, summary),
      ...(config.reportType === "participants" && { attachments: [{ filename: "participantes.csv", content: Buffer.from(`\ufeff${csv}`).toString("base64") }] }),
    });
  });
  return results;
}
