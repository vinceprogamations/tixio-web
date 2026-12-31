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

const localDay = (value: string, hours: [number, number, number, number]) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, ...hours);
};

/** Início e fim do período, com os dois dias inteiros incluídos no horário de quem está vendo. */
export function periodDates(period: PeriodFilter, customStart = "", customEnd = "", now = new Date()) {
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()];
  switch (period) {
    case "7days": return { start: new Date(year, month, day - 6), end: now };
    case "30days": return { start: new Date(year, month, day - 29), end: now };
    case "thismonth": return { start: new Date(year, month, 1), end: now };
    case "lastmonth": return { start: new Date(year, month - 1, 1), end: new Date(year, month, 0, 23, 59, 59, 999) };
    case "custom": return {
      start: customStart ? localDay(customStart, [0, 0, 0, 0]) : new Date(0),
      end: customEnd ? localDay(customEnd, [23, 59, 59, 999]) : now,
    };
  }
}

/** Dia no horário local. O ISO usa o horário de Londres e jogaria a venda da noite para o dia seguinte. */
const dayKey = (date: Date) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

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
        key = dayKey(date);
        break;
      case "weekly": {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = dayKey(weekStart);
        break;
      }
      case "monthly":
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        break;
      default:
        key = dayKey(date);
    }
    
    grouped[key] = (grouped[key] || 0) + value;
  });
  
  return Object.entries(grouped)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, value]) => ({ label, value }));
}
