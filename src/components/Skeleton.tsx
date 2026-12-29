"use client";

import React from "react";

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  rounded?: boolean;
  style?: React.CSSProperties;
}

export function Skeleton({ width, height, className = "", rounded = true, style: customStyle }: SkeletonProps) {
  const style: React.CSSProperties = {
    width: width || "100%",
    height: height || "1rem",
    backgroundColor: "#e9ecef",
    animation: "skeleton-loading 1.5s ease-in-out infinite",
    borderRadius: rounded ? "0.375rem" : "0",
    ...customStyle,
  };

  return (
    <div
      className={`skeleton ${className}`}
      style={style}
      aria-label="Carregando..."
      role="status"
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="card border-0 shadow-sm fade-in">
      <Skeleton height="200px" className="card-img-top" rounded={false} />
      <div className="card-body">
        <Skeleton width="60%" height="1.5rem" className="mb-2" />
        <Skeleton width="40%" height="1rem" className="mb-2" />
        <Skeleton width="80%" height="1rem" className="mb-3" />
        <div className="d-flex justify-content-between">
          <Skeleton width="30%" height="2rem" />
          <Skeleton width="20%" height="2rem" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="table-responsive fade-in">
      <table className="table align-middle">
        <thead>
          <tr>
            <th><Skeleton width="80%" /></th>
            <th><Skeleton width="60%" /></th>
            <th><Skeleton width="70%" /></th>
            <th><Skeleton width="50%" /></th>
            <th><Skeleton width="40%" /></th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, i) => (
            <tr key={i} className="slide-in" style={{ animationDelay: `${i * 0.1}s` }}>
              <td><Skeleton width="90%" /></td>
              <td><Skeleton width="80%" /></td>
              <td><Skeleton width="70%" /></td>
              <td><Skeleton width="60%" /></td>
              <td><Skeleton width="50%" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkeletonChart() {
  return (
    <div className="card border-0 shadow-sm fade-in">
      <div className="card-body">
        <Skeleton width="30%" height="1.5rem" className="mb-3" />
        <div style={{ height: "300px", position: "relative" }}>
          <Skeleton width="100%" height="100%" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonStats() {
  return (
    <div className="card border-0 shadow-sm mb-4 fade-in">
      <div className="card-body">
        <Skeleton width="40%" height="1.5rem" className="mb-3" />
        <div className="row text-center">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="col-md-3 col-6 mb-3">
              <div className="border rounded p-3 bg-light slide-in" style={{ animationDelay: `${i * 0.1}s` }}>
                <Skeleton width="60%" height="2rem" className="mb-2" />
                <Skeleton width="80%" height="1rem" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SkeletonSuggestions() {
  return (
    <div className="card border-0 shadow-sm mb-4 fade-in">
      <div className="card-body">
        <Skeleton width="30%" height="1.5rem" className="mb-3" />
        <div className="row">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="col-md-4 mb-3">
              <div className="card border-0 bg-light slide-in" style={{ animationDelay: `${i * 0.1}s` }}>
                <Skeleton height="120px" className="card-img-top" rounded={false} />
                <div className="card-body">
                  <Skeleton width="80%" height="1.25rem" className="mb-2" />
                  <Skeleton width="60%" height="1rem" className="mb-2" />
                  <Skeleton width="70%" height="1rem" className="mb-3" />
                  <div className="d-flex justify-content-between">
                    <Skeleton width="40%" height="1.5rem" />
                    <Skeleton width="30%" height="1.5rem" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// CSS para animação do skeleton
export function SkeletonStyles() {
  return (
    <style jsx global>{`
      @keyframes skeleton-loading {
        0% {
          background-position: -200% 0;
        }
        100% {
          background-position: 200% 0;
        }
      }
      
      .skeleton {
        background: linear-gradient(90deg, #e9ecef 25%, #f8f9fa 50%, #e9ecef 75%);
        background-size: 200% 100%;
        animation: skeleton-loading 1.5s ease-in-out infinite;
        will-change: background-position;
      }
      
      .skeleton[aria-label] {
        position: relative;
        overflow: hidden;
      }
      
      .skeleton[aria-label]::after {
        content: '';
        position: absolute;
        top: 0;
        left: -100%;
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
        animation: skeleton-shine 2s infinite;
      }
      
      @keyframes skeleton-shine {
        0% {
          left: -100%;
        }
        100% {
          left: 100%;
        }
      }
      
      .fade-in {
        animation: fadeIn 0.3s ease-in-out;
      }
      
      @keyframes fadeIn {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      
      .slide-in {
        animation: slideIn 0.4s ease-out;
      }
      
      @keyframes slideIn {
        from {
          opacity: 0;
          transform: translateX(-20px);
        }
        to {
          opacity: 1;
          transform: translateX(0);
        }
      }
      
      .pulse {
        animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
      }
      
      @keyframes pulse {
        0%, 100% {
          opacity: 1;
        }
        50% {
          opacity: .5;
        }
      }
    `}</style>
  );
}
