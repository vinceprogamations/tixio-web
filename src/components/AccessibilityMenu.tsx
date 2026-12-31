"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { applyAccessibility, DEFAULT_ACCESSIBILITY, readAccessibility, type AccessibilityOptions } from "@/utils/accessibilityOptions";
import styles from "./AccessibilityMenu.module.css";

const SWITCHES: Array<{ key: Exclude<keyof AccessibilityOptions, "fontSize">; icon: IconName; label: string }> = [
  { key: "highContrast", icon: "contrast", label: "Alto contraste" },
  { key: "underlineLinks", icon: "link", label: "Sublinhar links" },
  { key: "spacing", icon: "a-large-small", label: "Mais espaço entre letras" },
  { key: "reduceMotion", icon: "pause", label: "Parar animações" },
];

export function AccessibilityMenu() {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(DEFAULT_ACCESSIBILITY);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOptions(readAccessibility()), []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const change = (patch: Partial<AccessibilityOptions>) => {
    const next = { ...options, ...patch };
    setOptions(next);
    applyAccessibility(next);
  };

  return (
    <div ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(!open)}
        className="btn btn-secondary tx-a11y gap-2"
        aria-label="Acessibilidade"
        aria-expanded={open}
        aria-controls="painel-acessibilidade"
      >
        <Icon name="accessibility" size={22} />
        <span>Acessibilidade</span>
      </button>

      <div id="painel-acessibilidade" className={styles.panel} role="region" aria-label="Opções de acessibilidade" hidden={!open}>
        <div className={styles.header}>
          <h2><Icon name="accessibility" size={20} />Acessibilidade</h2>
          <button type="button" onClick={() => { setOpen(false); buttonRef.current?.focus(); }} aria-label="Fechar"><Icon name="x" size={18} /></button>
        </div>

        <div className={styles.size} role="group" aria-label="Tamanho do texto">
          <button type="button" onClick={() => change({ fontSize: options.fontSize - 10 })} disabled={options.fontSize <= 80} aria-label="Diminuir o texto"><Icon name="minus" size={18} /></button>
          <span aria-live="polite">Texto em {options.fontSize}%</span>
          <button type="button" onClick={() => change({ fontSize: options.fontSize + 10 })} disabled={options.fontSize >= 150} aria-label="Aumentar o texto"><Icon name="plus" size={18} /></button>
        </div>

        {SWITCHES.map(({ key, icon, label }) => (
          <label key={key} className={styles.option}>
            <Icon name={icon} size={20} />
            <span>{label}</span>
            <input type="checkbox" role="switch" checked={options[key]} onChange={(event) => change({ [key]: event.target.checked })} />
          </label>
        ))}

        <button type="button" className={styles.reset} onClick={() => change(DEFAULT_ACCESSIBILITY)}>
          <Icon name="undo-2" size={18} />Voltar ao padrão
        </button>
      </div>
    </div>
  );
}
