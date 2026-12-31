import { fullPrice, exactEvent, readFilters, writeFilters } from "@/utils/eventFilters";

describe("filtros no endereço", () => {
  it("ida e volta sem perder nada", () => {
    const query = "search=rock+in&category=M%C3%BAsica%2CTeatro&minPrice=10&maxPrice=90&date=2027-05-10&sort=priceAsc&ageRating=16";
    expect(writeFilters(readFilters(new URLSearchParams(query)))).toBe(query);
  });
  it("ignora valores inválidos", () => {
    expect(writeFilters(readFilters(new URLSearchParams("sort=xyz&ageRating=99&minPrice=abc&ref=joao")))).toBe("");
  });
});

describe("busca pelo nome exato", () => {
  const events = [{ id: "1", eventName: "Rock na Praça" }, { id: "2", eventName: "Rock" }, { id: "3", eventName: "Feira" }, { id: "4", eventName: "Feira" }];
  it("acha o evento sem ligar para acento e maiúsculas", () => {
    expect(exactEvent(events, " rock na praca ")?.id).toBe("1");
  });
  it("não escolhe quando há dois com o mesmo nome", () => {
    expect(exactEvent(events, "feira")).toBeUndefined();
  });
});

it('calcula o preço com taxa sem sobra de casas decimais, para o filtro não esconder o valor exato', () => {
  expect(fullPrice({ price: 100, feePercent: 10 })).toBe(110);
  expect(fullPrice({ price: 145, feePercent: 10 })).toBe(159.5);
  expect(fullPrice({ price: 80 })).toBe(80);
});
