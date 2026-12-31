"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ModalDialog } from "@/components/ModalDialog";
import { auth } from "@/lib/firebase";
import styles from "./LogoutConfirmModal.module.css";

export function LogoutConfirmModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!isOpen) return null;

  const handleLogout = async () => {
    setLoggingOut(true);
    setFailed(false);
    try {
      await auth.signOut();
      onClose();
      router.replace("/login/"); // sem "redirect": a próxima conta não herda a página desta
    } catch (error) {
      console.error("Erro ao fazer logout:", error);
      setFailed(true);
    }
    setLoggingOut(false);
  };

  return (
    <ModalDialog labelledBy="sair-titulo" onClose={onClose} className={styles.dialog}>
      <div className="p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 id="sair-titulo" className="h5 fw-bold mb-0">Sair da Conta</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Fechar" disabled={loggingOut} />
        </div>
        <p className="mb-4" style={{ color: "var(--text-secondary)" }}>Você realmente deseja sair da sua conta?</p>
        {failed && <p className="alert alert-danger py-2" role="alert">Não foi possível sair. Tente de novo.</p>}
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-outline-secondary flex-fill" onClick={onClose} disabled={loggingOut}>Cancelar</button>
          <button type="button" className="btn btn-danger flex-fill" onClick={handleLogout} disabled={loggingOut}>
            {loggingOut ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Saindo...</> : "Sair"}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
