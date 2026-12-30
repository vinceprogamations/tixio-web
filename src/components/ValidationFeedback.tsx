"use client";

import { Icon } from "@/components/Icon";
import { useEffect, useRef } from "react";

interface ValidationFeedbackProps {
  status: "success" | "error";
  message: string;
  details?: string;
  onClose: () => void;
  autoClose?: number; // Tempo em ms para fechar automaticamente (padrão: 3000ms)
}

export function ValidationFeedback({ 
  status, 
  message, 
  details, 
  onClose, 
  autoClose = 3000 
}: ValidationFeedbackProps) {
  useEffect(() => {
    // Vibração do dispositivo
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      if (status === 'success') {
        // Vibração curta para sucesso
        navigator.vibrate(200);
      } else {
        // Vibração longa (3x) para erro
        navigator.vibrate([200, 100, 200, 100, 200]);
      }
    }

    // Auto-fechar após delay
    const timer = setTimeout(() => {
      onClose();
    }, autoClose);

    return () => clearTimeout(timer);
  }, [status, onClose, autoClose]);

  // Fecha com Esc e devolve o foco ao campo de código
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  const approved = status === "success";

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
      style={{ background: "rgba(33, 37, 41, 0.6)", zIndex: 9999 }}
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="checkin-result"
        aria-describedby="checkin-result-details"
        className="text-center p-4"
        style={{
          width: 400,
          maxWidth: "100%",
          borderRadius: 16,
          background: approved ? "var(--success-soft)" : "var(--danger-soft)",
          boxShadow: "var(--shadow-raised)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <Icon
          name={approved ? "circle-check" : "circle-x"}
          size={72}
          style={{ color: approved ? "var(--success)" : "var(--danger)" }}
        />
        <h2 id="checkin-result" className="mt-3 mb-2" style={{ fontSize: 26, fontWeight: 700 }}>{message}</h2>
        {details && <p id="checkin-result-details" className="mb-4" style={{ whiteSpace: "pre-line" }}>{details}</p>}
        <button ref={closeRef} type="button" className="btn btn-secondary btn-lg w-100" onClick={onClose}>
          Próximo ingresso
        </button>
      </div>
    </div>
  );
}
