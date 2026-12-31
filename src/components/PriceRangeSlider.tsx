"use client";

import styles from "./PriceRangeSlider.module.css";

interface PriceRangeSliderProps {
  min: number;
  max: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  step?: number;
  className?: string;
}

const currency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function PriceRangeSlider({ min, max, value, onChange, step = 1, className = "" }: PriceRangeSliderProps) {
  const [low, high] = value;
  const percent = (amount: number) => (max > min ? Math.min(100, Math.max(0, ((amount - min) / (max - min)) * 100)) : amount === low ? 0 : 100);

  const ends = [
    { label: "Mínimo", name: "Preço mínimo", amount: low, change: (next: number) => onChange([Math.min(next, high), high]) },
    { label: "Máximo", name: "Preço máximo", amount: high, change: (next: number) => onChange([low, Math.max(next, low)]) },
  ];

  return (
    <div className={className}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        {ends.map(({ label, amount }) => (
          <div key={label} className="text-center">
            <small className="text-muted d-block mb-1">{label}</small>
            <strong style={{ color: "var(--brand-text)", fontSize: "0.9rem" }}>{currency(amount)}</strong>
          </div>
        ))}
      </div>

      <div className={styles.slider}>
        <div className={styles.track} />
        <div className={styles.range} style={{ left: `${percent(low)}%`, width: `${Math.max(0, percent(high) - percent(low))}%` }} />
        {ends.map(({ label, name, amount, change }, index) => (
          <div key={label}>
            <input
              type="range"
              className={styles.input}
              // Com as duas bolinhas juntas no fim da linha, a de mínimo fica por cima: é a única que ainda anda
              style={{ zIndex: index === 0 && percent(low) > 50 ? 3 : 2 }}
              min={min}
              max={max}
              step={step}
              value={amount}
              aria-label={name}
              aria-valuetext={currency(amount)}
              onChange={(e) => change(Number(e.target.value))}
            />
            <div className={styles.thumb} style={{ left: `${percent(amount)}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}
