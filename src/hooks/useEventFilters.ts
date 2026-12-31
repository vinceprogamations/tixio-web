"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isEventUpcoming } from "@/utils/dateUtils";
import { fullPrice, NO_FILTERS, normalizeText, readFilters, writeFilters, type EventFilters } from "@/utils/eventFilters";
import type { AgeRating } from "@/components/AgeRatingBadge";

export interface EventRow {
  id: string;
  organizerName?: string;
  eventName?: string;
  location: string;
  date: string;
  price: number;
  tickets: number;
  /** Em milissegundos. */
  createdAt: number;
  category?: string;
  categories?: string[];
  imageUrl?: string;
  feePercent?: number;
  ageRating?: AgeRating;
  ageRatingReason?: string;
}

const SORTERS: Record<EventFilters["sort"], (a: EventRow, b: EventRow) => number> = {
  recent: (a, b) => b.createdAt - a.createdAt,
  priceAsc: (a, b) => fullPrice(a) - fullPrice(b),
  priceDesc: (a, b) => fullPrice(b) - fullPrice(a),
  dateAsc: (a, b) => a.date.localeCompare(b.date),
  dateDesc: (a, b) => b.date.localeCompare(a.date),
};

/** Filtros da lista de eventos. O endereço da página guarda a escolha: dá para voltar, recarregar e compartilhar. */
export function useEventFilters(events: EventRow[]) {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<EventFilters>(() => readFilters(searchParams));

  // Link para esta mesma página com outros filtros (ou sem nenhum, como o "Eventos" do menu)
  useEffect(() => {
    const next = readFilters(new URLSearchParams(window.location.search));
    setFilters((current) => (writeFilters(current) === writeFilters(next) ? current : next));
  }, [searchParams]);

  // Só o endereço muda: pedir a página de novo ao servidor a recarregava em laço sem internet
  useEffect(() => {
    const query = writeFilters(filters);
    if (query !== writeFilters(readFilters(new URLSearchParams(window.location.search)))) {
      window.history.replaceState(null, "", query ? `/evento/?${query}` : "/evento/");
    }
  }, [filters]);

  const update = useCallback((patch: Partial<EventFilters>) => setFilters((current) => ({ ...current, ...patch })), []);
  const toggleCategory = useCallback((category: string) => {
    setFilters((current) => ({
      ...current,
      selectedCategories: current.selectedCategories.includes(category)
        ? current.selectedCategories.filter((c) => c !== category)
        : [...current.selectedCategories, category],
    }));
  }, []);
  const clearAllFilters = useCallback(() => setFilters(NO_FILTERS), []);

  const filteredEvents = useMemo(() => {
    const term = normalizeText(filters.searchText);
    const categories = filters.selectedCategories.map(normalizeText);
    const min = parseFloat(filters.minPrice);
    const max = parseFloat(filters.maxPrice);

    return events
      .filter((event) => {
        const own = (event.categories?.length ? event.categories : [event.category]).map(normalizeText);
        return isEventUpcoming(event.date)
          && (!term || [event.eventName, event.organizerName, event.location, event.category, ...(event.categories || [])].some((field) => normalizeText(field).includes(term)))
          && (categories.length === 0 || categories.some((category) => own.includes(category)))
          && !(fullPrice(event) < min)
          && !(fullPrice(event) > max)
          && (!filters.date || event.date === filters.date)
          && (!filters.ageRating || event.ageRating === filters.ageRating);
      })
      .sort(SORTERS[filters.sort]);
  }, [events, filters]);

  return { filters, update, toggleCategory, clearAllFilters, filteredEvents, hasActiveFilters: writeFilters(filters) !== "" };
}
