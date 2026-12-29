"use client";

import { useMemo } from "react";

interface QuickDateFiltersProps {
  onSelect: (date: string | null) => void;
  selectedDate: string;
  className?: string;
}

export function QuickDateFilters({ onSelect, selectedDate, className = "" }: QuickDateFiltersProps) {
  const quickDates = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const thisWeekend = new Date(today);
    const dayOfWeek = today.getDay();
    const daysUntilSaturday = 6 - dayOfWeek;
    thisWeekend.setDate(today.getDate() + daysUntilSaturday);
    
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    
    const formatDate = (date: Date) => {
      return date.toISOString().split('T')[0];
    };

    return [
      { label: "Hoje", value: formatDate(today), icon: "fa-calendar-day" },
      { label: "Amanhã", value: formatDate(tomorrow), icon: "fa-calendar-plus" },
      { label: "Este Fim de Semana", value: formatDate(thisWeekend), icon: "fa-calendar-week" },
      { label: "Próxima Semana", value: formatDate(nextWeek), icon: "fa-calendar-alt" },
    ];
  }, []);

  return (
    <div className={`quick-date-filters mb-3 ${className}`}>
      <div className="d-flex flex-wrap gap-2">
        <button
          type="button"
          className={`chip ${selectedDate === "" ? "active" : ""}`}
          onClick={() => onSelect("")}
          aria-pressed={selectedDate === ""}
        >
          <i className="fas fa-times me-1"></i>
          Todas as Datas
        </button>
        {quickDates.map((date) => (
          <button
            key={date.value}
            type="button"
            className={`chip ${selectedDate === date.value ? "active" : ""}`}
            onClick={() => onSelect(date.value)}
            aria-pressed={selectedDate === date.value}
          >
            <i className={`fas ${date.icon} me-1`}></i>
            {date.label}
          </button>
        ))}
      </div>
    </div>
  );
}

