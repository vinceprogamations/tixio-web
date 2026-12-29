"use client";

import React from "react";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  color?: string;
  text?: string;
  fullScreen?: boolean;
}

export function LoadingSpinner({ 
  size = "md", 
  color = "#ff7a00",
  text,
  fullScreen = false 
}: LoadingSpinnerProps) {
  const sizeMap = {
    sm: "1rem",
    md: "2rem",
    lg: "3rem",
  };

  const spinner = (
    <div className={`d-flex flex-column align-items-center justify-content-center ${fullScreen ? "min-vh-100" : ""}`} style={{
      padding: fullScreen ? "24px" : "0",
      background: fullScreen ? "#f5f5f7" : "transparent"
    }}>
      <div 
        className="spinner-border" 
        role="status"
        style={{
          width: sizeMap[size],
          height: sizeMap[size],
          borderWidth: size === "lg" ? "0.3rem" : "0.2rem",
          borderColor: `${color} transparent ${color} ${color}`,
        }}
      >
        <span className="visually-hidden">Carregando...</span>
      </div>
      {text && (
        <p className="mt-3 text-muted" style={{ fontSize: "0.95rem" }}>
          {text}
        </p>
      )}
    </div>
  );

  return spinner;
}

export function LoadingCard() {
  return (
    <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
      <div className="card-body p-4">
        <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "200px" }}>
          <LoadingSpinner size="md" text="Carregando dados..." />
        </div>
      </div>
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
      <div className="card-body p-4">
        <div className="mb-3">
          <div className="skeleton" style={{ height: "1.5rem", width: "40%", borderRadius: "8px" }}></div>
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="mb-3">
            <div className="skeleton" style={{ height: "1rem", width: "100%", borderRadius: "8px", marginBottom: "0.5rem" }}></div>
            <div className="skeleton" style={{ height: "1rem", width: "80%", borderRadius: "8px" }}></div>
          </div>
        ))}
      </div>
    </div>
  );
}

