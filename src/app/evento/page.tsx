"use client";

import { Icon } from "@/components/Icon";
import { useEffect, useState, useMemo, useRef, Suspense } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query } from "firebase/firestore";
import { SmartSearch, useSearchSuggestions } from "@/components/SmartSearch";
import { CategoryPills } from "@/components/CategoryPills";
import { EmptyState } from "@/components/EmptyState";
import { EventCard } from "@/components/EventCard";
import { EventGridSkeleton } from "@/components/EventCardSkeleton";
import { FilterModal } from "@/components/FilterModal";
import { useEventFilters, type EventRow } from "@/hooks/useEventFilters";
import { formatEventDate } from "@/utils/dateUtils";
import { AgeRating } from "@/components/AgeRatingBadge";

export const dynamic = 'force-dynamic';

import { PREDEFINED_CATEGORIES } from "@/constants";

function EventsListContent() {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [visibleCount, setVisibleCount] = useState(20);

  // Rastrear link do promoter (ref=xxx na URL) - Melhorado com localStorage e expiração
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const urlParams = new URLSearchParams(window.location.search);
    const refCode = urlParams.get("ref");
    if (refCode) {
      try {
        // Salvar com expiração de 7 dias
        const promoterData = {
          code: refCode,
          expires: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7 dias
        };
        localStorage.setItem("promoterRef", JSON.stringify(promoterData));
      } catch (err) {
        console.error('Erro ao salvar promoterRef:', err);
      }
    }
  }, []);

  // Hook profissional que gerencia TODA a lógica de filtros
  const {
    filters,
    setSearchText,
    setMinPrice,
    setMaxPrice,
    setDate,
    setSort,
    setAgeRating,
    toggleCategory,
    clearAllFilters,
    hasActiveFilters,
    filteredEvents,
    resultsCount,
  } = useEventFilters(events);

  // Calcular range de preços para o slider
  const priceRange = useMemo(() => {
    if (events.length === 0) return { min: 0, max: 1000 };
    const prices = events.map((e) => e.price * (1 + (Number(e.feePercent) || 0) / 100)).filter(p => p > 0);
    if (prices.length === 0) return { min: 0, max: 1000 };
    return {
      min: Math.floor(Math.min(...prices)),
      max: Math.ceil(Math.max(...prices))
    };
  }, [events]);

  // Handler para aplicar filtros do modal
  const handleApplyFilters = (modalFilters: {
    minPrice: string;
    maxPrice: string;
    date: string;
    sort: string;
    ageRating?: AgeRating | "";
  }) => {
    setMinPrice(modalFilters.minPrice);
    setMaxPrice(modalFilters.maxPrice);
    setDate(modalFilters.date);
    setSort(modalFilters.sort as any);
    if (modalFilters.ageRating !== undefined) {
      setAgeRating(modalFilters.ageRating);
    }
  };

  // Eventos visíveis (paginação)
  const visibleEvents = useMemo(() => {
    return filteredEvents.slice(0, visibleCount);
  }, [filteredEvents, visibleCount]);

  const hasMore = filteredEvents.length > visibleCount;

  // Sugestões para busca inteligente
  const suggestions = useSearchSuggestions(events);

  // Carregar eventos do Firestore
  useEffect(() => {
    const q = query(collection(db, "events"));
    const unsub = onSnapshot(q, (snap) => {
      const rows = snap.docs
        .filter((d) => {
          const v = d.data() as any;
          // Filtrar rascunhos e eventos inativos
          return v.active !== false && v.draft !== true;
        })
        .map((d) => {
          const v = d.data() as any;
          return {
            id: d.id,
            organizerName: v.organizerName,
            eventName: v.eventName,
            location: v.location ?? "",
            date: v.date ?? "",
            price: typeof v.price === "number" ? v.price : Number(v.price ?? 0),
            tickets: typeof v.tickets === "number" ? v.tickets : Number(v.tickets ?? 0),
            category: v.category,
            categories: Array.isArray(v.categories) ? v.categories : undefined,
            imageUrl: v.imageUrl || "",
            feePercent: typeof v.feePercent === "number" ? v.feePercent : Number(v.feePercent ?? 0),
            ageRating: v.ageRating,
            ageRatingReason: v.ageRatingReason,
          } as EventRow;
        });
      setEvents(rows);
      setFailed(false);
      setLoading(false);
    }, (error) => {
      console.error("Erro ao carregar eventos:", error);
      setFailed(true);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  // Cada filtro em uso vira um chip que sai com um clique
  const money = (value: string) => Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const activeFilters = [
    filters.searchText.trim() && { label: `"${filters.searchText.trim()}"`, remove: () => setSearchText("") },
    ...filters.selectedCategories.map((category) => ({ label: category, remove: () => toggleCategory(category) })),
    filters.minPrice && { label: `a partir de ${money(filters.minPrice)}`, remove: () => setMinPrice("") },
    filters.maxPrice && { label: `até ${money(filters.maxPrice)}`, remove: () => setMaxPrice("") },
    filters.date && { label: formatEventDate(filters.date), remove: () => setDate("") },
    filters.ageRating && { label: filters.ageRating === "L" ? "Livre" : `${filters.ageRating} anos`, remove: () => setAgeRating("") },
  ].filter((f): f is { label: string; remove: () => void } => Boolean(f));

  const modalFilters = [filters.minPrice || filters.maxPrice, filters.date, filters.ageRating, filters.sort !== "recent"].filter(Boolean).length;

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <h1 className="tx-page-title mb-3">Eventos</h1>

        <SmartSearch
          placeholder="Busque por evento, cidade ou categoria"
          value={filters.searchText}
          onSearch={setSearchText}
          suggestions={suggestions}
        />

        <div className="d-flex align-items-start gap-2 mt-3">
          <div className="flex-grow-1" style={{ minWidth: 0 }}>
            <CategoryPills categories={PREDEFINED_CATEGORIES} selectedCategories={filters.selectedCategories} onCategoryToggle={toggleCategory} />
          </div>
          <button
            ref={filterButtonRef}
            type="button"
            className="btn btn-secondary flex-shrink-0 gap-2"
            style={{ marginTop: 4 }}
            onClick={() => setShowFilterModal(true)}
            aria-haspopup="dialog"
          >
            <Icon name="sliders-horizontal" size={16} />
            Filtros
            {modalFilters > 0 && <span className="badge badge-status-upcoming">{modalFilters}</span>}
          </button>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2 my-3" style={{ minHeight: 44 }}>
          <p role="status" className="mb-0 me-2 text-muted">
            {loading ? "Carregando eventos" : `${resultsCount} ${resultsCount === 1 ? "evento" : "eventos"}`}
          </p>
          {activeFilters.map((f) => (
            <button key={f.label} type="button" className="chip" onClick={f.remove} aria-label={`Remover filtro ${f.label}`}>
              {f.label}
              <Icon name="x" size={16} />
            </button>
          ))}
          {activeFilters.length > 1 && (
            <button type="button" className="btn btn-link" onClick={clearAllFilters}>Limpar tudo</button>
          )}
        </div>

        {loading ? (
          <EventGridSkeleton />
        ) : failed ? (
          <EmptyState icon="circle-alert" title="Não conseguimos carregar os eventos" text="Verifique sua conexão e tente de novo.">
            <button className="btn btn-brand" onClick={() => window.location.reload()}>Tentar de novo</button>
          </EmptyState>
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            icon="search"
            title={hasActiveFilters ? "Nenhum evento com esses filtros" : "Nenhum evento disponível agora"}
            text={hasActiveFilters ? "Remova um dos filtros acima ou veja a lista completa." : "Novos eventos aparecem aqui assim que forem publicados."}
          >
            {hasActiveFilters && <button className="btn btn-brand" onClick={clearAllFilters}>Ver todos os eventos</button>}
          </EmptyState>
        ) : (
          <>
            <div className="events-grid">
              {visibleEvents.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
            {hasMore && (
              <div className="text-center mt-4">
                <button className="btn btn-secondary" onClick={() => setVisibleCount((n) => n + 20)}>
                  Mostrar mais ({filteredEvents.length - visibleCount})
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal de Filtros */}
      <FilterModal
        isOpen={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        onApply={handleApplyFilters}
        currentFilters={{
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          date: filters.date,
          sort: filters.sort,
          ageRating: filters.ageRating,
        }}
        priceRange={priceRange}
        triggerButtonRef={filterButtonRef}
      />
    </div>
  );
}

export default function EventsListPage() {
  return (
    <Suspense fallback={<div className="tx-page"><div className="container" style={{ maxWidth: 1200 }}><EventGridSkeleton /></div></div>}>
      <EventsListContent />
    </Suspense>
  );
}

