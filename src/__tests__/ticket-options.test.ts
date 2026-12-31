import { ticketOptions, parseQuantity } from "@/utils/ticketOptions";

const event = {
  price: 100,
  tickets: 30,
  ticketTypes: [
    { id: "pista", label: "Pista", price: 80, tickets: 10 },
    { id: "cortesia", label: "Cortesia", price: 0, tickets: 50 },
    { id: "vip", label: "VIP" },
  ],
};

describe("tipos de ingresso", () => {
  it("mantém o preço zero de um tipo gratuito", () => {
    expect(ticketOptions(event)[1].price).toBe(0);
  });
  it("usa o preço do evento quando o tipo não tem preço", () => {
    expect(ticketOptions(event)[2].price).toBe(100);
  });
  it("cada tipo tem o próprio estoque, limitado ao que resta no evento", () => {
    expect(ticketOptions(event).map((option) => option.available)).toEqual([10, 30, 30]);
  });
  it("evento sem tipos vira uma única opção", () => {
    expect(ticketOptions({ price: 50, tickets: 5 })).toEqual([{ id: null, label: "Ingresso", price: 50, available: 5 }]);
  });
});

describe("quantidade do endereço", () => {
  it.each([["3", 3], [null, 1], ["abc", 1], ["-2", 1], ["0", 1], ["2.7", 2], ["999", 10]])("%s vira %s", (value, expected) => {
    expect(parseQuantity(value, 10)).toBe(expected);
  });
});
