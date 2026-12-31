"use client";

import { useEffect, useRef } from "react";
import styles from "./ModalDialog.module.css";

interface ModalDialogProps {
  /** ID do título da janela. */
  labelledBy: string;
  /** ID do texto que explica a janela. */
  describedBy?: string;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
}

/** Janela nativa: o navegador prende o foco nela, fecha com Esc e devolve o foco a quem a abriu. */
export function ModalDialog({ labelledBy, describedBy, onClose, className = "", children }: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${className}`}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
