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
      return date.toLocaleDateString("sv-SE"); // AAAA-MM-DD, no dia de quem está vendo
    };

    return [
      { label: "Hoje", value: formatDate(today) },
      { label: "Amanhã", value: formatDate(tomorrow) },
      { label: "Sábado", value: formatDate(thisWeekend) },
      { label: "Daqui a 7 dias", value: formatDate(nextWeek) },
    ].filter((item, index, all) => all.findIndex((other) => other.value === item.value) === index); // na sexta, amanhã já é sábado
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
          Todas as datas
        </button>
        {quickDates.map((date) => (
          <button
            key={date.value}
            type="button"
            className={`chip ${selectedDate === date.value ? "active" : ""}`}
            onClick={() => onSelect(date.value)}
            aria-pressed={selectedDate === date.value}
          >
            {date.label}
          </button>
        ))}
      </div>
    </div>
  );
}

