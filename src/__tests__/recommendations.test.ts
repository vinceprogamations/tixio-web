jest.mock("@/lib/firebase", () => ({ db: {} }));
import { pickRecommended } from "@/utils/recommendations";

const event = (id: string, extra: object = {}) => ({ id, eventName: id, location: "São Paulo, SP", date: "2027-05-10", price: 10, tickets: 5, category: "Teatro", ...extra });
const events = [
  event("teatro"),
  event("rock", { categories: ["Música"], category: undefined }),
  event("criciuma", { location: "Criciúma, SC", tickets: 7 }),
];

describe("recomendados", () => {
  it("põe os interesses primeiro, depois a cidade e completa com os demais", () => {
    expect(pickRecommended(events, { interests: ["Música"], city: "Criciuma, SC" }).map((e) => e.id)).toEqual(["rock", "criciuma", "teatro"]);
  });
  it("mantém o estoque dos eventos da cidade", () => {
    expect(pickRecommended(events, { city: "Criciúma" })[0].tickets).toBe(7);
  });
  it("respeita o limite", () => {
    expect(pickRecommended(events, { interests: ["Teatro"] }, 2)).toHaveLength(2);
  });
});
