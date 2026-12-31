"use client";

import { useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

/** Destino do link dos e-mails promocionais. Só muda algo depois do clique. */
export default function UnsubscribePage() {
  const [state, setState] = useState<"idle" | "sending" | "done" | "failed">("idle");

  const unsubscribe = async () => {
    setState("sending");
    const response = await fetch(`/api/email/unsubscribe/${window.location.search}`, { method: "POST" }).catch(() => null);
    setState(response?.ok ? "done" : "failed");
  };

  if (state === "done") {
    return (
      <div className="tx-page">
        <EmptyState page icon="circle-check" title="Pronto, você não recebe mais ofertas" text="Comprovantes e lembretes dos seus ingressos continuam chegando.">
          <Link href="/configuracoes" className="btn btn-secondary">Ver minhas configurações</Link>
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="tx-page">
      <EmptyState page
        icon={state === "failed" ? "circle-alert" : "mail"}
        title={state === "failed" ? "Este link não funcionou" : "Parar de receber ofertas?"}
        text={state === "failed" ? "Você também pode desligar os e-mails promocionais nas configurações da conta." : "Você continua recebendo comprovantes e lembretes dos seus ingressos."}
      >
        {state === "failed"
          ? <Link href="/configuracoes" className="btn btn-brand">Abrir configurações</Link>
          : <button type="button" className="btn btn-brand" onClick={unsubscribe} disabled={state === "sending"}>{state === "sending" ? "Salvando..." : "Parar de receber"}</button>}
      </EmptyState>
    </div>
  );
}
