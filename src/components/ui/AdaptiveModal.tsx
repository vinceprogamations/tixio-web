"use client";

import { ReactNode, useEffect, useRef } from "react";
import { useDeviceType } from "@/utils/device-detection-client";
import styles from "./AdaptiveModal.module.css";

interface AdaptiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}

/**
 * Componente de modal adaptativo
 * Desktop: Modal centralizado
 * Mobile: Drawer que desliza de baixo
 */
export function AdaptiveModal({
  isOpen,
  onClose,
  title,
  children,
  size = "md",
}: AdaptiveModalProps) {
  const { isMobile } = useDeviceType();
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className={styles.backdrop}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal/Drawer */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`${styles.modal} ${isMobile ? styles.drawer : styles.modalCentered} ${styles[size]}`}
      >
        {/* Header */}
        <div className={styles.header}>
          <h2 id="modal-title" className={styles.title}>
            {title}
          </h2>
          <button
            onClick={onClose}
            className={styles.closeButton}
            aria-label="Fechar"
            style={{ minHeight: "44px", minWidth: "44px" }} // Touch target
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className={styles.content}>{children}</div>
      </div>
    </>
  );
}
