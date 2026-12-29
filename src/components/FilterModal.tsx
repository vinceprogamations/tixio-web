"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { PriceRangeSlider } from "./PriceRangeSlider";
import { QuickDateFilters } from "./QuickDateFilters";
import { AgeRating } from "./AgeRatingBadge";

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (filters: {
    minPrice: string;
    maxPrice: string;
    date: string;
    sort: string;
    ageRating?: AgeRating | "";
  }) => void;
  currentFilters: {
    minPrice: string;
    maxPrice: string;
    date: string;
    sort: string;
    ageRating?: AgeRating | "";
  };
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
        handleClose();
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
  }, [isOpen, triggerButtonRef, handleClose]);

  const handleApply = useCallback(() => {
    onApply(tempFilters);
    onClose();
  }, [tempFilters, onApply, onClose]);

  const handleClear = useCallback(() => {
    const cleared = {
      minPrice: '',
      maxPrice: '',
      date: '',
      sort: 'recent',
      ageRating: '' as AgeRating | "",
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
      minPrice: value[0].toString(),
      maxPrice: value[1].toString(),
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
                borderTopLeftRadius: "20px",
                borderTopRightRadius: "20px",
                animation: "drawerSlideUp 0.3s ease-out",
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
                borderRadius: "24px",
                animation: "modalSlideIn 0.3s ease-out",
              }),
          backgroundColor: "#fff",
          zIndex: 1101, // Acima de tudo, inclusive backdrop (1100)
          boxShadow: "0 10px 40px rgba(0, 0, 0, 0.2)",
          overflowY: "auto",
        }}
      >
        <div className={isMobile ? "p-3" : "p-4"}>
          {/* Cabeçalho */}
          <div className={`d-flex justify-content-between align-items-center ${isMobile ? "mb-3" : "mb-4"}`}>
            <h5
              id="filter-modal-title"
              className="mb-0 fw-semibold"
              style={{ color: "#1d1d1f" }}
            >
              <i className="fas fa-filter me-2" style={{ color: "#ff7a00" }}></i>
              Filtros
            </h5>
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
              <h6 className="text-muted mb-3 fw-600">Ordenar por:</h6>
              <div className="d-flex flex-column gap-2" role="radiogroup" aria-label="Opções de ordenação">
                {[
                  { value: "recent", label: "Recentes", icon: "fa-clock" },
                  { value: "priceAsc", label: "Preço: Menor para Maior", icon: "fa-arrow-up" },
                  { value: "priceDesc", label: "Preço: Maior para Menor", icon: "fa-arrow-down" },
                  { value: "dateAsc", label: "Data: Mais Próxima", icon: "fa-calendar-alt" },
                  { value: "dateDesc", label: "Data: Mais Distante", icon: "fa-calendar" },
                ].map((option) => (
                  <label
                    key={option.value}
                    className={`d-flex align-items-center p-3 rounded border cursor-pointer ${
                      tempFilters.sort === option.value
                        ? "border-brand bg-light"
                        : "border-secondary"
                    }`}
                    style={{
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                      backgroundColor: tempFilters.sort === option.value ? "rgba(255, 122, 0, 0.1)" : "transparent",
                    }}
                  >
                    <input
                      type="radio"
                      name="sort"
                      value={option.value}
                      checked={tempFilters.sort === option.value}
                      onChange={() =>
                        setTempFilters((prev) => ({ ...prev, sort: option.value }))
                      }
                      className="me-3"
                      style={{ cursor: "pointer" }}
                    />
                    <i className={`fas ${option.icon} me-2`} style={{ color: tempFilters.sort === option.value ? "#ff7a00" : "#6c757d" }}></i>
                    <span style={{ color: tempFilters.sort === option.value ? "#ff7a00" : "#212529", fontWeight: tempFilters.sort === option.value ? "600" : "normal" }}>
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Faixa de Preço */}
            <div className="mb-4">
              <h6 className="text-muted mb-3 fw-600">Faixa de Preço:</h6>
              <PriceRangeSlider
                min={priceRange.min}
                max={priceRange.max}
                value={priceSliderValue}
                onChange={handlePriceRangeChange}
              />
            </div>

            {/* Data */}
            <div className="mb-4">
              <h6 className="text-muted mb-3 fw-600">Data:</h6>
              <QuickDateFilters
                onSelect={(date) =>
                  setTempFilters((prev) => ({ ...prev, date: date || "" }))
                }
                selectedDate={tempFilters.date}
              />
              <div className="mt-3">
                <label className="form-label small text-muted">Ou selecione uma data específica:</label>
                <input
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
              <h6 className="text-muted mb-3 fw-600">Classificação Indicativa:</h6>
              <select
                className="form-select"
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
              <i className="fas fa-times me-2"></i>
              Limpar Filtros
            </button>
            <button
              type="button"
              className="btn btn-brand flex-fill"
              onClick={handleApply}
            >
              <i className="fas fa-check me-2"></i>
              Aplicar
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

