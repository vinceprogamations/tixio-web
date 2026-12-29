"use client";

import { useState, useRef, useEffect } from "react";

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  label?: string;
  required?: boolean;
  className?: string;
  id?: string;
}

/**
 * Date Picker melhorado para mobile
 * Permite seleção fácil de datas antigas (ex: 1960)
 */
export function DatePicker({
  value,
  onChange,
  min = "1900-01-01",
  max,
  label,
  required = false,
  className = "",
  id,
}: DatePickerProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [day, setDay] = useState<number>(new Date().getDate());
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        setYear(date.getFullYear());
        setMonth(date.getMonth() + 1);
        setDay(date.getDate());
      }
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };

    if (showPicker) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside as any);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside as any);
    };
  }, [showPicker]);

  const handleDateChange = (newYear: number, newMonth: number, newDay: number) => {
    const dateStr = `${newYear}-${String(newMonth).padStart(2, "0")}-${String(newDay).padStart(2, "0")}`;
    onChange(dateStr);
    setShowPicker(false);
  };

  // Gerar anos (de 1900 até hoje)
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 1899 }, (_, i) => currentYear - i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className={`date-picker-wrapper ${className}`}>
      {label && (
        <label className="form-label" htmlFor={id}>
          {label} {required && <span className="text-danger">*</span>}
        </label>
      )}
      
      {/* Input nativo (melhor para mobile) */}
      <input
        type="date"
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        min={min}
        max={max || new Date().toISOString().split("T")[0]}
        required={required}
        className="form-control"
        style={{
          fontSize: "1rem",
          padding: "0.75rem",
          minHeight: "44px", // Touch target
        }}
      />

      {/* Helper: Mostrar seletores manuais para desktop (opcional) */}
      {showPicker && (
        <div
          ref={pickerRef}
          className="date-picker-dropdown"
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            background: "white",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
            padding: "1rem",
            marginTop: "0.5rem",
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            zIndex: 1000,
          }}
        >
          <div className="row g-2">
            <div className="col-4">
              <label className="form-label small">Ano</label>
              <select
                className="form-select form-select-sm"
                value={year}
                onChange={(e) => {
                  const newYear = Number(e.target.value);
                  setYear(newYear);
                  handleDateChange(newYear, month, Math.min(day, new Date(newYear, month, 0).getDate()));
                }}
                style={{ fontSize: "0.875rem" }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-4">
              <label className="form-label small">Mês</label>
              <select
                className="form-select form-select-sm"
                value={month}
                onChange={(e) => {
                  const newMonth = Number(e.target.value);
                  setMonth(newMonth);
                  const maxDay = new Date(year, newMonth, 0).getDate();
                  handleDateChange(year, newMonth, Math.min(day, maxDay));
                }}
                style={{ fontSize: "0.875rem" }}
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    {new Date(2000, m - 1, 1).toLocaleDateString("pt-BR", { month: "long" })}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-4">
              <label className="form-label small">Dia</label>
              <select
                className="form-select form-select-sm"
                value={day}
                onChange={(e) => {
                  const newDay = Number(e.target.value);
                  setDay(newDay);
                  handleDateChange(year, month, newDay);
                }}
                style={{ fontSize: "0.875rem" }}
              >
                {days.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

