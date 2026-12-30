"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { isEventUpcoming } from "@/utils/dateUtils";
import { AgeRating } from "@/components/AgeRatingBadge";

export type SortOption = "recent" | "priceAsc" | "priceDesc" | "dateAsc" | "dateDesc";

const normalize = (text?: string) => (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** O preço que o cartão mostra: com a taxa. */
const fullPrice = (event: EventRow) => event.price * (1 + (Number(event.feePercent) || 0) / 100);

export interface EventRow {
  id: string;
  organizerName?: string;
  eventName?: string;
  location: string;
  date: string;
  price: number;
  tickets: number;
  category?: string;
  categories?: string[];
  imageUrl?: string;
  feePercent?: number;
  ageRating?: AgeRating;
  ageRatingReason?: string;
}

export interface EventFilters {
  searchText: string;
  selectedCategories: string[];
  minPrice: string;
  maxPrice: string;
  date: string;
  sort: SortOption;
  ageRating?: AgeRating | "";
}

/**
 * Hook profissional para gerenciar filtros de eventos
 * 
 * Este hook abstrai toda a complexidade de:
 * - Gerenciamento de múltiplos estados de filtros
 * - Sincronização com URL (persistência)
 * - Aplicação de filtros e ordenação
 * - Redirecionamento automático em busca única
 * 
 * @param events - Lista de eventos brutos do Firestore
 * @returns Objeto com filtros, eventos filtrados, setters e utilitários
 */
export function useEventFilters(events: EventRow[]) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Estados internos dos filtros
  const [searchText, setSearchText] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [date, setDate] = useState("");
  const [sort, setSort] = useState<SortOption>("recent");
  const [ageRating, setAgeRating] = useState<AgeRating | "">("");

  // Inicializar filtros a partir da URL (persistência)
  useEffect(() => {
    const searchParam = searchParams?.get("search") || "";
    const categoryParam = searchParams?.get("category") || "";
    const minPriceParam = searchParams?.get("minPrice") || "";
    const maxPriceParam = searchParams?.get("maxPrice") || "";
    const dateParam = searchParams?.get("date") || "";
    const sortParam = (searchParams?.get("sort") as SortOption) || "recent";
    const ageRatingParam = (searchParams?.get("ageRating") as AgeRating | "") || "";

    if (searchParam) setSearchText(searchParam.trim());
    if (categoryParam) {
      const categories = categoryParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (categories.length > 0) setSelectedCategories(categories);
    }
    if (minPriceParam) setMinPrice(minPriceParam);
    if (maxPriceParam) setMaxPrice(maxPriceParam);
    if (dateParam) setDate(dateParam);
    if (sortParam && ["recent", "priceAsc", "priceDesc", "dateAsc", "dateDesc"].includes(sortParam)) {
      setSort(sortParam);
    }
    if (ageRatingParam && ["L", "10", "12", "14", "16", "18"].includes(ageRatingParam)) {
      setAgeRating(ageRatingParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Executar apenas uma vez na montagem

  // Sincronizar filtros com a URL (atualizar URL quando filtros mudarem)
  useEffect(() => {
    const params = new URLSearchParams();
    
    if (searchText.trim()) {
      params.set("search", searchText.trim());
    }
    
    if (selectedCategories.length > 0) {
      params.set("category", selectedCategories.join(","));
    }
    
    if (minPrice) {
      params.set("minPrice", minPrice);
    }
    
    if (maxPrice) {
      params.set("maxPrice", maxPrice);
    }
    
    if (date) {
      params.set("date", date);
    }
    
    if (sort !== "recent") {
      params.set("sort", sort);
    }

    if (ageRating) {
      params.set("ageRating", ageRating);
    }

    // Atualizar URL sem recarregar a página
    const newUrl = params.toString() 
      ? `/evento/?${params.toString()}`
      : "/evento/";
    
    // Só o endereço muda: pedir a página de novo ao servidor a recarregava em laço sem internet
    if (newUrl !== window.location.pathname + window.location.search) window.history.replaceState(null, "", newUrl);
  }, [searchText, selectedCategories, minPrice, maxPrice, date, sort, ageRating]);

  // Aplicar filtros e ordenação (lógica de negócio)
  const filteredEvents = useMemo(() => {
    let filtered = events.filter((event) => isEventUpcoming(event.date));

    // Filtro de busca de texto (case-insensitive)
    if (searchText.trim()) {
      const term = normalize(searchText.trim());
      filtered = filtered.filter((event) =>
        [event.eventName, event.organizerName, event.location, event.category, ...(event.categories || [])]
          .some((field) => normalize(field).includes(term))
      );
    }

    // Filtro de categorias (suporta múltiplas categorias)
    if (selectedCategories.length > 0) {
      filtered = filtered.filter((event) => {
        const eventCategories: string[] =
          event.categories || (event.category ? [event.category] : []);
        return selectedCategories.some((selectedCat) =>
          eventCategories.some(
            (eventCat) =>
              (eventCat || "").toLowerCase() === selectedCat.toLowerCase()
          )
        );
      });
    }

    // Filtro de preço mínimo
    if (minPrice) {
      const min = parseFloat(minPrice);
      if (!isNaN(min)) {
        filtered = filtered.filter((event) => fullPrice(event) >= min);
      }
    }

    // Filtro de preço máximo
    if (maxPrice) {
      const max = parseFloat(maxPrice);
      if (!isNaN(max)) {
        filtered = filtered.filter((event) => fullPrice(event) <= max);
      }
    }

    // Filtro de data exata
    if (date) {
      filtered = filtered.filter((event) => event.date === date);
    }

    // Filtro de classificação indicativa
    if (ageRating) {
      filtered = filtered.filter((event) => event.ageRating === ageRating);
    }

    // Ordenação
    switch (sort) {
      case "priceAsc":
        filtered.sort((a, b) => fullPrice(a) - fullPrice(b));
        break;
      case "priceDesc":
        filtered.sort((a, b) => fullPrice(b) - fullPrice(a));
        break;
      case "dateAsc":
        filtered.sort((a, b) => a.date.localeCompare(b.date));
        break;
      case "dateDesc":
        filtered.sort((a, b) => b.date.localeCompare(a.date));
        break;
      case "recent":
      default:
        // Manter ordem original (já vem ordenada do Firestore)
        break;
    }

    return filtered;
  }, [events, searchText, selectedCategories, minPrice, maxPrice, date, sort, ageRating]);

  // Redirecionamento automático se houver apenas 1 resultado exato
  useEffect(() => {
    const trimmedSearch = searchText.trim().toLowerCase();
    if (!trimmedSearch || filteredEvents.length !== 1) return;

    const singleEvent = filteredEvents[0];
    const eventNameLower = (singleEvent.eventName || "").trim().toLowerCase();

    // Só redireciona se o nome do evento for exatamente igual à busca
    if (eventNameLower === trimmedSearch) {
      router.push(`/evento/${singleEvent.id}`);
    }
  }, [filteredEvents, searchText, router]);

  // Helpers para manipulação de categorias
  const toggleCategory = useCallback((category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  }, []);

  const clearAllFilters = useCallback(() => {
    setSearchText("");
    setSelectedCategories([]);
    setMinPrice("");
    setMaxPrice("");
    setDate("");
    setSort("recent");
    setAgeRating("");
  }, []);

  return {
    // Estados dos filtros
    filters: {
      searchText,
      selectedCategories,
      minPrice,
      maxPrice,
      date,
      sort,
      ageRating,
    } as EventFilters,

    // Setters individuais
    setSearchText,
    setSelectedCategories,
    setMinPrice,
    setMaxPrice,
    setDate,
    setSort,
    setAgeRating,

    // Helpers
    toggleCategory,
    clearAllFilters,

    // Resultado processado
    filteredEvents,

    // Utilitários
    hasActiveFilters: useMemo(
      () =>
        !!(
          searchText.trim() ||
          selectedCategories.length > 0 ||
          minPrice ||
          maxPrice ||
          date ||
          sort !== "recent" ||
          ageRating
        ),
      [searchText, selectedCategories, minPrice, maxPrice, date, sort, ageRating]
    ),
    resultsCount: filteredEvents.length,
  };
}

