"use client";

import { useEffect, useState, useMemo, useRef, Suspense } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query } from "firebase/firestore";
import { SmartSearch, useSearchSuggestions } from "@/components/SmartSearch";
import { KeyboardShortcuts } from "@/components/KeyboardShortcuts";
import { useToast } from "@/components/Toast";
import { EventCard } from "@/components/EventCard";
import { EventCardSkeleton } from "@/components/EventCardSkeleton";
import { FilterModal } from "@/components/FilterModal";
import { useEventFilters, type EventRow } from "@/hooks/useEventFilters";
import { AgeRating } from "@/components/AgeRatingBadge";

export const dynamic = 'force-dynamic';

import { PREDEFINED_CATEGORIES } from "@/constants";

function EventsListContent() {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const [visibleCount, setVisibleCount] = useState(20);
  const toast = useToast();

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
    filteredEvents,
    resultsCount,
  } = useEventFilters(events);

  // Calcular range de preços para o slider
  const priceRange = useMemo(() => {
    if (events.length === 0) return { min: 0, max: 1000 };
    const prices = events.map(e => e.price).filter(p => p > 0);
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
  const suggestions = useSearchSuggestions(events, ['eventName', 'organizerName', 'location']);

  // Carregar eventos do Firestore
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, () => {
      // Apenas para garantir reatividade de auth
    });
    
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
      setLoading(false);
    });
    
    return () => {
      unsub();
      unsubAuth();
    };
  }, []);

  // Estado vazio inteligente
  const getEmptyStateMessage = () => {
    if (filters.searchText.trim()) {
      return {
        title: `Nenhum evento encontrado para "${filters.searchText}"`,
        message: "Tente buscar por outros termos ou ajustar os filtros.",
        action: () => {
          setSearchText("");
          toast.info("Filtros limpos", "Tente uma nova busca.");
        },
        actionLabel: "Limpar busca"
      };
    }
    
    const activeFilters = [];
    if (filters.selectedCategories.length > 0) activeFilters.push("categoria");
    if (filters.minPrice || filters.maxPrice) activeFilters.push("preço");
    if (filters.date) activeFilters.push("data");
    
    if (activeFilters.length > 0) {
      return {
        title: "Nenhum evento encontrado com seus filtros",
        message: `Tente remover o filtro de ${activeFilters.join(" ou ")} para ver mais resultados.`,
        action: () => {
          setMinPrice("");
          setMaxPrice("");
          setDate("");
          // Limpar categorias seria mais complexo, então deixamos apenas preço e data
        },
        actionLabel: "Limpar filtros"
      };
    }
    
    return {
      title: "Nenhum evento encontrado",
      message: "Não há eventos disponíveis no momento. Tente novamente mais tarde.",
      action: null,
      actionLabel: null
    };
  };

  const shortcuts = [
    {
      key: "/",
      description: "Focar na busca",
      action: () => {
        if (typeof window === 'undefined') return;
        const searchInput = document.querySelector('input[placeholder*="Buscar"]') as HTMLInputElement;
        searchInput?.focus();
      },
      category: "Navegação"
    },
    {
      key: "ctrl+r",
      description: "Recarregar lista",
      action: () => {
        if (typeof window === 'undefined') return;
        window.location.reload();
      },
      category: "Navegação"
    }
  ];


  return (
    <div 
      className="min-vh-100" 
      style={{ 
        background: "#fff7ef", 
        paddingTop: 'clamp(80px, 12vw, 100px)',
        // Padding-bottom com espaço para bottom tab bar (80px) + safe-area do Android + margem de segurança
        paddingBottom: `max(clamp(2rem, 5vw, 2.5rem), calc(80px + env(safe-area-inset-bottom, 0px) + 1rem))`
      }}
    >
      <KeyboardShortcuts shortcuts={shortcuts} />
      
      {/* Área de Filtros e Busca */}
      <div className="container py-3 py-md-4" style={{ maxWidth: 1200 }}>
        <div className="fade-in">
          {/* Linha 1: Barra de Busca (Ação Principal) */}
          <div className="mb-3 mb-md-4">
            <div className="position-relative">
              <SmartSearch
                placeholder="Buscar eventos por nome, local ou organizador..."
                onSearch={setSearchText}
                suggestions={suggestions}
                onSelect={(suggestion) => {
                  setSearchText(suggestion.text);
                  toast.info("Busca aplicada", `Filtrando por: ${suggestion.text}`);
                }}
              />
              <i className="fas fa-search position-absolute top-50 end-0 translate-middle-y me-3 text-muted"></i>
            </div>
          </div>

          {/* Linha 2: Barra de Ferramentas de Filtro (Categorias + Filtros Avançados) */}
          <div className="d-flex justify-content-between align-items-center gap-2 gap-md-3 mb-3 mb-md-4 flex-wrap">
            {/* Chips de Categoria (Esquerda) - Sem label */}
            <div
              className="chip-group"
              style={{
                display: "flex",
                overflowX: "auto",
                overflowY: "hidden",
                gap: "0.5rem",
                paddingBottom: "0.5rem",
                scrollbarWidth: "thin",
                scrollbarColor: "#ff7a00 #f5f5f7",
                flex: "1 1 auto",
                minWidth: 0, // Permite que o flex-grow funcione corretamente
                WebkitOverflowScrolling: "touch", // Melhor scroll em iOS
              }}
            >
              {PREDEFINED_CATEGORIES.map((cat) => {
                const isOn = filters.selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`chip ${isOn ? 'active' : ''}`}
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={isOn}
                    style={{ flexShrink: 0 }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            
            {/* Botão Filtros (Direita) */}
            <button
              ref={filterButtonRef}
              type="button"
              className="btn w-100 w-md-auto"
              onClick={() => setShowFilterModal(true)}
              style={{
                minWidth: 'clamp(120px, 25vw, 140px)',
                minHeight: '44px',
                background: 'linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)',
                border: 'none',
                color: '#fff',
                borderRadius: '12px',
                fontWeight: '600',
                padding: 'clamp(0.75rem, 2vw, 0.875rem) clamp(1rem, 3vw, 1.25rem)',
                fontSize: 'clamp(0.875rem, 2.5vw, 1rem)',
                boxShadow: '0 2px 8px rgba(255, 122, 0, 0.3)',
                transition: 'all 0.2s ease',
                flexShrink: 0,
                zIndex: 10,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(255, 122, 0, 0.4)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 2px 8px rgba(255, 122, 0, 0.3)';
              }}
              aria-label="Abrir filtros"
              aria-controls="filter-modal"
              aria-expanded={showFilterModal}
            >
              <i className="fas fa-filter me-2"></i>
              Filtros
              {(() => {
                const activeFiltersCount = [
                  filters.minPrice || filters.maxPrice,
                  filters.date,
                  filters.sort !== 'recent',
                ].filter(Boolean).length;
                
                return activeFiltersCount > 0 ? (
                  <span 
                    className="badge ms-2" 
                    style={{ 
                      fontSize: '0.75rem',
                      backgroundColor: '#fff',
                      color: '#ff7a00',
                      fontWeight: '700',
                      padding: '4px 8px',
                      borderRadius: '10px',
                    }}
                  >
                    {activeFiltersCount}
                  </span>
                ) : null;
              })()}
            </button>
          </div>

          {/* Linha 3: Ajuda e Contador (Acima do Grid) */}
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3 mb-md-4">
            <small style={{ color: 'var(--text-primary)', fontSize: 'clamp(0.75rem, 2vw, 0.875rem)' }} className="d-none d-sm-block">
              <kbd className="bg-light" style={{ color: 'var(--text-primary)', fontWeight: '600' }}>/</kbd> para buscar, <kbd className="bg-light" style={{ color: 'var(--text-primary)', fontWeight: '600' }}>Ctrl + /</kbd> para atalhos
            </small>
            <span className="text-muted fw-semibold" style={{ fontSize: 'clamp(0.875rem, 2.5vw, 1rem)' }}>
              {resultsCount} evento{resultsCount !== 1 ? 's' : ''} encontrado{resultsCount !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Grid de Eventos */}
        <div className="fade-in" style={{ animationDelay: '0.1s' }}>
          {loading ? (
            <div className="events-grid">
              {Array.from({ length: 8 }).map((_, i) => (
                <EventCardSkeleton key={i} />
              ))}
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="text-center py-5">
              <div className="text-muted">
                <i className="fas fa-search fa-3x mb-3" style={{ opacity: 0.5 }}></i>
                <h5 className="mb-3">{getEmptyStateMessage().title}</h5>
                <p className="mb-4">{getEmptyStateMessage().message}</p>
                {getEmptyStateMessage().action && (
                  <button
                    className="btn btn-brand"
                    onClick={getEmptyStateMessage().action || undefined}
                  >
                    <i className="fas fa-times me-2"></i>
                    {getEmptyStateMessage().actionLabel}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="events-grid">
                {visibleEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
              {hasMore && (
                <div className="text-center mt-4">
                  <button
                    className="btn btn-outline-primary"
                    onClick={() => setVisibleCount(prev => prev + 20)}
                  >
                    <i className="fas fa-chevron-down me-2"></i>
                    Carregar Mais ({filteredEvents.length - visibleCount} restantes)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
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
    <Suspense fallback={<div>Carregando...</div>}>
      <EventsListContent />
    </Suspense>
  );
}

