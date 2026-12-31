"use client";

import { useEffect } from "react";

export function PWARegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // O navegador já confere se há versão nova a cada navegação
    const register = () =>
      navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Modo offline indisponível neste navegador:', error));

    if ('serviceWorker' in navigator) {
      // A página costuma terminar de carregar antes deste código rodar
      if (document.readyState === 'complete') register();
      else window.addEventListener('load', register, { once: true });
    }
  }, []);

  return null;
}

