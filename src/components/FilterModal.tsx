"use client";

import { Icon } from "@/components/Icon";
import { useState, useEffect, useRef, useCallback } from "react";
import { PriceRangeSlider } from "./PriceRangeSlider";
import { QuickDateFilters } from "./QuickDateFilters";
import { AgeRating } from "./AgeRatingBadge";
import type { EventFilters, SortOption } from "@/utils/eventFilters";

type ModalFilters = Pick<EventFilters, "minPrice" | "maxPrice" | "date" | "sort" | "ageRating">;

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (filters: ModalFilters) => void;
  currentFilters: ModalFilters;
  priceRange: { min: number; max: number };
  triggerButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

export function FilterModal({
  isOpen,
  onClose,
  onApply,
  currentFilters,
  priceRange,
  triggerButtonRef,
}: FilterModalProps) {
  const [tempFilters, setTempFilters] = useState(currentFilters);
  const [isMobile, setIsMobile] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Detectar mobile/desktop
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const checkMobile = () => setIsMobile(window.innerWidth < 992);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Sincronizar tempFilters quando currentFilters mudar (mas só se modal estiver fechado)
  useEffect(() => {
    if (!isOpen) {
      setTempFilters(currentFilters);
    }
  }, [currentFilters, isOpen]);

  const handleClose = useCallback(() => {
    // Descartar mudanças temporárias
    setTempFilters(currentFilters);
    onClose();
  }, [currentFilters, onClose]);

  // Os eventos chegam ao vivo: sem a referência, cada chegada tirava o foco do campo em uso
  const closeRef = useRef(handleClose);
  useEffect(() => {
    closeRef.current = handleClose;
  }, [handleClose]);

  // Focus trap e gerenciamento de foco
  useEffect(() => {
    if (!isOpen) return;

    // Focar no botão de fechar ao abrir
    setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 100);

    // Focus trap: capturar Tab e Shift+Tab
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current();
        return;
      }

      if (e.key !== 'Tab') return;

      if (!modalRef.current) return;

      const focusableElements = modalRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      const firstElement = focusableElements[0] as HTMLElement;
      const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

      if (e.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        // Tab
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      // Retornar foco ao botão que abriu
      if (triggerButtonRef?.current) {
        triggerButtonRef.current.focus();
      }
    };
  }, [isOpen, triggerButtonRef]);

  const handleApply = useCallback(() => {
    onApply(tempFilters);
    onClose();
  }, [tempFilters, onApply, onClose]);

  const handleClear = useCallback(() => {
    const cleared: ModalFilters = {
      minPrice: '',
      maxPrice: '',
      date: '',
      sort: 'recent',
      ageRating: '',
    };
    setTempFilters(cleared);
  }, []);

  if (!isOpen) return null;

  const priceSliderValue: [number, number] = [
    tempFilters.minPrice ? parseFloat(tempFilters.minPrice) : priceRange.min,
    tempFilters.maxPrice ? parseFloat(tempFilters.maxPrice) : priceRange.max,
  ].map((val, idx) => {
    const range = idx === 0 ? priceRange.min : priceRange.max;
    return isNaN(val) ? range : val;
  }) as [number, number];

  const handlePriceRangeChange = (value: [number, number]) => {
    setTempFilters(prev => ({
      ...prev,
      // A ponta da faixa não filtra nada
      minPrice: value[0] <= priceRange.min ? "" : String(value[0]),
      maxPrice: value[1] >= priceRange.max ? "" : String(value[1]),
    }));
  };

  return (
    <>
      {/* Backdrop - Camada mais alta para ficar acima de tudo, inclusive navbar */}
      <div
        className="position-fixed top-0 start-0 w-100 h-100"
        style={{
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          zIndex: 1100, // Acima da navbar (1000) e bottom bar (1000)
          animation: "fadeIn 0.2s ease-in-out",
        }}
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Modal/Drawer - Camada mais alta de todas */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-modal-title"
        className="position-fixed"
        style={{
          // Desktop: Modal centralizado
          // Mobile: Drawer de baixo
          ...(isMobile
            ? {
                bottom: 0,
                left: 0,
                right: 0,
                maxHeight: "90vh",
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                animation: "drawerSlideUp 200ms ease-out",
                WebkitOverflowScrolling: "touch",
                paddingBottom: `max(1rem, env(safe-area-inset-bottom, 0px))`, // Espaço para barra do Android
              }
            : {
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "90%",
                maxWidth: "500px",
                maxHeight: "90vh",
                borderRadius: "16px",
                animation: "modalSlideIn 200ms ease-out",
              }),
          backgroundColor: "#fff",
          zIndex: 1101, // Acima de tudo, inclusive backdrop (1100)
          boxShadow: "var(--shadow-raised)",
          overflowY: "auto",
        }}
      >
        <div className={isMobile ? "p-3" : "p-4"}>
          {/* Cabeçalho */}
          <div className={`d-flex justify-content-between align-items-center ${isMobile ? "mb-3" : "mb-4"}`}>
            <h2
              id="filter-modal-title"
              className="tx-section-title"
            >
              <Icon name="sliders-horizontal" className="me-2" />
              Filtros
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              className="btn-close"
              onClick={handleClose}
              aria-label="Fechar filtros"
            />
          </div>

          {/* Corpo */}
          <div className="mb-4">
            {/* Ordenação */}
            <div className="mb-4">
              <h3 className="h6 fw-semibold mb-2">Ordenar por</h3>
              <select
                className="form-select"
                aria-label="Ordenar por"
                value={tempFilters.sort}
                onChange={(e) => setTempFilters((prev) => ({ ...prev, sort: e.target.value as SortOption }))}
              >
                <option value="recent">Mais recentes</option>
                <option value="dateAsc">Data mais próxima</option>
                <option value="dateDesc">Data mais distante</option>
                <option value="priceAsc">Menor preço</option>
                <option value="priceDesc">Maior preço</option>
              </select>
            </div>

            {/* Faixa de Preço */}
            <div className="mb-4">
              <h3 className="h6 fw-semibold mb-2">Faixa de preço</h3>
              <PriceRangeSlider
                min={priceRange.min}
                max={priceRange.max}
                value={priceSliderValue}
                onChange={handlePriceRangeChange}
              />
            </div>

            {/* Data */}
            <div className="mb-4">
              <h3 className="h6 fw-semibold mb-2">Data</h3>
              <QuickDateFilters
                onSelect={(date) =>
                  setTempFilters((prev) => ({ ...prev, date: date || "" }))
                }
                selectedDate={tempFilters.date}
              />
              <div className="mt-3">
                <label className="form-label small text-muted" htmlFor="filtro-data">Ou selecione uma data específica:</label>
                <input
                  id="filtro-data"
                  className="form-control"
                  type="date"
                  value={tempFilters.date}
                  onChange={(e) =>
                    setTempFilters((prev) => ({ ...prev, date: e.target.value }))
                  }
                />
              </div>
            </div>

            {/* Classificação Indicativa */}
            <div className="mb-4">
              <h3 className="h6 fw-semibold mb-2">Classificação indicativa</h3>
              <select
                className="form-select"
                aria-label="Classificação indicativa"
                value={tempFilters.ageRating || ""}
                onChange={(e) =>
                  setTempFilters((prev) => ({ ...prev, ageRating: e.target.value as AgeRating | "" }))
                }
              >
                <option value="">Todas as classificações</option>
                <option value="L">L - Livre para todos</option>
                <option value="10">10 anos</option>
                <option value="12">12 anos</option>
                <option value="14">14 anos</option>
                <option value="16">16 anos</option>
                <option value="18">18 anos</option>
              </select>
            </div>
          </div>

          {/* Rodapé */}
          <div className="d-flex gap-2 border-top pt-3">
            <button
              type="button"
              className="btn btn-outline-secondary flex-fill"
              onClick={handleClear}
            >
              Limpar
            </button>
            <button
              type="button"
              className="btn btn-brand flex-fill"
              onClick={handleApply}
            >
              Ver eventos
            </button>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes modalSlideIn {
          from {
            opacity: 0;
            transform: translate(-50%, -60%);
          }
          to {
            opacity: 1;
            transform: translate(-50%, -50%);
          }
        }

        @keyframes drawerSlideUp {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}

