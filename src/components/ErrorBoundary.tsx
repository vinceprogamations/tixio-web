"use client";

import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary capturou um erro:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ 
          background: "#f5f5f7",
          padding: "24px"
        }}>
          <div className="card border-0 shadow-sm text-center" style={{ 
            borderRadius: "24px",
            maxWidth: "500px",
            padding: "40px"
          }}>
            <div className="mb-4">
              <i className="fas fa-exclamation-triangle fa-4x" style={{ color: "#dc3545" }}></i>
            </div>
            <h4 className="mb-3 fw-bold" style={{ color: "#1d1d1f" }}>
              Ops! Algo deu errado
            </h4>
            <p className="text-muted mb-4">
              Ocorreu um erro inesperado. Por favor, recarregue a página ou tente novamente mais tarde.
            </p>
            {this.state.error && process.env.NODE_ENV === "development" && (
              <details className="mb-4 text-start">
                <summary className="text-muted small cursor-pointer">Detalhes do erro</summary>
                <pre className="mt-2 p-3 bg-light rounded small" style={{ fontSize: "0.75rem" }}>
                  {this.state.error.toString()}
                </pre>
              </details>
            )}
            <button
              className="btn"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              style={{
                borderRadius: "16px",
                padding: "12px 24px",
                fontWeight: "600",
                background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                color: "#fff",
                border: "none",
                boxShadow: "0 4px 12px rgba(255, 122, 0, 0.3)",
              }}
            >
              <i className="fas fa-redo me-2"></i>
              Recarregar Página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

