"use client";

import { Icon } from "@/components/Icon";
import { useState } from "react";

const TEST_CARD = "4242 4242 4242 4242";

/** Explica, na demonstração, qual cartão usar no lugar de um cartão real. */
export function TestCardNotice() {
  const [copied, setCopied] = useState(false);

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(TEST_CARD.replace(/ /g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sem acesso à área de transferência, o número continua visível para digitar
    }
  };

  return (
    <aside
      className="mb-3 p-3 rounded-3"
      style={{ background: "#fff4e8", border: "1px solid #ff9a3d", color: "#2b1a0c" }}
      aria-label="Como pagar na demonstração"
    >
      <p className="fw-bold mb-1">
        <Icon name="flask-conical" className="me-2" />
        Pagamento de teste: nada é cobrado
      </p>
      <p className="small mb-2">Não use um cartão real. Pague com o cartão de teste do Stripe:</p>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <strong style={{ fontSize: "1.125rem", fontVariantNumeric: "tabular-nums" }}>{TEST_CARD}</strong>
        <button type="button" className="btn btn-sm btn-outline-dark" onClick={copyCard} aria-live="polite">
          {copied ? "Copiado!" : "Copiar"}
        </button>
      </div>
      <p className="small mb-0">Validade: qualquer data futura, como 12/34. CVC: 3 números quaisquer, como 123.</p>
    </aside>
  );
}
