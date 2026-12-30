"use client";

import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonRows } from "@/components/Skeleton";
export const dynamic = 'force-dynamic';

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";

interface ValidationHistoryItem {
  id: string;
  ticketCode: string;
  buyerName: string;
  buyerEmail: string | null;
  quantity: number;
  checkedInAt: string | null;
  checkedInBy: string | null;
  eventId: string;
  eventName?: string;
}

function ValidationHistoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<ValidationHistoryItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(searchParams.get("eventId"));
  const [events, setEvents] = useState<Array<{ id: string; eventName: string }>>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        
        // Carregar eventos
        const eventsQuery = query(
          collection(db, "events"),
          where("organizerUid", "==", currentUser.uid)
        );
        const eventsSnap = await getDocs(eventsQuery);
        const eventsList = eventsSnap.docs.map(d => ({
          id: d.id,
          eventName: d.data().eventName || "Sem nome",
        }));
        setEvents(eventsList);
        
        if (eventsList.length > 0 && !selectedEventId) {
          setSelectedEventId(eventsList[0].id);
        }
        
        setLoading(false);
      } else {
        router.push("/login");
      }
    });

    return () => unsub();
  }, [router, selectedEventId]);

  useEffect(() => {
    if (!user || !selectedEventId) return;

    const fetchHistory = async () => {
      try {
        const params = new URLSearchParams({
          eventId: selectedEventId,
          limit: '100',
        });

        const response = await fetch(`/api/validation-history?${params}`, { headers: await authHeader() });
        const data = await response.json();

        if (data.success) {
          // Buscar nomes dos eventos
          const historyWithEvents = await Promise.all(
            data.history.map(async (item: ValidationHistoryItem) => {
              try {
                const eventDoc = await getDoc(doc(db, "events", item.eventId));
                return {
                  ...item,
                  eventName: eventDoc.data()?.eventName || "Evento não encontrado",
                };
              } catch {
                return { ...item, eventName: "Evento não encontrado" };
              }
            })
          );
          setHistory(historyWithEvents);
        }
      } catch (err) {
        console.error('Erro ao buscar histórico:', err);
      }
    };

    fetchHistory();
    const interval = setInterval(fetchHistory, 30000); // Atualizar a cada 30s

    return () => clearInterval(interval);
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
              router.push(`/dashboard/checkin/historico?eventId=${e.target.value}`);
            }}
            disabled={loading}
          >
            {events.map((event) => <option key={event.id} value={event.id}>{event.eventName}</option>)}
          </select>

          {loading ? (
            <SkeletonRows rows={5} />
          ) : history.length === 0 ? (
            <EmptyState icon="scan-line" title="Nenhuma entrada ainda" text="Cada ingresso lido no check-in aparece aqui." />
          ) : (
            <div className="table-responsive">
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
