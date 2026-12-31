"use client";

import { useEffect } from "react";
import { EmptyState } from "@/components/EmptyState";
import { errorTracker } from "@/utils/errorTracking";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => errorTracker.captureError(error), [error]);

  return (
    <div className="tx-page" role="alert">
      <EmptyState page icon="circle-alert" title="Algo deu errado nesta página" text="Tente de novo. Se continuar, volte ao início.">
        <button type="button" className="btn btn-brand" onClick={reset}>Tentar de novo</button>
        {/* Recarrega o site inteiro, para sair do estado com erro */}
        <button type="button" className="btn btn-secondary" onClick={() => window.location.assign("/")}>Ir para o início</button>
      </EmptyState>
    </div>
  );
}
