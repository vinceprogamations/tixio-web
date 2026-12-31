"use client";

import { Icon } from "@/components/Icon";
import { ModalDialog } from "@/components/ModalDialog";
import styles from "@/components/ui/LogoutConfirmModal.module.css";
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
  // Guardado à parte: a página redesenha enquanto a janela está aberta, e isso não pode reiniciar o tempo nem vibrar de novo
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    navigator.vibrate?.(status === "success" ? 200 : [200, 100, 200, 100, 200]);
    const timer = setTimeout(() => close.current(), autoClose);
    return () => clearTimeout(timer);
  }, [status, message, details, autoClose]);

  const approved = status === "success";

  return (
    <ModalDialog labelledBy="checkin-result" describedBy="checkin-result-details" onClose={onClose} className={styles.dialog}>
      <div className="text-center p-4" style={{ background: approved ? "var(--success-soft)" : "var(--danger-soft)" }}>
        <Icon
          name={approved ? "circle-check" : "circle-x"}
          size={72}
          style={{ color: approved ? "var(--success)" : "var(--danger)" }}
        />
        <h2 id="checkin-result" className="mt-3 mb-2" style={{ fontSize: 26, fontWeight: 700 }}>{message}</h2>
        {details && <p id="checkin-result-details" className="mb-4" style={{ whiteSpace: "pre-line" }}>{details}</p>}
        <button type="button" className="btn btn-secondary btn-lg w-100" onClick={onClose}>
          Próximo ingresso
        </button>
      </div>
    </ModalDialog>
  );
}
