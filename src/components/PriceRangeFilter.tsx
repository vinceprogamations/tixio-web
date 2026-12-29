"use client";

interface PriceRangeFilterProps {
  minPrice: number;
  maxPrice: number;
  onPriceChange: (min: number, max: number) => void;
}

export function PriceRangeFilter({ minPrice, maxPrice, onPriceChange }: PriceRangeFilterProps) {
  const priceRanges = [
    { label: "Todos", min: 0, max: Infinity },
    { label: "Até R$ 50", min: 0, max: 50 },
    { label: "R$ 50 - R$ 100", min: 50, max: 100 },
    { label: "R$ 100 - R$ 200", min: 100, max: 200 },
    { label: "R$ 200+", min: 200, max: Infinity }
  ];

  const isActive = (range: { min: number; max: number }) => {
    return minPrice === range.min && maxPrice === range.max;
  };

  return (
    <div className="mb-4">
      <h6 className="text-muted mb-3">Filtrar por Preço</h6>
      <div className="d-flex flex-wrap gap-2">
        {priceRanges.map((range) => (
          <button
            key={range.label}
            className={`btn btn-sm ${isActive(range) ? 'btn-pill-active' : 'btn-pill-inactive'}`}
            onClick={() => onPriceChange(range.min, range.max)}
            style={{
              borderRadius: "20px",
              padding: "6px 12px",
              fontSize: "0.85rem",
              fontWeight: "500",
              border: "1px solid #ff7a00",
              transition: "all 0.2s ease"
            }}
          >
            {range.label}
          </button>
        ))}
      </div>
    </div>
  );
}
