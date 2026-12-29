"use client";

import { useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Modal de confirmação de logout seguindo princípios de Don Norman
 * - Feedback claro: Pergunta direta
 * - Constraints: Botões com cores distintas (cancelar vs confirmar)
 * - Mapping natural: Botão de cancelar à esquerda, confirmar à direita
 */
export function LogoutConfirmModal({ isOpen, onClose }: LogoutConfirmModalProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  // Resetar estado quando modal fechar
  useEffect(() => {
    if (!isOpen) {
      setLoggingOut(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLogout = async () => {
    if (loggingOut) return; // Prevenir múltiplos cliques
    
    setLoggingOut(true);
    try {
      // Fazer logout primeiro
      await auth.signOut();
      
      // Fechar modal após logout
      onClose();
      
      // Redirecionar após pequeno delay para garantir que o modal feche
      setTimeout(() => {
        router.push("/");
      }, 100);
    } catch (error) {
      console.error("Erro ao fazer logout:", error);
      setLoggingOut(false);
      // Não fechar modal se houver erro
    }
  };

  return (
    <div
      className="modal fade show"
      style={{
        display: "block",
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        zIndex: 1050,
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="logoutModalLabel"
    >
      <div
        className="modal-dialog modal-dialog-centered"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "400px" }}
      >
        <div className="modal-content" style={{ borderRadius: "16px", border: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>
          <div className="modal-header border-0 pb-0" style={{ padding: "24px 24px 16px" }}>
            <h5 className="modal-title fw-bold" id="logoutModalLabel" style={{ fontSize: "1.25rem", color: "#1d1d1f" }}>
              Sair da Conta
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Fechar"
              disabled={loggingOut}
            />
          </div>
          <div className="modal-body pt-0" style={{ padding: "0 24px 24px" }}>
            <p className="mb-0" style={{ color: "#6b7280", fontSize: "1rem", lineHeight: "1.5" }}>
              Você realmente deseja sair da sua conta?
            </p>
          </div>
          <div className="modal-footer border-0 pt-0" style={{ padding: "0 24px 24px", gap: "12px" }}>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={onClose}
              disabled={loggingOut}
              style={{
                minHeight: "44px",
                borderRadius: "12px",
                fontWeight: "600",
                flex: 1,
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleLogout}
              disabled={loggingOut}
              style={{
                minHeight: "44px",
                borderRadius: "12px",
                fontWeight: "600",
                flex: 1,
                background: loggingOut ? "#dc3545" : "#dc3545",
              }}
            >
              {loggingOut ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                  Saindo...
                </>
              ) : (
                "Sair"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

