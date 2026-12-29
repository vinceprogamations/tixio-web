"use client";

import { useEffect, useRef } from "react";
import { getClientDeviceType } from "@/utils/device-detection-client";
import styles from "./MobileDrawer.module.css";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function MobileDrawer({ isOpen, onClose, title, children }: MobileDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const { isMobile } = getClientDeviceType();

  useEffect(() => {
    if (!isOpen) return;

    // Fechar ao clicar no backdrop
    const handleBackdropClick = (e: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Fechar com ESC
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleBackdropClick);
    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden"; // Prevenir scroll do body

    return () => {
      document.removeEventListener("mousedown", handleBackdropClick);
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  // No desktop, não renderizar (usar modal normal)
  if (!isMobile) {
    return null;
  }

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        ref={drawerRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? "drawer-title" : undefined}
      >
        <div className={styles.handle} />
        {title && (
          <div className={styles.header}>
            <h2 id="drawer-title" className={styles.title}>
              {title}
            </h2>
            <button
              className={styles.closeButton}
              onClick={onClose}
              aria-label="Fechar"
            >
              ×
            </button>
          </div>
        )}
        <div className={styles.content}>{children}</div>
      </div>
    </>
  );
}

