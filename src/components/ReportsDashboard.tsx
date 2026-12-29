"use client";

import { useState, useEffect, useMemo } from "react";
import { auth, db } from "@/lib/firebase";
import { collection, query, where, getDocs, getCountFromServer, limit } from "firebase/firestore";
import { AutomationsManager } from "./AutomationsManager";

async function authHeader(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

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
  
  // KPIs
  const [kpis, setKpis] = useState({
    totalRevenue: 0,
    totalTickets: 0,
    totalEvents: 0,
    avgAudience: 0,
    checkIns: 0,
    conversionRate: 0,
  });

  const selectedEvent = useMemo(() => {
    if (selectedEventId === "all") return null;
    return events.find(e => e.id === selectedEventId);
  }, [selectedEventId, events]);

  // Carregar KPIs
  useEffect(() => {
    if (!organizerUid) return;
    
    let cancelled = false;
    
    const loadKPIs = async () => {
      setLoading(true);
      try {
        if (selectedEventId === "all") {
          // Visão Geral: Todos os eventos
          const ticketsQuery = query(
            collection(db, "tickets"),
            where("organizerUid", "==", organizerUid)
          );
          
          const countSnapshot = await getCountFromServer(ticketsQuery);
          const totalTickets = countSnapshot.data().count;
          
          // Buscar TODOS os tickets para calcular receita exata (não estimar)
          // Para grandes volumes, considere usar uma coleção agregada
          const ticketsSnap = await getDocs(ticketsQuery);
          if (cancelled) return;
          
          let totalRevenue = 0;
          
          ticketsSnap.forEach(doc => {
            const data = doc.data();
            // price já é o total pago (unitPrice * quantity - discount)
            const price = typeof data.price === 'number' ? data.price : parseFloat(data.price || '0');
            totalRevenue += price;
          });
          
          const totalEvents = events.length;
          const avgAudience = totalEvents > 0 ? totalTickets / totalEvents : 0;
          
          if (!cancelled) {
            setKpis({
              totalRevenue,
              totalTickets,
              totalEvents,
              avgAudience: Math.round(avgAudience),
              checkIns: 0,
              conversionRate: 0,
            });
          }
        } else {
          // Evento específico
          const event = events.find(e => e.id === selectedEventId);
          if (!event) {
            if (!cancelled) setLoading(false);
            return;
          }
          
          const ticketsQuery = query(
            collection(db, "tickets"),
            where("organizerUid", "==", organizerUid),
            where("eventId", "==", selectedEventId)
          );
          
          const countSnapshot = await getCountFromServer(ticketsQuery);
          const totalTickets = countSnapshot.data().count;
          
          // Buscar TODOS os tickets para calcular receita e check-ins exatos
          const ticketsSnap = await getDocs(ticketsQuery);
          if (cancelled) return;
          
          let totalRevenue = 0;
          let checkIns = 0;
          
          ticketsSnap.forEach(doc => {
            const data = doc.data();
            // price já é o total pago (unitPrice * quantity - discount)
            const price = typeof data.price === 'number' ? data.price : parseFloat(data.price || '0');
            totalRevenue += price;
            
            const quantity = typeof data.quantity === 'number' ? data.quantity : parseInt(data.quantity || '1', 10);
            if (data.checkedIn || data.status === 'validado') {
              checkIns += quantity;
            }
          });
          
          const capacity = event.capacity || event.tickets;
          const conversionRate = capacity > 0 ? (totalTickets / capacity) * 100 : 0;
          
          if (!cancelled) {
            setKpis({
              totalRevenue,
              totalTickets,
              totalEvents: 1,
              avgAudience: totalTickets,
              checkIns,
              conversionRate: Math.round(conversionRate * 100) / 100,
            });
          }
        }
      } catch (error) {
        console.error("Erro ao carregar KPIs:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    
    loadKPIs();
    
    return () => {
      cancelled = true;
    };
  }, [selectedEventId, organizerUid, events.length]); // Removido selectedEvent das dependências

  return (
    <div className="py-4" style={{ maxWidth: 1400, margin: '0 auto', padding: '0 1rem', overflow: 'visible' }}>
      {/* Seletor de Evento */}
      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body p-4">
          <label className="form-label fw-bold mb-3" style={{ color: '#ff7a00' }}>
            <i className="fas fa-chart-line me-2" style={{ color: '#ff7a00' }}></i>
            Ver Relatório Para:
          </label>
          <select
            className="form-select form-select-lg"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            style={{ fontSize: "1.1rem" }}
          >
            <option value="all">Visão Geral (Todos os Eventos)</option>
            {events.map(event => (
              <option key={event.id} value={event.id}>
                {event.eventName || "Evento sem nome"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Card 1: KPIs */}
      <div className="card shadow-sm border-0 mb-4">
        <div className="card-header bg-white border-bottom">
          <h5 className="mb-0" style={{ color: '#ff7a00' }}>
            <i className="fas fa-tachometer-alt me-2" style={{ color: '#ff7a00' }}></i>
            Resumo Rápido
          </h5>
        </div>
        <div className="card-body p-4">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border" role="status" style={{ color: '#ff7a00' }}>
                <span className="visually-hidden">Carregando...</span>
              </div>
            </div>
          ) : (
            <div className="row g-4">
              <div className="col-md-3">
                <div className="text-center p-3 rounded" style={{ background: "rgba(255, 122, 0, 0.1)" }}>
                  <div className="h3 mb-1" style={{ color: '#ff7a00' }}>
                    {kpis.totalRevenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </div>
                  <div className="text-muted small">
                    {selectedEventId === "all" ? "Receita Total" : "Receita do Evento"}
                  </div>
                </div>
              </div>
              <div className="col-md-3">
                <div className="text-center p-3 rounded" style={{ background: "rgba(40, 167, 69, 0.1)" }}>
                  <div className="h3 mb-1 text-success">
                    {kpis.totalTickets}
                  </div>
                  <div className="text-muted small">
                    {selectedEventId === "all" ? "Total de Ingressos Vendidos" : `Ingressos Vendidos (${selectedEvent?.capacity || selectedEvent?.tickets || 0} disponíveis)`}
                  </div>
                </div>
              </div>
              {selectedEventId === "all" ? (
                <>
                  <div className="col-md-3">
                    <div className="text-center p-3 rounded" style={{ background: "rgba(255, 122, 0, 0.1)" }}>
                      <div className="h3 mb-1" style={{ color: '#ff7a00' }}>
                        {kpis.totalEvents}
                      </div>
                      <div className="text-muted small">Total de Eventos Criados</div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="text-center p-3 rounded" style={{ background: "rgba(255, 193, 7, 0.1)" }}>
                      <div className="h3 mb-1 text-warning">
                        {kpis.avgAudience}
                      </div>
                      <div className="text-muted small">Média de Público por Evento</div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="col-md-3">
                    <div className="text-center p-3 rounded" style={{ background: "rgba(255, 122, 0, 0.1)" }}>
                      <div className="h3 mb-1" style={{ color: '#ff7a00' }}>
                        {kpis.checkIns} / {kpis.totalTickets}
                      </div>
                      <div className="text-muted small">Total de Check-ins</div>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="text-center p-3 rounded" style={{ background: "rgba(255, 193, 7, 0.1)" }}>
                      <div className="h3 mb-1 text-warning">
                        {kpis.conversionRate}%
                      </div>
                      <div className="text-muted small">Taxa de Conversão</div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Card: Automações (só para evento específico) */}
      {selectedEventId !== "all" && (
        <AutomationsManager
          eventId={selectedEventId}
          organizerUid={organizerUid}
        />
      )}

      {/* Card 2: Lista de Participantes (só para evento específico) */}
      {selectedEventId !== "all" && (
        <ParticipantsListCard
          eventId={selectedEventId}
          organizerUid={organizerUid}
        />
      )}
    </div>
  );
}

// Card completo de Lista de Participantes
function ParticipantsListCard({ 
  eventId, 
  organizerUid
}: { 
  eventId: string; 
  organizerUid: string;
}) {
  const [totalParticipants, setTotalParticipants] = useState(0);
  const [currentPageCount, setCurrentPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  return (
    <div className="card shadow-sm border-0">
      <div className="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
        <h5 className="mb-0" style={{ color: '#ff7a00' }}>
          <i className="fas fa-users me-2" style={{ color: '#ff7a00' }}></i>
          Lista de Participantes
        </h5>
        <ExportButton 
          eventId={eventId}
          organizerUid={organizerUid}
          totalParticipants={totalParticipants}
          currentPageCount={currentPageCount}
          currentPage={currentPage}
        />
      </div>
      <div className="card-body p-4">
        <ParticipantsList
          eventId={eventId}
          organizerUid={organizerUid}
          onTotalChange={setTotalParticipants}
          onPageCountChange={setCurrentPageCount}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}

// Componente de Botão de Exportação
function ExportButton({ 
  eventId, 
  organizerUid, 
  totalParticipants,
  currentPageCount = 50,
  currentPage = 1
}: { 
  eventId: string; 
  organizerUid: string; 
  totalParticipants: number;
  currentPageCount?: number;
  currentPage?: number;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleExport = async (format: 'csv' | 'pdf', scope: 'page' | 'all', pageNum?: number) => {
    const pageToUse = pageNum ?? (currentPage ?? 1);
    setExporting(true);
    setIsOpen(false);
    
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
            page: scope === 'page' ? pageToUse : 1,
            pageSize: 50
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
          alert('Erro ao exportar. Tente novamente.');
        }
      } else if (format === 'pdf') {
        // TODO: Implementar exportação PDF (Lista de Porta)
        alert('Exportação PDF em desenvolvimento');
      }
    } catch (error) {
      console.error('Erro ao exportar:', error);
      alert('Erro ao exportar. Tente novamente.');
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
        disabled={exporting}
      >
        <i className="fas fa-download me-2"></i>
        {exporting ? 'Exportando...' : 'Exportar'}
      </button>
      <ul className="dropdown-menu dropdown-menu-end" aria-labelledby="exportDropdown">
        <li>
          <h6 className="dropdown-header">Exportar esta página ({currentPageCount})</h6>
        </li>
        <li>
          <button 
            className="dropdown-item" 
            onClick={() => handleExport('csv', 'page', currentPage)}
            disabled={exporting}
          >
            <i className="fas fa-file-csv me-2 text-success"></i>
            Como CSV
          </button>
        </li>
        <li><hr className="dropdown-divider" /></li>
        <li>
          <h6 className="dropdown-header">Exportar TODOS ({totalParticipants})</h6>
        </li>
        <li>
          <button 
            className="dropdown-item" 
            onClick={() => handleExport('csv', 'all')}
            disabled={exporting}
          >
            <i className="fas fa-file-csv me-2 text-success"></i>
            Como CSV
          </button>
        </li>
        <li>
          <button 
            className="dropdown-item" 
            onClick={() => handleExport('pdf', 'all')}
            disabled={exporting}
          >
            <i className="fas fa-file-pdf me-2 text-danger"></i>
            Como PDF (Lista de Porta)
          </button>
        </li>
      </ul>
    </div>
  );
}

// Componente de Lista de Participantes com Paginação
function ParticipantsList({ 
  eventId, 
  organizerUid,
  onTotalChange,
  onPageCountChange,
  onPageChange
}: { 
  eventId: string; 
  organizerUid: string;
  onTotalChange?: (total: number) => void;
  onPageCountChange?: (count: number) => void;
  onPageChange?: (page: number) => void;
}) {
  const [participants, setParticipants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState("createdAt");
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

        if (!cancelled) {
          if (data.success) {
            const participantsData = data.participants || [];
            const totalData = data.pagination?.total || 0;
            setParticipants(participantsData);
            setTotal(totalData);
            // Notificar componentes pais
            if (onTotalChange) onTotalChange(totalData);
            if (onPageCountChange) onPageCountChange(participantsData.length);
          } else {
            console.error("Erro na API:", data.error);
            setParticipants([]);
            setTotal(0);
            if (onTotalChange) onTotalChange(0);
            if (onPageCountChange) onPageCountChange(0);
          }
        }
      } catch (error) {
        console.error("Erro ao carregar participantes:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadParticipants();
    
    return () => {
      cancelled = true;
    };
  }, [eventId, organizerUid, page, sortBy, sortOrder, debouncedSearchTerm]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
    setPage(1);
  };
  
  // Resetar tudo quando mudar de evento
  useEffect(() => {
    setPage(1);
    setSearchTerm("");
    setDebouncedSearchTerm("");
  }, [eventId]);

  // Notificar mudanças de página
  useEffect(() => {
    if (onPageChange) {
      onPageChange(page);
    }
  }, [page, onPageChange]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <>
      {/* Barra de Busca */}
      <div className="mb-3">
        <input
          type="text"
          className="form-control"
          placeholder="Buscar por nome, email ou código..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            // Não resetar página aqui, o debounce vai fazer isso
          }}
        />
      </div>

      {/* Tabela */}
      {loading ? (
        <div className="text-center py-4">
          <div className="spinner-border" role="status" style={{ color: '#ff7a00' }}>
            <span className="visually-hidden">Carregando...</span>
          </div>
        </div>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th
                    style={{ cursor: "pointer", userSelect: "none" }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleSort("name");
                    }}
                  >
                    Nome {sortBy === "name" && (sortOrder === "asc" ? "▲" : "▼")}
                  </th>
                  <th>Email</th>
                  <th>Código</th>
                  <th>Quantidade</th>
                  <th
                    style={{ cursor: "pointer", userSelect: "none" }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleSort("date");
                    }}
                  >
                    Data da Compra {sortBy === "date" && (sortOrder === "asc" ? "▲" : "▼")}
                  </th>
                  <th
                    style={{ cursor: "pointer", userSelect: "none" }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleSort("status");
                    }}
                  >
                    Status {sortBy === "status" && (sortOrder === "asc" ? "▲" : "▼")}
                  </th>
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
              <nav>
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

