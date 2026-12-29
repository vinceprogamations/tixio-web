"use client";

import React from "react";
import { Skeleton } from "./Skeleton";

interface LoadingPageProps {
  message?: string;
}

export function LoadingPage({ message = "Carregando..." }: LoadingPageProps) {
  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef" }}>
      <div className="text-center">
        <div className="spinner-border text-primary mb-3" role="status" style={{ width: "3rem", height: "3rem" }}>
          <span className="visually-hidden">{message}</span>
        </div>
        <p className="text-muted">{message}</p>
      </div>
    </div>
  );
}

interface LoadingCardProps {
  title?: boolean;
  lines?: number;
}

export function LoadingCard({ title = true, lines = 3 }: LoadingCardProps) {
  return (
    <div className="card border-0 shadow-sm fade-in">
      <div className="card-body p-4">
        {title && <Skeleton width="40%" height="1.5rem" className="mb-3" />}
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton key={i} width={i === lines - 1 ? "60%" : "100%"} height="1rem" className="mb-2" />
        ))}
      </div>
    </div>
  );
}

interface LoadingButtonProps {
  width?: string | number;
}

export function LoadingButton({ width = "120px" }: LoadingButtonProps) {
  return (
    <Skeleton width={width} height="2.5rem" className="rounded" style={{ borderRadius: "0.375rem" }} />
  );
}

interface LoadingListProps {
  items?: number;
  showImage?: boolean;
}

export function LoadingList({ items = 5, showImage = false }: LoadingListProps) {
  return (
    <div className="list-group">
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="list-group-item border-0 shadow-sm mb-2 rounded fade-in" style={{ animationDelay: `${i * 0.1}s` }}>
          <div className="d-flex align-items-center">
            {showImage && (
              <Skeleton width="60px" height="60px" className="rounded-circle me-3" />
            )}
            <div className="flex-grow-1">
              <Skeleton width="60%" height="1.25rem" className="mb-2" />
              <Skeleton width="40%" height="1rem" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

