jest.mock("@/lib/firebase-admin", () => ({ adminDb: {} }));
jest.mock("firebase-admin/firestore", () => ({ FieldValue: {} }));

import {
  eventChangedEmail, organizerEmail, promotionEmail, purchaseEmail, refundEmail, reminderEmail, saleEmail, testEmail, type EmailEvent,
} from "@/lib/email-templates";

const event: EmailEvent = {
  id: "show", name: "Show <b>", date: "2027-01-08", location: "Praça & Parque, MG",
  imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/show.webp",
};
const purchase = { event, name: "Ana Souza", quantity: 2, ticketType: "Inteira", total: 220, code: "ABC123", guest: false };
const all = {
  compra: purchaseEmail(purchase),
  devolucao: refundEmail({ eventId: "show", eventName: event.name, name: "Ana", total: 220 }),
  venda: saleEmail({ event, quantity: 1, total: 100, buyerName: "Ana", remaining: 9 }),
  lembrete: reminderEmail(event, 2),
  mudanca: eventChangedEmail(event, { date: "2027-01-07", location: "Arena" }),
  ofertas: promotionEmail([{ ...event, price: 50 }, { ...event, id: "b", price: 30 }], "https://exemplo.test/sair"),
  relatorio: organizerEmail("Relatório", event, [["Receita", "R$ 100,00"], ["Check-ins", "1 de 2"]]),
  teste: testEmail(),
};

describe.each(Object.entries(all))("e-mail de %s", (_, email) => {
  it("não deixa o texto do organizador virar HTML nem mostra valores vazios", () => {
    expect(email.html).not.toContain("<b>");
    expect(email.html).not.toMatch(/undefined|null|NaN|Invalid Date/);
    expect(email.text).not.toMatch(/undefined|null|NaN|Invalid Date/);
  });

  it("cabe no Gmail, que corta mensagens acima de 102 KB", () => {
    expect(Buffer.byteLength(email.html)).toBeLessThan(60_000);
  });

  it("só usa imagens que os leitores de e-mail conseguem abrir, todas com texto alternativo", () => {
    const images = email.html.match(/<img[^>]*>/g) ?? [];
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image).toMatch(/ alt="/);
      expect(image).toMatch(/src="(https?:\/\/|cid:)/);
    }
    expect(email.html).not.toMatch(/upload\/v1\/show\.webp/); // o Outlook não mostra WebP
  });
});

it("traz mapa e agenda no comprovante e no lembrete", () => {
  for (const { html } of [all.compra, all.lembrete]) {
    expect(html).toContain("https://www.google.com/maps/search/?api=1&amp;query=Pra%C3%A7a%20%26%20Parque%2C%20MG");
    expect(html).toContain("dates=20270108/20270109");
  }
});

it("esconde agenda, mapa e foto quando o evento não tem esses dados", () => {
  const { html } = purchaseEmail({ ...purchase, event: { id: "x", name: "Sem dados" } });
  expect(html).not.toMatch(/undefined|calendar\.google|maps\/search/);
});

it("manda o convidado para o evento, porque ele não tem conta", () => {
  expect(purchaseEmail({ ...purchase, guest: true }).html).not.toContain("/usuario/");
  expect(all.compra.html).toContain("/usuario/");
});

it("aceita foto de outro site sem quebrar o endereço", () => {
  const { html } = reminderEmail({ ...event, imageUrl: "https://images.unsplash.com/photo-1?auto=format&w=1600&h=900" }, 1);
  expect(html).toMatch(/images\.unsplash\.com\/photo-1\?[^"]*fm=jpg/);
  expect(html).not.toMatch(/auto=format/);
});

it("mostra o dia certo do evento, em qualquer fuso do servidor", () => {
  expect(all.compra.html).toContain("Sexta-feira, 08 de janeiro de 2027");
  expect(all.compra.text).toContain("sexta-feira, 08 de janeiro de 2027");
});
