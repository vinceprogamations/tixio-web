"use client";

import { Icon } from "@/components/Icon";
interface QuantitySelectorProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function QuantitySelector({ 
  value, 
  min = 1, 
  max = 10, 
  onChange, 
  disabled = false 
}: QuantitySelectorProps) {
  const handleDecrease = () => {
    if (!disabled && value > min) {
      onChange(value - 1);
    }
  };

  const handleIncrease = () => {
    if (!disabled && value < max) {
      onChange(value + 1);
    }
  };

  const isDecreaseDisabled = disabled || value <= min;
  const isIncreaseDisabled = disabled || value >= max;

  return (
    <div className="quantity-selector d-flex align-items-center">
      <button
        className="quantity-btn btn btn-outline-secondary"
        onClick={handleDecrease}
        disabled={isDecreaseDisabled}
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "8px 0 0 8px",
          borderRight: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}
        title={isDecreaseDisabled ? "Quantidade mínima" : "Diminuir quantidade"}
      >
        <Icon name="minus" />
      </button>
      
      <div 
        className="quantity-display d-flex align-items-center justify-content-center"
        style={{
          width: "60px",
          height: "40px",
          border: "1px solid #dee2e6",
          borderLeft: "none",
          borderRight: "none",
          backgroundColor: disabled ? "#f8f9fa" : "white",
          fontWeight: "600",
          fontSize: "1rem"
        }}
      >
        {value}
      </div>
      
      <button
        className="quantity-btn btn btn-outline-secondary"
        onClick={handleIncrease}
        disabled={isIncreaseDisabled}
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "0 8px 8px 0",
          borderLeft: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}
        title={isIncreaseDisabled ? "Quantidade máxima" : "Aumentar quantidade"}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}
