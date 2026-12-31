import type { AgeRating } from "@/components/AgeRatingBadge";

export type SortOption = "recent" | "priceAsc" | "priceDesc" | "dateAsc" | "dateDesc";

export interface EventFilters {
  searchText: string;
  selectedCategories: string[];
  minPrice: string;
  maxPrice: string;
  date: string;
  sort: SortOption;
  ageRating: AgeRating | "";
}

export const NO_FILTERS: EventFilters = { searchText: "", selectedCategories: [], minPrice: "", maxPrice: "", date: "", sort: "recent", ageRating: "" };

const SORTS: SortOption[] = ["recent", "priceAsc", "priceDesc", "dateAsc", "dateDesc"];
const AGES: AgeRating[] = ["L", "10", "12", "14", "16", "18"];

export const normalizeText = (text?: string) => (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** O preço que o cartão mostra: com a taxa, em centavos exatos. */
export const fullPrice = (event: { price: number; feePercent?: number }) =>
  Math.round(event.price * (100 + (Number(event.feePercent) || 0))) / 100;

export function readFilters(params: Pick<URLSearchParams, "get">): EventFilters {
  const get = (name: string) => params.get(name)?.trim() ?? "";
  const price = (name: string) => (Number.isFinite(parseFloat(get(name))) ? get(name) : "");
  return {
    searchText: get("search"),
    selectedCategories: get("category").split(",").map((category) => category.trim()).filter(Boolean),
    minPrice: price("minPrice"),
    maxPrice: price("maxPrice"),
    date: get("date"),
    sort: SORTS.find((sort) => sort === get("sort")) ?? "recent",
    ageRating: AGES.find((age) => age === get("ageRating")) ?? "",
  };
}

export function writeFilters(filters: EventFilters) {
  const params = new URLSearchParams();
  const set = (name: string, value: string) => value && params.set(name, value);
  set("search", filters.searchText.trim());
  set("category", filters.selectedCategories.join(","));
  set("minPrice", filters.minPrice);
  set("maxPrice", filters.maxPrice);
  set("date", filters.date);
  if (filters.sort !== "recent") set("sort", filters.sort);
  set("ageRating", filters.ageRating);
  return params.toString();
}

/** O único evento com exatamente este nome, para a busca abrir a página dele. */
export function exactEvent<T extends { eventName?: string }>(events: T[], query: string): T | undefined {
  const name = normalizeText(query);
  const found = name ? events.filter((event) => normalizeText(event.eventName) === name) : [];
  return found.length === 1 ? found[0] : undefined;
}
