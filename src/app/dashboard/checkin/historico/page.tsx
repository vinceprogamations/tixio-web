"use client";

import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonRows } from "@/components/Skeleton";
export const dynamic = 'force-dynamic';

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { db } from "@/lib/firebase";
import { useOrganizer } from "@/hooks/useAccount";
import { LoadError } from "@/components/LoadError";
import { authHeader } from "@/lib/auth-header";
import { collection, query, where, getDocsFromServer } from "firebase/firestore";

interface ValidationHistoryItem {
  id: string;
  ticketCode: string;
  buyerName: string;
  buyerEmail: string | null;
  quantity: number;
  checkedInAt: string | null;
  checkedInBy: string | null;
  eventId: string;
}

function ValidationHistoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, user } = useOrganizer();
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<ValidationHistoryItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(searchParams.get("eventId"));
  const [events, setEvents] = useState<Array<{ id: string; eventName: string }>>([]);

  useEffect(() => {
    if (!user) return;
    getDocsFromServer(query(collection(db, "events"), where("organizerUid", "==", user.uid)))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, eventName: d.data().eventName || "Sem nome" }));
        setEvents(list);
        setSelectedEventId((current) => current ?? list[0]?.id ?? null);
        if (list.length === 0) setLoading(false);
      })
      .catch((error) => {
        console.error("Erro ao carregar eventos:", error);
        setFailed(true);
      });
  }, [user]);

  useEffect(() => {
    if (!user || !selectedEventId) return;

    let current = true;
    const fetchHistory = async () => {
      try {
        const params = new URLSearchParams({ eventId: selectedEventId, limit: "100" });
        const response = await fetch(`/api/validation-history?${params}`, { headers: await authHeader() });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!current) return;
        setHistory(data.history);
        setFailed(false);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao buscar histórico:", error);
        if (current) setFailed(true);
      }
    };

    setLoading(true);
    fetchHistory();
    const interval = setInterval(fetchHistory, 30000); // Atualizar a cada 30s

    return () => {
      current = false;
      clearInterval(interval);
    };
  }, [user, selectedEventId]);

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <BackLink href="/dashboard/checkin">Voltar para o check-in</BackLink>
        <h1 className="tx-page-title mb-4">Histórico de entradas</h1>

        <div className="card p-4">
          <label className="form-label fw-semibold" htmlFor="evento">Evento</label>
          <select
            id="evento"
            className="form-select mb-4"
            style={{ maxWidth: 480 }}
            value={selectedEventId || ""}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              router.replace(`/dashboard/checkin/historico?eventId=${e.target.value}`);
            }}
            disabled={events.length === 0}
          >
            {events.map((event) => <option key={event.id} value={event.id}>{event.eventName}</option>)}
          </select>

          {(failed && loading) || status === "failed" ? (
            <LoadError title="Não conseguimos carregar o histórico" />
          ) : loading ? (
            <SkeletonRows rows={5} />
          ) : history.length === 0 ? (
            <EmptyState icon="scan-line" title="Nenhuma entrada ainda" text="Cada ingresso lido no check-in aparece aqui." />
          ) : (
            <div className="table-responsive" role="region" aria-label="Entradas do evento" tabIndex={0}>
              <table className="table align-middle mb-0">
                <thead>
                  <tr><th>Comprador</th><th>Código</th><th className="text-end">Qtd.</th><th>Data e hora</th></tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="fw-semibold">{item.buyerName}</span>
                        {item.buyerEmail && <small className="text-muted d-block">{item.buyerEmail}</small>}
                      </td>
                      <td><code style={{ color: "var(--text-primary)", whiteSpace: "nowrap" }}>{item.ticketCode}</code></td>
                      <td className="text-end tx-num">{item.quantity}</td>
                      <td className="tx-num">
                        {item.checkedInAt ? new Date(item.checkedInAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ValidationHistoryPage() {
  return (
    <Suspense>
      <ValidationHistoryContent />
    </Suspense>
  );
}
