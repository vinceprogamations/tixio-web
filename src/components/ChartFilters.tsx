"use client";

import React from "react";

export type PeriodFilter = "7days" | "30days" | "thismonth" | "lastmonth" | "custom";
export type GroupingFilter = "daily" | "weekly" | "monthly";

interface ChartFiltersProps {
  period: PeriodFilter;
  onPeriodChange: (period: PeriodFilter) => void;
  grouping: GroupingFilter;
  onGroupingChange: (grouping: GroupingFilter) => void;
  customStartDate?: string;
  customEndDate?: string;
  onCustomDateChange?: (start: string, end: string) => void;
  showGrouping?: boolean;
}

export function ChartFilters({
  period,
  onPeriodChange,
  grouping,
  onGroupingChange,
  customStartDate,
  customEndDate,
  onCustomDateChange,
  showGrouping = true
}: ChartFiltersProps) {
  const getPeriodLabel = (p: PeriodFilter) => {
    switch (p) {
      case "7days": return "Últimos 7 dias";
      case "30days": return "Últimos 30 dias";
      case "thismonth": return "Este mês";
      case "lastmonth": return "Mês passado";
      case "custom": return "Escolher datas";
      default: return p;
    }
  };

  const getGroupingLabel = (g: GroupingFilter) => {
    switch (g) {
      case "daily": return "Por dia";
      case "weekly": return "Por semana";
      case "monthly": return "Por mês";
      default: return g;
    }
  };

  return (
    <div className="mb-3">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <div className="chip-group flex-grow-1" role="group" aria-label="Período" style={{ minWidth: 0, flexBasis: 320 }}>
          {(["7days", "30days", "thismonth", "lastmonth", "custom"] as PeriodFilter[]).map((p) => (
            <button
              key={p}
              type="button"
              className={`chip ${period === p ? "active" : ""}`}
              aria-pressed={period === p}
              onClick={() => onPeriodChange(p)}
            >
              {getPeriodLabel(p)}
            </button>
          ))}
        </div>
        {showGrouping && (
          <select
            className="form-select"
            style={{ width: "auto" }}
            aria-label="Agrupar por"
            value={grouping}
            onChange={(e) => onGroupingChange(e.target.value as GroupingFilter)}
          >
            {(["daily", "weekly", "monthly"] as GroupingFilter[]).map((g) => (
              <option key={g} value={g}>{getGroupingLabel(g)}</option>
            ))}
          </select>
        )}
      </div>
      {period === "custom" && onCustomDateChange && (
        <div className="row g-2 mt-1" style={{ maxWidth: 440 }}>
          <label className="col-6 small">
            De
            <input type="date" className="form-control" value={customStartDate || ""} onChange={(e) => onCustomDateChange(e.target.value, customEndDate || "")} />
          </label>
          <label className="col-6 small">
            Até
            <input type="date" className="form-control" value={customEndDate || ""} onChange={(e) => onCustomDateChange(customStartDate || "", e.target.value)} />
          </label>
        </div>
      )}
    </div>
  );
}

// Hook para calcular datas baseado no filtro de período
export function usePeriodDates(period: PeriodFilter, customStart?: string, customEnd?: string) {
  const now = new Date();
  
  switch (period) {
    case "7days": {
      const start = new Date(now);
      start.setDate(start.getDate() - 7);
      return { start, end: now };
    }
    case "30days": {
      const start = new Date(now);
      start.setDate(start.getDate() - 30);
      return { start, end: now };
    }
    case "thismonth": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start, end: now };
    }
    case "lastmonth": {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { start, end };
    }
    case "custom": {
      const start = customStart ? new Date(customStart) : new Date();
      const end = customEnd ? new Date(customEnd) : new Date();
      return { start, end };
    }
    default:
      return { start: new Date(), end: new Date() };
  }
}

// Função para agrupar dados por período
export function groupDataByPeriod(
  data: Array<{ date: Date; value: number }>,
  grouping: GroupingFilter
): Array<{ label: string; value: number }> {
  const grouped: Record<string, number> = {};
  
  data.forEach(({ date, value }) => {
    let key: string;
    
    switch (grouping) {
      case "daily":
        key = date.toISOString().slice(0, 10);
        break;
      case "weekly":
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = weekStart.toISOString().slice(0, 10);
        break;
      case "monthly":
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        break;
      default:
        key = date.toISOString().slice(0, 10);
    }
    
    grouped[key] = (grouped[key] || 0) + value;
  });
  
  return Object.entries(grouped)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, value]) => ({ label, value }));
}
