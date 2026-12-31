"use client";

import { useEffect } from "react";

/** Menus e perguntas que abrem e fecham. Vem do próprio site, na mesma versão do CSS. */
export function BootstrapScript() {
  useEffect(() => {
    import("bootstrap/dist/js/bootstrap.bundle.min.js").catch((error) => console.error("Erro ao carregar o Bootstrap:", error));
  }, []);
  return null;
}
