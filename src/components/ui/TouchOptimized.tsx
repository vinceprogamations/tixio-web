"use client";

import { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes } from "react";
import styles from "./TouchOptimized.module.css";

/**
 * Botão otimizado para touch (mínimo 44px)
 */
interface TouchButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
}

export function TouchButton({
  children,
  variant = "primary",
  size = "md",
  fullWidth = false,
  className = "",
  ...props
}: TouchButtonProps) {
  return (
    <button
      className={`${styles.touchButton} ${styles[variant]} ${styles[size]} ${
        fullWidth ? styles.fullWidth : ""
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Input otimizado para mobile (teclado correto, tamanho adequado)
 */
interface TouchInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function TouchInput({
  label,
  error,
  type = "text",
  className = "",
  ...props
}: TouchInputProps) {
  // Mapear tipos para input types corretos
  const inputType = type === "number" ? "tel" : type; // tel mostra teclado numérico no mobile

  return (
    <div className={styles.inputWrapper}>
      {label && (
        <label className={styles.label} htmlFor={props.id}>
          {label}
        </label>
      )}
      <input
        type={inputType}
        className={`${styles.touchInput} ${error ? styles.error : ""} ${className}`}
        {...props}
      />
      {error && <span className={styles.errorText}>{error}</span>}
    </div>
  );
}

/**
 * Link otimizado para touch (área clicável aumentada)
 */
interface TouchLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  external?: boolean;
}

export function TouchLink({
  href,
  children,
  className = "",
  external = false,
}: TouchLinkProps) {
  return (
    <a
      href={href}
      className={`${styles.touchLink} ${className}`}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      {children}
    </a>
  );
}

