import QRCode from "qrcode";
import { after } from "next/server";
import type { DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { getAccountEmail } from "@/lib/request-auth";
import { sendEmail, unsubscribeLinks, type Email, type EmailResult } from "@/lib/email";
import {
  brl, eventChangedEmail, organizerEmail, promotionEmail, purchaseEmail, reminderEmail, saleEmail, type EmailEvent,
} from "@/lib/email-templates";

const DAY = 24 * 60 * 60 * 1000;
/** Plano gratuito do Resend: 100 e-mails por dia. Reservamos parte para comprovantes de compra. */
const DAILY_PROMOTIONS = 40;
/** Automações aceitam qualquer endereço, então cada organizador tem um teto por execução. */
const AUTOMATIONS_PER_ORGANIZER = 5;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export const brazilDay = (time: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(time);

const toEmailEvent = (id: string, event: DocumentData): EmailEvent => ({
  id,
  name: event.eventName || event.organizerName || "Evento",
  date: event.date,
  location: event.location,
  imageUrl: event.imageUrl,
});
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
  const ticket = (await adminDb.collection("tickets").doc(paymentIntentId).get()).data();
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
  await sendEmail({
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

  if (organizerAddress && wants(organizer, "emailNotifications")) {
    await sendEmail({
      key: `venda_${paymentIntentId}`,
      to: organizerAddress,
      ...saleEmail({ event: info, quantity: ticket.quantity, total: ticket.price, buyerName: ticket.buyerName, remaining: Number(event.tickets || 0) }),
    });
  }
  await runAutomations({ eventId: ticket.eventId, alertsOnly: true });
}

/** Avisa quem já comprou quando muda a data ou o local. O ingresso guarda o que foi avisado por último. */
export async function notifyEventChange(eventId: string, before: { date?: string; location?: string }) {
  const event = (await adminDb.collection("events").doc(eventId).get()).data();
  if (!event) return 0;
  const info = toEmailEvent(eventId, event);
  const tickets = await adminDb.collection("tickets").where("eventId", "==", eventId).get();
  let sent = 0;
  for (const doc of tickets.docs) {
    const ticket = doc.data();
    const known = ticket.notifiedEvent ?? before;
    if (known.date === event.date && known.location === event.location) continue;
    if (wants(await getUser(ticket.userUid), "emailNotifications")) {
      const change = Buffer.from(`${known.date}|${known.location}|${event.date}|${event.location}`).toString("base64url").slice(0, 400);
      if ((await sendEmail({ key: `mudanca_${doc.id}_${change}`, to: ticket.buyerEmail, ...eventChangedEmail(info, known) })) === "sent") sent++;
    }
    await doc.ref.update({ notifiedEvent: { date: event.date ?? null, location: event.location ?? null } });
  }
  return sent;
}

/** Lembrete na véspera para cada ingresso. */
export async function sendReminders(now = Date.now()) {
  const tomorrow = brazilDay(now + DAY);
  const events = await adminDb.collection("events").where("date", "==", tomorrow).get();
  const results: EmailResult[] = [];
  for (const doc of events.docs) {
    const event = doc.data();
    if (event.active === false || event.draft === true) continue;
    const tickets = await adminDb.collection("tickets").where("eventId", "==", doc.id).get();
    for (const ticket of tickets.docs) {
      const { userUid, buyerEmail, quantity } = ticket.data();
      if (!wants(await getUser(userUid), "eventReminders")) continue;
      results.push(await sendEmail({ key: `lembrete_${ticket.id}_${tomorrow}`, to: buyerEmail, ...reminderEmail(toEmailEvent(doc.id, event), quantity) }));
    }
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
  const users = await adminDb.collection("users").where("preferences.promotionalEmails", "==", true).limit(DAILY_PROMOTIONS).get();
  const results: EmailResult[] = [];
  for (const doc of users.docs) {
    const user = doc.data();
    const address = await getAccountEmail(doc.id);
    const links = unsubscribeLinks(doc.id);
    if (!address || !links) continue;
    const score = (event: DocumentData) => {
      const categories: string[] = event.categories ?? [event.category];
      return (user.interests?.some((interest: string) => categories.includes(interest)) ? 2 : 0) + (user.city && event.location?.includes(user.city) ? 1 : 0);
    };
    const chosen = [...upcoming].sort((a, b) => score(b.data) - score(a.data)).slice(0, 3)
      .map(({ id, data }) => ({ ...toEmailEvent(id, data), price: Number(data.price || 0) * (1 + Number(data.feePercent || 0) / 100) }));
    if (chosen.length === 0) break;
    results.push(await sendEmail({ key: `ofertas_${doc.id}_${today}`, to: address, unsubscribeUrl: links.oneClick, ...promotionEmail(chosen, links.page) }));
  }
  return results;
}

// Aspas simples no início impedem que o Excel execute um nome digitado como fórmula
const csvCell = (value: unknown) => `"${String(value ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

/** Relatórios agendados e alertas que o organizador criou no painel. */
export async function runAutomations({ eventId, alertsOnly = false, now = Date.now() }: { eventId?: string; alertsOnly?: boolean; now?: number } = {}) {
  const collection = adminDb.collection("automations");
  const automations = await (eventId ? collection.where("eventId", "==", eventId) : collection).limit(200).get();
  const today = brazilDay(now);
  const weekday = WEEKDAYS[new Date(`${today}T12:00:00Z`).getUTCDay()];
  const results: EmailResult[] = [];
  const sentBy = new Map<string, number>();

  for (const doc of automations.docs) {
    const automation = doc.data();
    const organizerUid = automation.organizerUid;
    if ((sentBy.get(organizerUid) ?? 0) >= AUTOMATIONS_PER_ORGANIZER) continue;
    const deliver = async (email: Email) => {
      const result = await sendEmail(email);
      if (result === "sent") sentBy.set(organizerUid, (sentBy.get(organizerUid) ?? 0) + 1);
      results.push(result);
    };
    const config = automation.config ?? {};
    const isAlert = automation.type === "trigger_alert";
    if (automation.active === false || (alertsOnly && !isAlert)) continue;
    if (isAlert && config.action !== "email") continue;
    const due = isAlert || config.schedule === "daily" || (config.schedule === "weekly" && config.scheduleDay === weekday) || (config.schedule === "monthly" && today.endsWith("-01"));
    if (!due) continue;

    const event = (await adminDb.collection("events").doc(automation.eventId).get()).data();
    if (!event || event.organizerUid !== automation.organizerUid) continue;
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
      if (!(target > 0)) continue;
      const lastSale = Math.max(0, ...tickets.map((ticket) => ticket.createdAt?.toMillis?.() ?? 0));
      const reached =
        (config.condition === "sales_reach" && capacity > 0 && (sold / capacity) * 100 >= target) ||
        (config.condition === "sales_stop" && lastSale > 0 && Number(event.tickets) > 0 && event.date >= today && now - lastSale >= target * 3_600_000) ||
        (config.condition === "checkins_reach" && checkedIn >= target);
      if (reached) await deliver({ key: `alerta_${doc.id}`, to: config.actionValue, ...organizerEmail(automation.name || "Alerta do evento", info, summary) });
      continue;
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
  }
  return results;
}
