"use client";

import { Icon } from "@/components/Icon";
import { SkeletonRows, SkeletonStats } from "@/components/Skeleton";
import { MetricGrid, type Metric } from "@/components/MetricGrid";
import { useToast } from "@/components/Toast";
import { useState, useEffect } from "react";
import { LoadError } from "@/components/LoadError";
import { db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { collection, query, where, getDocsFromServer } from "firebase/firestore";
import { AutomationsManager } from "./AutomationsManager";

interface Event {
  id: string;
  eventName?: string;
  location: string;
  date: string;
  price: number;
  tickets: number;
  capacity?: number;
}

interface ReportsDashboardProps {
  events: Event[];
  organizerUid: string;
}

export function ReportsDashboard({ events, organizerUid }: ReportsDashboardProps) {
  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  
  const [sales, setSales] = useState({ revenue: 0, tickets: 0, checkIns: 0 });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selectedEvent = events.find((e) => e.id === selectedEventId);

  useEffect(() => {
    if (!organizerUid) return;
    let current = true;
    setLoading(true);
    setFailed(false);
    const mine = where("organizerUid", "==", organizerUid);
    getDocsFromServer(selectedEventId === "all"
      ? query(collection(db, "tickets"), mine)
      : query(collection(db, "tickets"), mine, where("eventId", "==", selectedEventId)))
      .then((snap) => {
        if (!current) return;
        const next = { revenue: 0, tickets: 0, checkIns: 0 };
        for (const doc of snap.docs) {
          const data = doc.data();
          const quantity = Number(data.quantity ?? 1);
          next.revenue += Number(data.price || 0); // price já é o total pago
          next.tickets += quantity;
          if (data.checkedIn || data.status === "validado") next.checkIns += quantity;
        }
        setSales(next);
        setLoading(false);
      })
      .catch((error) => {
        console.error("Erro ao carregar o relatório:", error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [selectedEventId, organizerUid, attempt]);

  // tickets do evento é o que resta à venda; sem capacidade cadastrada, soma o que já saiu
  const capacity = selectedEvent ? selectedEvent.capacity || Number(selectedEvent.tickets || 0) + sales.tickets : 0;
  const all = selectedEventId === "all";
  const metrics: Metric[] = [
    { icon: "banknote", label: "Receita", value: sales.revenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) },
    {
      icon: "ticket",
      label: "Ingressos vendidos",
      value: String(sales.tickets),
      hint: all ? undefined : `Capacidade de ${capacity}`,
    },
    ...(all
      ? [
          { icon: "calendar-days", label: "Eventos criados", value: String(events.length) },
          { icon: "users", label: "Público médio", value: String(events.length ? Math.round(sales.tickets / events.length) : 0), hint: "Por evento" },
        ] satisfies Metric[]
      : [
          { icon: "scan-line", label: "Check-ins", value: `${sales.checkIns} de ${sales.tickets}` },
          { icon: "trending-up", label: "Ocupação", value: `${capacity ? Math.round((sales.tickets / capacity) * 100) : 0}%` },
        ] satisfies Metric[]),
  ];

  return (
    <div>
      <div className="mb-4" style={{ maxWidth: 480 }}>
        <label className="form-label fw-semibold" htmlFor="relatorio-evento">Relatório de</label>
        <select id="relatorio-evento" className="form-select" value={selectedEventId} onChange={(e) => setSelectedEventId(e.target.value)}>
          <option value="all">Todos os eventos</option>
          {events.map((event) => <option key={event.id} value={event.id}>{event.eventName || "Evento sem nome"}</option>)}
        </select>
      </div>

      {failed ? <LoadError title="Não conseguimos carregar o relatório" onRetry={() => setAttempt((n) => n + 1)} /> : loading ? <SkeletonStats /> : <div className="mb-4"><MetricGrid metrics={metrics} /></div>}

      {/* Card: Automações (só para evento específico) */}
      {selectedEventId !== "all" && (
        <AutomationsManager
          key={`automacoes-${selectedEventId}`}
          eventId={selectedEventId}
          organizerUid={organizerUid}
        />
      )}

      {/* Card 2: Lista de Participantes (só para evento específico) */}
      {selectedEventId !== "all" && (
        <ParticipantsListCard
          key={selectedEventId}
          eventId={selectedEventId}
          event={events.find((item) => item.id === selectedEventId)}
          organizerUid={organizerUid}
        />
      )}
    </div>
  );
}

// Card completo de Lista de Participantes
function ParticipantsListCard({ 
  eventId, 
  event,
  organizerUid
}: { 
  eventId: string; 
  event?: Event;
  organizerUid: string;
}) {
  const [totalParticipants, setTotalParticipants] = useState(0);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);

  return (
    <div className="card shadow-sm border-0">
      <div className="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
        <h2 className="tx-section-title"><Icon name="users" size={20} />Participantes</h2>
        <ExportButton 
          eventId={eventId}
          event={event}
          organizerUid={organizerUid}
          totalParticipants={totalParticipants}
          visibleIds={visibleIds}
        />
      </div>
      <div className="card-body p-4">
        <ParticipantsList
          eventId={eventId}
          organizerUid={organizerUid}
          onTotalChange={setTotalParticipants}
          onVisibleChange={setVisibleIds}
        />
      </div>
    </div>
  );
}

// Componente de Botão de Exportação
function ExportButton({ 
  eventId, 
  event,
  organizerUid, 
  totalParticipants,
  visibleIds
}: { 
  eventId: string; 
  event?: Event;
  organizerUid: string; 
  totalParticipants: number;
  visibleIds: string[];
}) {
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const handleExport = async (format: 'csv' | 'pdf', scope: 'page' | 'all') => {
    setExporting(true);
    
    try {
      if (format === 'csv') {
        const response = await fetch('/api/reports/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
          body: JSON.stringify({
            eventId,
            organizerUid,
            format: 'csv',
            scope,
            ticketIds: scope === 'page' ? visibleIds : undefined
          })
        });

        const data = await response.json();
        
        if (data.success && data.downloadUrl) {
          // Criar link de download e clicar
          const link = document.createElement('a');
          link.href = data.downloadUrl;
          link.download = data.filename || `participantes-${eventId}.csv`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else {
          toast.error("Não foi possível exportar", "Tente de novo.");
        }
      } else {
        const params = new URLSearchParams({ eventId, organizerUid, limit: String(Math.max(totalParticipants, 1)), sortBy: 'name', sortOrder: 'asc' });
        const response = await fetch(`/api/reports/participants?${params}`, { headers: await authHeader() });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Falha ao buscar participantes');
        const { createDoorListPdf } = await import('@/utils/doorListPdf');
        createDoorListPdf({ name: event?.eventName || 'Evento', date: event?.date, location: event?.location }, data.participants)
          .save(`lista-de-porta-${eventId}.pdf`);
      }
    } catch (error) {
      console.error('Erro ao exportar:', error);
      toast.error("Não foi possível exportar", "Tente de novo.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="dropdown">
      <button
        className="btn btn-outline-warning btn-sm dropdown-toggle"
        type="button"
        id="exportDropdown"
        data-bs-toggle="dropdown"
        aria-expanded="false"
      >
        <Icon name="download" className="me-2" />
        {exporting ? 'Exportando...' : 'Exportar'}
      </button>
      <ul className="dropdown-menu dropdown-menu-end" aria-labelledby="exportDropdown">
        <li>
          <span className="dropdown-header">Exportar esta página ({visibleIds.length})</span>
        </li>
        <li>
          <button 
            className="dropdown-item" 
            onClick={() => handleExport('csv', 'page')}
            disabled={exporting}
          >
            <Icon name="file-spreadsheet" className="me-2" />
            Como CSV
          </button>
        </li>
        <li><hr className="dropdown-divider" /></li>
        <li>
          <span className="dropdown-header">Exportar TODOS ({totalParticipants})</span>
        </li>
        <li>
          <button 
            className="dropdown-item" 
            onClick={() => handleExport('csv', 'all')}
            disabled={exporting}
          >
            <Icon name="file-spreadsheet" className="me-2" />
            Como CSV
          </button>
        </li>
        <li>
          <button 
            className="dropdown-item" 
            onClick={() => handleExport('pdf', 'all')}
            disabled={exporting}
          >
            <Icon name="file-text" className="me-2" />
            Como PDF (Lista de Porta)
          </button>
        </li>
      </ul>
    </div>
  );
}

interface Participant {
  id: string;
  buyerName: string;
  buyerEmail: string;
  code: string;
  quantity: number;
  createdAt: string;
  checkedIn: boolean;
}

// Componente de Lista de Participantes com Paginação
function ParticipantsList({ 
  eventId, 
  organizerUid,
  onTotalChange,
  onVisibleChange
}: { 
  eventId: string; 
  organizerUid: string;
  onTotalChange: (total: number) => void;
  onVisibleChange: (ids: string[]) => void;
}) {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const pageSize = 50;

  // Debounce da busca
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setPage(1); // Resetar página quando buscar
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (!eventId || !organizerUid) return;
    
    let cancelled = false;
    
    const loadParticipants = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          eventId,
          organizerUid,
          page: page.toString(),
          limit: pageSize.toString(),
          sortBy,
          sortOrder,
        });

        if (debouncedSearchTerm) {
          params.append("search", debouncedSearchTerm);
        }

        const response = await fetch(`/api/reports/participants?${params}`, { headers: await authHeader() });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();

        if (cancelled) return;
        setParticipants(data.participants);
        setTotal(data.pagination.total);
        onTotalChange(data.pagination.total);
        onVisibleChange(data.participants.map((p: Participant) => p.id));
        setFailed(false);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao carregar participantes:", error);
        if (!cancelled) setFailed(true);
      }
    };

    loadParticipants();
    
    return () => {
      cancelled = true;
    };
  }, [eventId, organizerUid, page, sortBy, sortOrder, debouncedSearchTerm, attempt, onTotalChange, onVisibleChange]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
    setPage(1);
  };
  
  const sortable = (field: string, label: string) => (
    <th aria-sort={sortBy !== field ? undefined : sortOrder === "asc" ? "ascending" : "descending"}>
      <button type="button" className="btn btn-link p-0 fw-bold text-reset text-decoration-none" onClick={() => handleSort(field)}>
        {label} <span aria-hidden="true">{sortBy !== field ? "↕" : sortOrder === "asc" ? "▲" : "▼"}</span>
      </button>
    </th>
  );

  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
      {/* Barra de Busca */}
      <div className="mb-3">
        <input
          type="search"
          className="form-control"
          aria-label="Buscar participantes"
          placeholder="Buscar por nome, e-mail ou código"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Tabela */}
      {failed ? (
        <LoadError title="Não conseguimos carregar os participantes" onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} />
      ) : loading ? (
        <SkeletonRows rows={5} />
      ) : (
        <>
          <div className="table-responsive" role="region" aria-label="Lista de participantes" tabIndex={0}>
            <table className="table table-hover">
              <thead>
                <tr>
                  {sortable("name", "Nome")}
                  <th>Email</th>
                  <th>Código</th>
                  <th>Quantidade</th>
                  {sortable("date", "Data da Compra")}
                  {sortable("status", "Status")}
                </tr>
              </thead>
              <tbody>
                {participants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-muted py-4">
                      Nenhum participante encontrado
                    </td>
                  </tr>
                ) : (
                  participants.map((p) => (
                    <tr key={p.id}>
                      <td>{p.buyerName}</td>
                      <td>{p.buyerEmail || "-"}</td>
                      <td>
                        <code style={{ fontSize: "0.85rem" }}>{p.code}</code>
                      </td>
                      <td>{p.quantity}</td>
                      <td>
                        {new Date(p.createdAt).toLocaleDateString("pt-BR")}
                      </td>
                      <td>
                        {p.checkedIn ? (
                          <span className="badge bg-success">Validado</span>
                        ) : (
                          <span className="badge bg-warning">Pendente</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Paginação */}
          {totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <div className="text-muted">
                Mostrando {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)} de {total} participantes
              </div>
              <nav aria-label="Páginas de participantes">
                <ul className="pagination mb-0">
                  <li className={`page-item ${page === 1 ? "disabled" : ""}`}>
                    <button
                      type="button"
                      className="page-link"
                      onClick={() => {
                        setPage(p => Math.max(1, p - 1));
                      }}
                      disabled={page === 1}
                    >
                      Anterior
                    </button>
                  </li>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (page <= 3) {
                      pageNum = i + 1;
                    } else if (page >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = page - 2 + i;
                    }
                    return (
                      <li
                        key={pageNum}
                        className={`page-item ${page === pageNum ? "active" : ""}`}
                      >
                        <button
                          type="button"
                          className="page-link"
                          onClick={() => {
                            setPage(pageNum);
                          }}
                        >
                          {pageNum}
                        </button>
                      </li>
                    );
                  })}
                  <li className={`page-item ${page === totalPages ? "disabled" : ""}`}>
                    <button
                      type="button"
                      className="page-link"
                      onClick={() => {
                        setPage(p => Math.min(totalPages, p + 1));
                        // lastDocId será atualizado pelo useEffect quando carregar dados
                      }}
                      disabled={page === totalPages}
                    >
                      Próximo
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
          )}
        </>
      )}
    </>
  );
}

