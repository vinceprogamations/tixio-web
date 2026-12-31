"use client";

import { Icon } from "@/components/Icon";
import { errorTracker } from "@/utils/errorTracking";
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
    errorTracker.captureError(error);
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
            borderRadius: "16px",
            maxWidth: "500px",
            padding: "40px"
          }}>
            <div className="mb-4">
              <Icon name="triangle-alert" size={48} style={{ color: "var(--danger)" }} />
            </div>
            <h1 className="h4 mb-3 fw-bold" style={{ color: "var(--text-primary)" }}>
              Ops! Algo deu errado
            </h1>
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
              className="btn btn-brand"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}>
              <Icon name="redo-2" className="me-2" />
              Recarregar Página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

