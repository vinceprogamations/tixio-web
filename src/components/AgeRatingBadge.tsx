"use client";

import React, { useState } from "react";

export type AgeRating = "L" | "10" | "12" | "14" | "16" | "18";

interface AgeRatingBadgeProps {
  rating: AgeRating;
  position?: "card" | "detail";
  showTooltip?: boolean;
  reason?: string;
  className?: string;
}

const RATING_CONFIG: Record<AgeRating, {
  color: string;
  textColor: string;
  label: string;
  description: string;
}> = {
  "L": {
    color: "#00C853",
    textColor: "#FFFFFF",
    label: "L",
    description: "Livre para todos os públicos"
  },
  "10": {
    color: "#2962FF",
    textColor: "#FFFFFF",
    label: "10",
    description: "Não recomendado para menores de 10 anos"
  },
  "12": {
    color: "#FFD600",
    textColor: "#000000",
    label: "12",
    description: "Não recomendado para menores de 12 anos"
  },
  "14": {
    color: "#FF6D00",
    textColor: "#FFFFFF",
    label: "14",
    description: "Não recomendado para menores de 14 anos"
  },
  "16": {
    color: "#D50000",
    textColor: "#FFFFFF",
    label: "16",
    description: "Não recomendado para menores de 16 anos"
  },
  "18": {
    color: "#212121",
    textColor: "#FFFFFF",
    label: "18",
    description: "Não recomendado para menores de 18 anos"
  }
};

export function AgeRatingBadge({ 
  rating, 
  position = "card",
  showTooltip = true,
  reason,
  className = ""
}: AgeRatingBadgeProps) {
  const [showTooltipState, setShowTooltipState] = useState(false);
  const config = RATING_CONFIG[rating];

  if (position === "card") {
    // Badge compacto para cards (canto superior direito da imagem)
    return (
      <div 
        className={`position-absolute ${className}`}
        style={{
          top: "10px",
          right: "10px",
          zIndex: 10,
        }}
      >
        <div
          className="position-relative"
          onMouseEnter={() => showTooltip && setShowTooltipState(true)}
          onMouseLeave={() => setShowTooltipState(false)}
          onClick={() => showTooltip && setShowTooltipState(!showTooltipState)}
          role="button"
          tabIndex={0}
          aria-label={`Classificação indicativa: ${config.description}`}
        >
          <div
            style={{
              backgroundColor: config.color,
              color: config.textColor,
              width: "36px",
              height: "36px",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "bold",
              fontSize: "14px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
              border: "2px solid rgba(255,255,255,0.9)",
              cursor: showTooltip ? "pointer" : "default",
              transition: "transform 0.2s ease",
            }}
            onMouseEnter={(e) => {
              if (showTooltip) {
                e.currentTarget.style.transform = "scale(1.1)";
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "scale(1)";
            }}
          >
            {config.label}
          </div>

          {/* Tooltip */}
          {showTooltip && showTooltipState && (
            <div
              className="position-absolute"
              style={{
                top: "100%",
                right: 0,
                marginTop: "8px",
                backgroundColor: "#343A40",
                color: "#FFFFFF",
                padding: "8px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                whiteSpace: "nowrap",
                boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                zIndex: 1000,
                maxWidth: "250px",
              }}
            >
              <div className="fw-bold mb-1">{config.description}</div>
              {reason && (
                <div className="text-muted" style={{ fontSize: "11px" }}>
                  {reason}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Badge completo para página de detalhes (Pílula)
  return (
    <div className={`d-inline-flex align-items-center gap-2 ${className}`}>
      <div
        style={{
          backgroundColor: config.color,
          color: config.textColor,
          width: "40px",
          height: "40px",
          borderRadius: "8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: "bold",
          fontSize: "16px",
          boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
        }}
      >
        {config.label}
      </div>
      <div
        className="px-3 py-2 rounded"
        style={{
          backgroundColor: "#F8F9FA",
          fontSize: "14px",
          color: "#495057",
        }}
      >
        {config.description}
        {reason && (
          <div className="text-muted small mt-1">
            {reason}
          </div>
        )}
      </div>
    </div>
  );
}

