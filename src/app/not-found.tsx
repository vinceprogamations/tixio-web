import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <div className="tx-page">
      <EmptyState page icon="search" title="Não encontramos esta página" text="O endereço pode ter mudado ou estar incompleto.">
        <Link href="/evento" className="btn btn-brand">Ver todos os eventos</Link>
        <Link href="/" className="btn btn-secondary">Ir para o início</Link>
      </EmptyState>
    </div>
  );
}
