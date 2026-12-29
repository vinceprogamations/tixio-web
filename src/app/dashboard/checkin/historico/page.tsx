"use client";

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

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#f5f5f7" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Carregando...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100" style={{ background: "#f5f5f7", padding: "24px" }}>
      <div className="container-fluid" style={{ maxWidth: "1200px" }}>
        <div className="mb-4">
          <button
            className="btn btn-link text-decoration-none p-0 mb-2"
            onClick={() => router.push("/dashboard/checkin")}
            style={{ color: "#ff7a00" }}
          >
            <i className="fas fa-arrow-left me-2"></i>
            Voltar para Check-in
          </button>
          <h1 className="mb-2" style={{ 
            fontSize: "2.5rem", 
            fontWeight: "700", 
            color: "#ff7a00",
            letterSpacing: "-0.02em"
          }}>
            Histórico de Validações
          </h1>
          <p className="text-muted" style={{ fontSize: "1.1rem" }}>
            Visualize todas as validações realizadas
          </p>
        </div>

        {/* Filtro de Evento */}
        <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: "24px" }}>
          <div className="card-body p-4">
            <label className="form-label fw-semibold mb-2" style={{ fontSize: "0.95rem", color: "#1d1d1f" }}>
              Filtrar por Evento
            </label>
            <select
              className="form-select"
              value={selectedEventId || ""}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                router.push(`/dashboard/checkin/historico?eventId=${e.target.value}`);
              }}
              style={{
                borderRadius: "12px",
                border: "1px solid #d2d2d7",
                padding: "12px 16px",
                fontSize: "1rem"
              }}
            >
              {events.map(event => (
                <option key={event.id} value={event.id}>
                  {event.eventName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tabela de Histórico */}
        <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
          <div className="card-body p-4">
            <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
              <i className="fas fa-history me-2" style={{ color: "#ff7a00" }}></i>
              Validações Realizadas
            </h5>

            {history.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <i className="fas fa-ticket-alt fa-3x mb-3 opacity-25"></i>
                <p>Nenhuma validação encontrada</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead style={{ background: "#f8f9fa" }}>
                    <tr>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                        <i className="fas fa-user me-2" style={{ color: "#ff7a00" }}></i>
                        Comprador
                      </th>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                        <i className="fas fa-ticket-alt me-2" style={{ color: "#ff7a00" }}></i>
                        Código
                      </th>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "center" }}>
                        <i className="fas fa-hashtag me-2" style={{ color: "#ff7a00" }}></i>
                        Quantidade
                      </th>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                        <i className="fas fa-clock me-2" style={{ color: "#ff7a00" }}></i>
                        Data/Hora
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item, index) => (
                      <tr
                        key={item.id}
                        style={{ transition: "background-color 0.2s ease" }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#f8f9fa";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <td style={{ padding: "14px 12px" }}>
                          <div>
                            <strong style={{ color: "#212529" }}>{item.buyerName}</strong>
                            {item.buyerEmail && (
                              <div className="text-muted small" style={{ fontSize: "0.8rem" }}>
                                {item.buyerEmail}
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: "14px 12px" }}>
                          <code style={{ 
                            color: "#6b7280", 
                            fontSize: "0.85rem",
                            background: "#f5f5f7",
                            padding: "4px 8px",
                            borderRadius: "6px"
                          }}>
                            {item.ticketCode}
                          </code>
                        </td>
                        <td style={{ padding: "14px 12px", textAlign: "center" }}>
                          <span className="badge" style={{
                            background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                            color: "#fff",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            fontWeight: "600"
                          }}>
                            {item.quantity}x
                          </span>
                        </td>
                        <td style={{ padding: "14px 12px" }}>
                          {item.checkedInAt ? (
                            <div>
                              <div style={{ color: "#212529", fontSize: "0.9rem" }}>
                                {new Date(item.checkedInAt).toLocaleDateString("pt-BR")}
                              </div>
                              <div className="text-muted small" style={{ fontSize: "0.8rem" }}>
                                {new Date(item.checkedInAt).toLocaleTimeString("pt-BR", {
                                  hour: "2-digit",
                                  minute: "2-digit"
                                })}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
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
    </div>
  );
}

export default function ValidationHistoryPage() {
  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <ValidationHistoryContent />
    </Suspense>
  );
}

