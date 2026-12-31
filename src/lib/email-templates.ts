import { baseUrl } from "@/lib/email";
import { formatEventDate } from "@/utils/dateUtils";

export interface EmailEvent {
  id: string;
  name: string;
  date?: string;
  location?: string;
  imageUrl?: string;
}

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const longDate = (date?: string) => formatEventDate(date, { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
const eventUrl = (id: string) => `${baseUrl()}/evento/${encodeURIComponent(id)}/`;

const button = (href: string, label: string) =>
  `<p style="margin:28px 0 0"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;border-radius:12px;background:#ff7a00;color:#ffffff;font-weight:600;text-decoration:none">${esc(label)}</a></p>`;
const rows = (items: Array<[string, string | undefined]>) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #e8ddd2">${items
    .filter(([, value]) => value)
    .map(([label, value]) => `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #e8ddd2;color:#5a6268;white-space:nowrap;vertical-align:top">${esc(label)}</td><td style="padding:12px 0;border-bottom:1px solid #e8ddd2;font-weight:600;text-align:right">${esc(value)}</td></tr>`)
    .join("")}</table>`;
const photo = (event: EmailEvent) =>
  /^https:\/\//.test(event.imageUrl ?? "")
    ? `<img src="${esc(event.imageUrl)}" alt="" width="536" style="display:block;width:100%;height:auto;margin-bottom:24px;border-radius:12px">`
    : "";

/** Moldura única dos e-mails: tabela e estilos no próprio elemento, porque muitos leitores ignoram CSS externo. */
function layout(title: string, preview: string, content: string, footer: string) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;background:#fff7ef;color:#343a40;font:16px/1.6 -apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="padding:20px 32px;background:#ff7a00;color:#ffffff;font-size:24px;font-weight:700">Tixio</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">${esc(title)}</h1>${content}</td></tr>
</table><p style="max-width:536px;margin:20px auto 0;color:#5a6268;font-size:13px">${footer}</p></td></tr></table></body></html>`;
}

const settingsFooter = `Você recebe este aviso porque tem uma conta na Tixio. <a href="${baseUrl()}/configuracoes/" style="color:#b85600">Escolher o que recebo</a>`;

export function purchaseEmail(input: { event: EmailEvent; name?: string; quantity: number; ticketType?: string | null; total: number; code: string; guest: boolean }) {
  const { event } = input;
  const title = "Seu ingresso está garantido";
  return {
    subject: `Seu ingresso para ${event.name}`,
    html: layout(title, `${event.name}, ${longDate(event.date)}`,
      `${photo(event)}<p style="margin:0">${input.name ? `Oi, ${esc(input.name.split(" ")[0])}! ` : ""}O pagamento foi aprovado. Mostre o QR Code abaixo na entrada.</p>
<p style="margin:24px 0 0;text-align:center"><img src="cid:qrcode" alt="QR Code do ingresso" width="220" height="220"><br><span style="color:#5a6268;font-size:13px">Código: ${esc(input.code)}</span></p>
${rows([["Evento", event.name], ["Data", longDate(event.date)], ["Local", event.location], ["Ingressos", `${input.quantity}${input.ticketType ? ` (${input.ticketType})` : ""}`], ["Total pago", brl(input.total)]])}
${input.guest ? button(eventUrl(event.id), "Ver o evento") : button(`${baseUrl()}/usuario/`, "Ver meus ingressos")}`,
      "Este é o comprovante da sua compra. Guarde este e-mail até o dia do evento."),
    text: `${title}\n\n${event.name}\n${longDate(event.date)}\n${event.location ?? ""}\n${input.quantity} ingresso(s), ${brl(input.total)}\nCódigo: ${input.code}\n\n${eventUrl(event.id)}`,
  };
}

export function refundEmail(input: { eventId: string; eventName: string; name?: string; total: number }) {
  const title = "Sua compra foi devolvida";
  const reason = `Não foi possível garantir seus ingressos para ${input.eventName}, porque eles acabaram ou o evento saiu do ar antes da confirmação.`;
  const refund = `O valor de ${brl(input.total)} foi devolvido no mesmo cartão. O prazo para aparecer na fatura depende do banco.`;
  return {
    subject: `${title}: ${input.eventName}`,
    html: layout(title, input.eventName, `<p style="margin:0">${input.name ? `Oi, ${esc(input.name.split(" ")[0])}. ` : ""}${esc(reason)}</p><p>${esc(refund)}</p>${button(`${baseUrl()}/evento/`, "Ver outros eventos")}`,
      "Você recebe este aviso porque fez uma compra na Tixio."),
    text: `${title}\n\n${reason}\n${refund}\n\n${baseUrl()}/evento/`,
  };
}

