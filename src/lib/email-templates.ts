import { baseUrl } from "@/lib/email";
import { calendarEvent } from "@/utils/calendar";
import { formatEventDate } from "@/utils/dateUtils";

export interface EmailEvent {
  id: string;
  name: string;
  date?: string;
  location?: string;
  imageUrl?: string;
}
type Row = [label: string, value: string | undefined];

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const longDate = (date?: string) => formatEventDate(date, { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
const plural = (count: number) => `${count} ${count === 1 ? "ingresso" : "ingressos"}`;
const firstName = (name?: string) => (name ? `${name.trim().split(" ")[0]}, ` : "");
/** Começa a frase com maiúscula mesmo quando não há nome para abrir. */
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const eventUrl = (id: string) => `${baseUrl()}/evento/${encodeURIComponent(id)}/`;
const mapUrl = (location: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

/** Corta a foto no tamanho certo e em JPG: o Outlook não mostra WebP. */
function photoUrl(url: string, width: number, height: number) {
  if (url.includes("res.cloudinary.com/")) return url.replace("/image/upload/", `/image/upload/c_fill,w_${width},h_${height},f_jpg,q_80/`);
  if (!url.startsWith("https://images.unsplash.com/")) return url;
  const photo = new URL(url);
  photo.search = new URLSearchParams({ w: String(width), h: String(height), fit: "crop", fm: "jpg", q: "80" }).toString();
  return photo.toString();
}

/*
 * Peças dos e-mails. O estilo vai em cada elemento e a estrutura em tabelas, porque muitos leitores ignoram CSS externo.
 * As classes só servem para o modo escuro e para telas estreitas, onde há suporte.
 */
const FONT = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const DISPLAY = "font-family:Poppins,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const INK = "color:#231a14";
const MUTED = "color:#6b5f56";
const LINE = "1px solid #f0e4d8";
const TABLE = `role="presentation" cellpadding="0" cellspacing="0" border="0"`;

const link = (href: string, label: string) =>
  `<a class="lk" href="${esc(href)}" style="color:#b84700;font-weight:600;text-decoration:none">${esc(label)}</a>`;
const button = (href: string, label: string) =>
  `<table ${TABLE} align="center" style="margin:32px auto 0"><tr><td align="center" bgcolor="#c94c00" style="border-radius:999px;background:#c94c00"><a href="${esc(href)}" style="display:inline-block;padding:16px 36px;border-radius:999px;color:#ffffff;font-size:17px;font-weight:700;line-height:1.2;text-decoration:none">${esc(label)}</a></td></tr></table>`;
const links = (items: Array<string | false | undefined>) => {
  const shown = items.filter(Boolean);
  return shown.length ? `<p style="margin:20px 0 0;font-size:15px;line-height:2;text-align:center">${shown.join(`<span class="mu" style="${MUTED}"> &nbsp;·&nbsp; </span>`)}</p>` : "";
};
const mapLink = (event: EmailEvent) => event.location && link(mapUrl(event.location), "Abrir no mapa");
const agendaLink = (event: EmailEvent) => {
  const agenda = event.date && calendarEvent({ name: event.name, date: event.date, location: event.location ?? "" });
  return agenda ? link(agenda.google, "Adicionar ao Google Agenda") : undefined;
};

/** Cartão branco; `flush` deixa a foto encostar nas bordas. */
const card = (content: string, flush = false) =>
  `<table ${TABLE} width="100%" class="cd" bgcolor="#ffffff" style="margin-top:32px;border-collapse:separate;border-radius:24px;background:#ffffff;overflow:hidden"><tr><td class="${flush ? "" : "pd"}" style="padding:${flush ? "0" : "32px"}">${content}</td></tr></table>`;
const padded = (content: string, padding = "28px 32px 32px") => `<div class="pd" style="padding:${padding}">${content}</div>`;
const photo = (event: EmailEvent, height = 338) =>
  /^https:\/\//.test(event.imageUrl ?? "")
    ? `<img src="${esc(photoUrl(event.imageUrl!, 1200, height * 2))}" alt="${esc(`Foto de ${event.name}`)}" width="600" style="display:block;width:100%;height:auto;border:0">`
    : "";
const eventHeading = (event: EmailEvent) =>
  `${event.date ? `<p class="ac" style="margin:0 0 8px;color:#b84700;font-size:14px;font-weight:700">${esc(sentence(longDate(event.date)))}</p>` : ""}<h2 class="in" style="margin:0;${DISPLAY};${INK};font-size:24px;font-weight:700;line-height:1.25;letter-spacing:-0.01em">${esc(event.name)}</h2>${event.location ? `<p class="mu" style="margin:8px 0 0;${MUTED};font-size:16px">${esc(event.location)}</p>` : ""}`;
const rows = (items: Row[]) =>
  `<table ${TABLE} width="100%">${items
    .filter(([, value]) => value)
    .map(([label, value], index) => {
      const border = index ? `border-top:${LINE};` : "";
      return `<tr><td class="mu ln" style="${border}padding:14px 16px 14px 0;${MUTED};font-size:15px;vertical-align:top;white-space:nowrap">${esc(label)}</td><td class="in ln" align="right" style="${border}padding:14px 0;${INK};font-size:15px;font-weight:600">${esc(value)}</td></tr>`;
    })
    .join("")}</table>`;
/** Número em destaque, como em um recibo. */
const figure = (label: string, value: string, note?: string) =>
  `<p class="mu" style="margin:0;${MUTED};font-size:15px;text-align:center">${esc(label)}</p><p class="in fg" style="margin:4px 0 0;${DISPLAY};${INK};font-size:44px;font-weight:700;line-height:1.15;letter-spacing:-0.02em;text-align:center">${esc(value)}</p>${note ? `<p class="mu" style="margin:6px 0 0;${MUTED};font-size:15px;text-align:center">${esc(note)}</p>` : ""}`;
const tips = (items: Array<[icon: string, title: string, text: string]>) =>
  `<table ${TABLE} width="100%">${items
    .map(([icon, title, text], index) => `<tr><td width="60" style="padding:${index ? "20px" : "0"} 0 0;vertical-align:top"><img src="${baseUrl()}/email/${icon}.png" alt="" width="44" height="44" style="display:block;border:0"></td><td style="padding:${index ? "20px" : "0"} 0 0;vertical-align:top"><p class="in" style="margin:0;${INK};font-size:16px;font-weight:600">${esc(title)}</p><p class="mu" style="margin:2px 0 0;${MUTED};font-size:15px;line-height:1.5">${esc(text)}</p></td></tr>`)
    .join("")}</table>`;
/** Picote do ingresso: dois recortes na cor do fundo e uma linha tracejada. */
const perforation = `<table ${TABLE} width="100%"><tr><td class="pg" width="14" height="28" bgcolor="#fff4e8" style="width:14px;height:28px;border-radius:0 14px 14px 0;background:#fff4e8;font-size:0">&nbsp;</td><td style="padding:0 10px"><div class="ds" style="border-top:2px dashed #ecd9c6;font-size:0;line-height:0">&nbsp;</div></td><td class="pg" width="14" height="28" bgcolor="#fff4e8" style="width:14px;height:28px;border-radius:14px 0 0 14px;background:#fff4e8;font-size:0">&nbsp;</td></tr></table>`;

function layout({ title, intro, preview, content, footer }: { title: string; intro: string; preview: string; content: string; footer: string }) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(title)}</title>
<style>
@media (max-width:480px){.pd{padding-left:22px!important;padding-right:22px!important}.h1{font-size:32px!important}.fg{font-size:38px!important}}
@media (prefers-color-scheme:dark){.pg{background:#17110d!important}.cd{background:#241c17!important}.in{color:#fbf3ec!important}.mu{color:#c0b0a4!important}.ln{border-color:#3b2f27!important}.ds{border-color:#4d3e33!important}.lk,.ac{color:#ff9a4d!important}}
</style></head>
<body class="pg" style="margin:0;padding:0;background:#fff4e8;${FONT};${INK};font-size:16px;line-height:1.5;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table ${TABLE} width="100%" class="pg" bgcolor="#fff4e8" style="background:#fff4e8"><tr><td align="center" style="padding:40px 16px 48px">
<table ${TABLE} width="100%" style="max-width:600px"><tr><td>
<a href="${baseUrl()}/" style="display:block;text-align:center;text-decoration:none"><img src="${baseUrl()}/email/logo.png" alt="" width="56" height="56" style="display:inline-block;border:0;vertical-align:middle"><span class="in" style="${DISPLAY};${INK};font-size:24px;font-weight:700;vertical-align:middle">&nbsp;Tixio</span></a>
<h1 class="in h1" style="margin:32px 0 0;${DISPLAY};${INK};font-size:40px;font-weight:700;line-height:1.12;letter-spacing:-0.025em;text-align:center">${esc(title)}</h1>
<p class="mu" style="max-width:460px;margin:14px auto 0;${MUTED};font-size:18px;line-height:1.5;text-align:center">${esc(intro)}</p>
${content}
<p class="mu" style="max-width:460px;margin:40px auto 0;${MUTED};font-size:13px;line-height:1.6;text-align:center">${footer}</p>
<p class="mu" style="margin:12px 0 0;${MUTED};font-size:13px;text-align:center">${link(`${baseUrl()}/atendimento/`, "Ajuda")} &nbsp;·&nbsp; ${link(`${baseUrl()}/privacidade/`, "Privacidade")}</p>
</td></tr></table></td></tr></table></body></html>`;
}

const settingsFooter = () => `Você recebe este aviso porque tem uma conta na Tixio. ${link(`${baseUrl()}/configuracoes/`, "Escolher o que recebo")}`;

export function purchaseEmail(input: { event: EmailEvent; name?: string; quantity: number; ticketType?: string | null; total: number; code: string; guest: boolean }) {
  const { event } = input;
  const title = "Seu lugar está garantido.";
  const intro = sentence(`${firstName(input.name)}seu pagamento foi aprovado. Agora é só apresentar o QR Code na entrada.`);
  const code = `<div style="text-align:center"><img src="cid:qrcode" alt="QR Code do ingresso" width="208" height="208" style="display:inline-block;border:0;border-radius:16px;background:#ffffff"><p class="mu" style="margin:12px 0 0;${MUTED};font-size:14px">Código do ingresso</p><p class="in" style="margin:2px 0 0;${INK};font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:18px;font-weight:600;letter-spacing:0.06em;word-break:break-all">${esc(input.code)}</p></div>`;
  return {
    subject: `Seu ingresso para ${event.name}`,
    html: layout({
      title, intro, preview: [event.name, longDate(event.date)].filter(Boolean).join(", "),
      content: `${card(`${photo(event)}${padded(eventHeading(event), "28px 32px 20px")}${perforation}${padded(code, "20px 32px 24px")}${perforation}${padded(rows([["Ingressos", String(input.quantity)], ["Tipo", input.ticketType ?? undefined], ["Em nome de", input.name], ["Total pago", brl(input.total)]]), "8px 32px 20px")}`, true)}
${input.guest ? button(eventUrl(event.id), "Ver o evento") : button(`${baseUrl()}/usuario/`, "Ver meus ingressos")}
${links([agendaLink(event), mapLink(event)])}
${card(tips([["documento", "Leve um documento com foto", "Ele pode ser pedido junto com o ingresso."], ["brilho", "Aumente o brilho da tela", "O QR Code é lido mais rápido na entrada."], ["ajuda", "Precisa de alguma coisa?", "Fale com a gente pela página de atendimento."]]))}`,
      footer: "Este é o comprovante da sua compra. Guarde este e-mail até o dia do evento.",
    }),
    text: [title, "", event.name, longDate(event.date), event.location, `${plural(input.quantity)}, ${brl(input.total)}`, `Código: ${input.code}`, "", eventUrl(event.id)].filter((line) => line !== undefined).join("\n"),
  };
}

export function refundEmail(input: { eventId: string; eventName: string; name?: string; total: number }) {
  const title = "Devolvemos seu dinheiro.";
  const intro = sentence(`${firstName(input.name)}não foi possível garantir seus ingressos para ${input.eventName}.`);
  const reason = "Eles acabaram ou o evento saiu do ar antes da confirmação.";
  const deadline = "O prazo para aparecer na fatura depende do banco.";
  return {
    subject: `Sua compra foi devolvida: ${input.eventName}`,
    html: layout({
      title, intro, preview: `${brl(input.total)} de volta no seu cartão`,
      content: `${card(`${figure("Valor devolvido", brl(input.total), "No mesmo cartão da compra")}<div style="height:20px;font-size:0">&nbsp;</div>${rows([["O que houve", reason], ["Quando chega", deadline]]).replace(/white-space:nowrap/g, "")}`)}${button(`${baseUrl()}/evento/`, "Ver outros eventos")}`,
      footer: "Você recebe este aviso porque fez uma compra na Tixio.",
    }),
    text: `${title}\n\n${intro}\n${reason}\nO valor de ${brl(input.total)} foi devolvido no mesmo cartão. ${deadline}\n\n${baseUrl()}/evento/`,
  };
}

export function saleEmail(input: { event: EmailEvent; quantity: number; total: number; buyerName?: string | null; remaining: number }) {
  const title = "Você fez uma venda!";
  return {
    subject: `Nova venda: ${input.event.name}`,
    html: layout({
      title, intro: `${plural(input.quantity)} para ${input.event.name}.`, preview: `${plural(input.quantity)}, ${brl(input.total)}`,
      content: `${card(`${figure("Valor da venda", brl(input.total))}<div style="height:20px;font-size:0">&nbsp;</div>${rows([["Comprador", input.buyerName ?? undefined], ["Ingressos vendidos", String(input.quantity)], ["Ainda disponíveis", input.remaining.toLocaleString("pt-BR")]])}`)}${button(`${baseUrl()}/dashboard/`, "Abrir o painel")}`,
      footer: settingsFooter(),
    }),
    text: `${title}\n${input.event.name}\n${plural(input.quantity)}\nValor: ${brl(input.total)}\nAinda disponíveis: ${input.remaining}\n\n${baseUrl()}/dashboard/`,
  };
}

export function reminderEmail(event: EmailEvent, quantity: number) {
  const title = "É amanhã!";
  return {
    subject: `Amanhã: ${event.name}`,
    html: layout({
      title, intro: `Está quase na hora. Você tem ${plural(quantity)} para este evento.`, preview: `${event.name} é amanhã`,
      content: `${card(`${photo(event)}${padded(eventHeading(event))}`, true)}${button(`${baseUrl()}/usuario/`, "Abrir meu ingresso")}${links([mapLink(event), agendaLink(event)])}
${card(tips([["ingresso", "Deixe o ingresso à mão", "O QR Code está na sua conta e no e-mail da compra."], ["documento", "Leve um documento com foto", "Ele pode ser pedido junto com o ingresso."]]))}`,
      footer: settingsFooter(),
    }),
    text: [title, event.name, longDate(event.date), event.location, "", `${baseUrl()}/usuario/`].filter((line) => line !== undefined).join("\n"),
  };
}

export function eventChangedEmail(event: EmailEvent, before: { date?: string; location?: string }) {
  const changes = ([
    ["Data", longDate(before.date), longDate(event.date), before.date !== event.date],
    ["Local", before.location, event.location, before.location !== event.location],
  ] as const).filter(([, , , changed]) => changed);
  const title = changes.length === 1 ? (changes[0][0] === "Data" ? "O evento tem nova data." : "O evento tem novo local.") : "Seu evento mudou.";
  const compare = changes.map(([label, old, now], index) =>
    `<div class="ln" style="${index ? `margin-top:20px;padding-top:20px;border-top:${LINE}` : ""}"><p class="ac" style="margin:0;color:#b84700;font-size:14px;font-weight:700">${label === "Data" ? "Nova data" : "Novo local"}</p><p class="in" style="margin:4px 0 0;${INK};font-size:20px;font-weight:700;line-height:1.35">${esc(sentence(now || "A confirmar"))}</p>${old ? `<p class="mu" style="margin:4px 0 0;${MUTED};font-size:15px">Antes: <s>${esc(old)}</s></p>` : ""}</div>`).join("");
  return {
    subject: `Mudança em ${event.name}`,
    html: layout({
      title, intro: `O organizador atualizou ${event.name}. Seu ingresso continua valendo.`, preview: `Confira o que mudou em ${event.name}`,
      content: `${card(`${photo(event, 260)}${padded(compare)}`, true)}${button(eventUrl(event.id), "Ver o evento")}${links([agendaLink(event), mapLink(event)])}`,
      footer: settingsFooter(),
    }),
    text: `${title}\n${event.name}\n${changes.map(([label, old, now]) => `${label}: ${now || "a confirmar"}${old ? ` (antes: ${old})` : ""}`).join("\n")}\n\n${eventUrl(event.id)}`,
  };
}

export function promotionEmail(events: Array<EmailEvent & { price: number }>, unsubscribePage: string) {
  const title = "Escolhidos para você.";
  const list = events.map((event) =>
    card(`${photo(event)}${padded(`${eventHeading(event)}<table ${TABLE} width="100%" style="margin-top:20px"><tr><td class="mu" style="${MUTED};font-size:15px">A partir de<br><strong class="in" style="${INK};font-size:20px">${esc(brl(event.price))}</strong></td><td align="right"><a href="${esc(eventUrl(event.id))}" style="display:inline-block;padding:13px 26px;border-radius:999px;background:#c94c00;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">Ver evento</a></td></tr></table>`)}`, true)).join("");
  return {
    subject: `${events[0].name} e mais eventos para você`,
    html: layout({
      title, intro: "Eventos que combinam com a sua cidade e com o que você gosta.", preview: events.map((event) => event.name).join(", "),
      content: `${list}${links([link(`${baseUrl()}/evento/`, "Ver todos os eventos")])}`,
      footer: `Você pediu para receber ofertas da Tixio. ${link(unsubscribePage, "Não quero mais receber")}`,
    }),
    text: `${title}\n\n${events.map((event) => `${event.name}\n${longDate(event.date)}\nA partir de ${brl(event.price)}\n${eventUrl(event.id)}`).join("\n\n")}\n\nNão quero mais receber: ${unsubscribePage}`,
  };
}

export function organizerEmail(title: string, event: EmailEvent, items: Array<[string, string]>) {
  return {
    subject: `${title}: ${event.name}`,
    html: layout({
      title, intro: `Veja como está ${event.name}.`, preview: items.map(([label, value]) => `${label}: ${value}`).join(", "),
      content: `${card(`${photo(event, 260)}${padded(`${eventHeading(event)}<div style="height:16px;font-size:0">&nbsp;</div>${rows(items)}`)}`, true)}${button(`${baseUrl()}/dashboard/`, "Abrir o painel")}`,
      footer: "Você criou esta automação no painel da Tixio e pode excluir quando quiser.",
    }),
    text: `${title}\n${event.name}\n${items.map(([label, value]) => `${label}: ${value}`).join("\n")}\n\n${baseUrl()}/dashboard/`,
  };
}

export function testEmail() {
  const title = "Tudo certo por aqui.";
  const intro = "Seus e-mails da Tixio estão funcionando. É assim que a gente fala com você:";
  const kinds: Array<[string, string, string]> = [
    ["ingresso", "Seu ingresso, na hora", "O comprovante com o QR Code chega assim que o pagamento é aprovado."],
    ["lembrete", "Um lembrete na véspera", "Com o mapa e o que levar, para você não esquecer de nada."],
    ["mudanca", "Aviso se algo mudar", "Se a data ou o local mudarem, você fica sabendo."],
  ];
  return {
    subject: "Seus e-mails da Tixio estão funcionando",
    html: layout({ title, intro, preview: "É por aqui que chegam seus ingressos, lembretes e avisos", content: `${card(tips(kinds))}${button(`${baseUrl()}/evento/`, "Explorar eventos")}`, footer: settingsFooter() }),
    text: `${title}\n\n${intro}\n${kinds.map(([, name, text]) => `- ${name}: ${text}`).join("\n")}\n\n${baseUrl()}/evento/`,
  };
}
