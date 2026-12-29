"use client";

import { InputHTMLAttributes, useId, useState } from "react";
import styles from "./login.module.css";

interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "id"> {
  label: string;
  icon: string;
  hint?: string;
}

/** Campo em relevo com ícone. Senhas ganham o botão de mostrar/ocultar. */
export function AuthField({ label, icon, hint, type = "text", ...input }: AuthFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const toggleLabel = visible ? "Ocultar senha" : "Mostrar senha";

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>{label}</label>
      <div className={styles.control}>
        <i className={`fas ${icon} ${styles.fieldIcon}`} aria-hidden="true"></i>
        <input
          {...input}
          id={id}
          type={isPassword && visible ? "text" : type}
          className={styles.input}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className={styles.reveal}
            onClick={() => setVisible((current) => !current)}
            aria-label={toggleLabel}
            title={toggleLabel}
          >
            <i className={`fas ${visible ? "fa-eye-slash" : "fa-eye"}`} aria-hidden="true"></i>
          </button>
        )}
      </div>
      {hint && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
    </div>
  );
}
