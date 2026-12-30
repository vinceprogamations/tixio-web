"use client";

import { Icon } from "@/components/Icon";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import styles from "./DemoNotice.module.css";

const STORAGE_KEY = "tixio-demo-notice-dismissed";
const listeners = new Set<() => void>();
// Vale mesmo se o navegador bloquear o sessionStorage
let dismissed = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isDismissed() {
  if (dismissed) return true;
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function dismiss() {
  dismissed = true;
  try {
    sessionStorage.setItem(STORAGE_KEY, "true");
  } catch {
    // Sem sessionStorage, o aviso volta ao recarregar a página
  }
  listeners.forEach((listener) => listener());
}

/** Aviso de ambiente de demonstração. O servidor não o renderiza, para não divergir da hidratação. */
export function DemoNotice() {
  const hidden = useSyncExternalStore(subscribe, isDismissed, () => true);
  const pathname = usePathname();
  // O checkout já tem o próprio aviso, com o cartão de teste
  if (hidden || /\/checkout\/?$/.test(pathname)) return null;

  // Flutua só nas vitrines. Nas outras telas entra no fim da página, para não cobrir botões
  const inFlow = !/^\/(evento\/?)?$/.test(pathname);

  return (
    <aside className={`${styles.notice} ${inFlow ? styles.inFlow : ""}`} aria-label="Aviso de demonstração">
      <p className={styles.text}>
        <strong>Ambiente de demonstração.</strong> Eventos, pessoas e vendas são fictícios.
        Pagamentos em modo de teste, sem cobrança real.
      </p>
      <button
        type="button"
        className={styles.close}
        onClick={dismiss}
        aria-label="Fechar aviso de demonstração"
      >
        <Icon name="x" />
      </button>
    </aside>
  );
}
