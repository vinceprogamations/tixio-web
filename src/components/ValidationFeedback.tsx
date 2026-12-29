"use client";

import { useEffect } from "react";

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

  const bgColor = status === 'success' 
    ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
    : 'linear-gradient(135deg, #dc3545 0%, #c82333 100%)';

  const icon = status === 'success' ? 'check-circle' : 'times-circle';

  return (
    <div 
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        zIndex: 9999,
        animation: 'fadeIn 0.3s ease-in'
      }}
      onClick={onClose}
    >
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from { transform: scale(0.8); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}</style>
      <div
        className="text-center p-5"
        style={{
          background: bgColor,
          borderRadius: '32px',
          color: '#fff',
          maxWidth: '90%',
          width: '400px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
          animation: 'scaleIn 0.3s ease-out',
          cursor: 'pointer'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <i 
          className={`fas fa-${icon} fa-4x mb-4`}
          style={{
            filter: 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3))'
          }}
        ></i>
        <h2 className="mb-3 fw-bold" style={{ fontSize: '1.8rem' }}>
          {status === 'success' ? 'CHECK-IN APROVADO' : message.toUpperCase()}
        </h2>
        {status === 'success' && (
          <div className="mb-3">
            <p className="mb-1" style={{ fontSize: '1.1rem', opacity: 0.95 }}>
              {message}
            </p>
            {details && (
              <p className="small" style={{ opacity: 0.85 }}>
                {details}
              </p>
            )}
          </div>
        )}
        {status === 'error' && details && (
          <p className="mb-0 small" style={{ opacity: 0.9 }}>
            {details}
          </p>
        )}
        <div className="mt-4">
          <small style={{ opacity: 0.8 }}>
            Toque para fechar
          </small>
        </div>
      </div>
    </div>
  );
}