export function saleEmail(input: { event: EmailEvent; quantity: number; total: number; buyerName?: string | null; remaining: number }) {
  const title = `Você vendeu ${input.quantity} ${input.quantity === 1 ? "ingresso" : "ingressos"}`;
  return {
    subject: `Nova venda: ${input.event.name}`,
    html: layout(title, `${input.event.name}, ${brl(input.total)}`,
      `${rows([["Evento", input.event.name], ["Comprador", input.buyerName ?? undefined], ["Valor", brl(input.total)], ["Ingressos restantes", String(input.remaining)]])}${button(`${baseUrl()}/dashboard/`, "Abrir o painel")}`,
      settingsFooter),
    text: `${title}\n${input.event.name}\nValor: ${brl(input.total)}\nRestam ${input.remaining} ingressos\n\n${baseUrl()}/dashboard/`,
  };
}

export function reminderEmail(event: EmailEvent, quantity: number) {
  const title = "É amanhã!";
  return {
    subject: `Amanhã: ${event.name}`,
    html: layout(title, `${event.name} é amanhã`,
      `${photo(event)}<p style="margin:0">Separe um documento com foto e deixe o QR Code do ingresso à mão.</p>${rows([["Evento", event.name], ["Data", longDate(event.date)], ["Local", event.location], ["Ingressos", String(quantity)]])}${button(eventUrl(event.id), "Ver como chegar")}`,
      settingsFooter),
    text: `${title}\n${event.name}\n${longDate(event.date)}\n${event.location ?? ""}\n\n${eventUrl(event.id)}`,
  };
}

export function eventChangedEmail(event: EmailEvent, before: { date?: string; location?: string }) {
  const title = "Seu evento mudou";
  const changes: Array<[string, string | undefined]> = [["Evento", event.name]];
  if (before.date !== event.date) changes.push(["Data anterior", longDate(before.date)], ["Nova data", longDate(event.date)]);
  if (before.location !== event.location) changes.push(["Local anterior", before.location], ["Novo local", event.location]);
  return {
    subject: `Mudança em ${event.name}`,
    html: layout(title, `Confira o que mudou em ${event.name}`,
      `<p style="margin:0">O organizador atualizou o evento. Seu ingresso continua valendo.</p>${rows(changes)}${button(eventUrl(event.id), "Ver o evento")}`, settingsFooter),
    text: `${title}\n${changes.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\n${eventUrl(event.id)}`,
  };
}

export function promotionEmail(events: Array<EmailEvent & { price: number }>, unsubscribePage: string) {
  const title = "Eventos que combinam com você";
  const list = events.map((event) =>
    `<div style="margin-top:24px">${photo(event)}<strong style="font-size:18px">${esc(event.name)}</strong><br><span style="color:#5a6268">${esc(longDate(event.date))}<br>${esc(event.location)}</span><br>A partir de <strong>${esc(brl(event.price))}</strong>${button(eventUrl(event.id), "Quero ir")}</div>`).join("");
  return {
    subject: `${events[0].name} e mais eventos para você`,
    html: layout(title, events.map((event) => event.name).join(", "), list,
      `Você pediu para receber ofertas da Tixio. <a href="${esc(unsubscribePage)}" style="color:#b85600">Não quero mais receber</a>`),
    text: `${title}\n\n${events.map((event) => `${event.name}\n${longDate(event.date)}\n${eventUrl(event.id)}`).join("\n\n")}\n\nNão quero mais receber: ${unsubscribePage}`,
  };
}

export function organizerEmail(title: string, event: EmailEvent, items: Array<[string, string]>) {
  return {
    subject: `${title}: ${event.name}`,
    html: layout(title, event.name, `${rows([["Evento", event.name], ...items])}${button(`${baseUrl()}/dashboard/`, "Abrir o painel")}`,
      "Você criou esta automação no painel da Tixio e pode excluir quando quiser."),
    text: `${title}\n${event.name}\n${items.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\n${baseUrl()}/dashboard/`,
  };
}

export function testEmail() {
  const title = "Seus e-mails estão funcionando";
  return {
    subject: title,
    html: layout(title, "Teste enviado pelas configurações", `<p style="margin:0">É por aqui que chegam os comprovantes, lembretes e avisos dos seus eventos.</p>${button(`${baseUrl()}/evento/`, "Ver eventos")}`, settingsFooter),
    text: `${title}\n\nÉ por aqui que chegam os comprovantes, lembretes e avisos dos seus eventos.`,
  };
}
