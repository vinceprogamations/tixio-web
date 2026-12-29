"use client";

import { useState, useEffect, useCallback } from "react";

interface PriceRangeSliderProps {
  min: number;
  max: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  step?: number;
  className?: string;
}

export function PriceRangeSlider({
  min,
  max,
  value,
  onChange,
  step = 1,
  className = "",
}: PriceRangeSliderProps) {
  const [localValue, setLocalValue] = useState<[number, number]>(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleMinChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newMin = Math.min(Number(e.target.value), localValue[1] - step);
      const newValue: [number, number] = [newMin, localValue[1]];
      setLocalValue(newValue);
      onChange(newValue);
    },
    [localValue, onChange, step]
  );

  const handleMaxChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newMax = Math.max(Number(e.target.value), localValue[0] + step);
      const newValue: [number, number] = [localValue[0], newMax];
      setLocalValue(newValue);
      onChange(newValue);
    },
    [localValue, onChange, step]
  );

  const minPercent = ((localValue[0] - min) / (max - min)) * 100;
  const maxPercent = ((localValue[1] - min) / (max - min)) * 100;

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className={`price-range-slider ${className}`}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="text-center">
          <small className="text-muted d-block mb-1">Mínimo</small>
          <strong style={{ color: "#ff7a00", fontSize: "0.9rem" }}>
            {formatCurrency(localValue[0])}
          </strong>
        </div>
        <div className="text-center">
          <small className="text-muted d-block mb-1">Máximo</small>
          <strong style={{ color: "#ff7a00", fontSize: "0.9rem" }}>
            {formatCurrency(localValue[1])}
          </strong>
        </div>
      </div>

      <div className="position-relative" style={{ height: "40px", paddingTop: "20px" }}>
        {/* Track */}
        <div
          className="position-absolute"
          style={{
            height: "4px",
            width: "100%",
            background: "#e5e7eb",
            borderRadius: "2px",
            top: "50%",
            transform: "translateY(-50%)",
          }}
        />

        {/* Active Range */}
        <div
          className="position-absolute"
          style={{
            height: "4px",
            left: `${minPercent}%`,
            width: `${maxPercent - minPercent}%`,
            background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
            borderRadius: "2px",
            top: "50%",
            transform: "translateY(-50%)",
          }}
        />

        {/* Min Thumb */}
        <input
          type="range"
          min={min}
          max={max}
          value={localValue[0]}
          step={step}
          onChange={handleMinChange}
          className="position-absolute"
          style={{
            width: "100%",
            height: "20px",
            top: "50%",
            transform: "translateY(-50%)",
            opacity: 0,
            cursor: "pointer",
            zIndex: 2,
          }}
        />

        {/* Max Thumb */}
        <input
          type="range"
          min={min}
          max={max}
          value={localValue[1]}
          step={step}
          onChange={handleMaxChange}
          className="position-absolute"
          style={{
            width: "100%",
            height: "20px",
            top: "50%",
            transform: "translateY(-50%)",
            opacity: 0,
            cursor: "pointer",
            zIndex: 3,
          }}
        />

        {/* Visual Thumbs */}
        <div
          className="position-absolute"
          style={{
            left: `calc(${minPercent}% - 10px)`,
            top: "50%",
            transform: "translateY(-50%)",
            width: "20px",
            height: "20px",
            background: "#fff",
            border: "3px solid #ff7a00",
            borderRadius: "50%",
            boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
            pointerEvents: "none",
            zIndex: 1,
          }}
        />
        <div
          className="position-absolute"
          style={{
            left: `calc(${maxPercent}% - 10px)`,
            top: "50%",
            transform: "translateY(-50%)",
            width: "20px",
            height: "20px",
            background: "#fff",
            border: "3px solid #ff7a00",
            borderRadius: "50%",
            boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
            pointerEvents: "none",
            zIndex: 1,
          }}
        />
      </div>
    </div>
  );
}

