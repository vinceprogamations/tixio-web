"use client";

import React, { useState, useEffect } from "react";
import { collection, query, where, onSnapshot, doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

interface TicketData {
  id: string;
  userUid: string;
  eventId: string;
  quantity: number;
  code: string;
  paymentIntentId: string;
  createdAt: any;
}

interface EventData {
  id: string;
  description: string;
  location: string;
  price: number;
  tickets: number;
}

interface AttendeeData {
  name: string;
  email: string;
  code: string;
  quantity: number;
  eventName: string;
}

export function AttendeeListReport({ eventId }: { eventId?: string }) {
  const [attendees, setAttendees] = useState<AttendeeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = eventId 
      ? query(collection(db, "tickets"), where("organizerUid", "==", auth.currentUser.uid), where("eventId", "==", eventId))
      : query(collection(db, "tickets"), where("organizerUid", "==", auth.currentUser.uid));

    const unsub = onSnapshot(q, async (snap) => {
      const attendeeData: AttendeeData[] = [];
      
      for (const ticketDoc of snap.docs) {
        const ticket = ticketDoc.data() as TicketData;
        
        // Buscar dados do usuário
        const userDoc = await getDoc(doc(db, "users", ticket.userUid));
        const userData = userDoc.data();
        
        // Buscar dados do evento
        const eventDoc = await getDoc(doc(db, "events", ticket.eventId));
        const eventData = eventDoc.data() as EventData & { eventName?: string };
        
        if (userData && eventData) {
          attendeeData.push({
            name: userData.name || "Nome não informado",
            email: userData.email || "Email não informado",
            code: ticket.code,
            quantity: ticket.quantity,
            eventName: (eventData as any).eventName || eventData.description || eventData.location || ""
          });
        }
      }
      
      setAttendees(attendeeData);
      setLoading(false);
    });

    return () => unsub();
  }, [eventId]);

  const filteredAttendees = attendees.filter(attendee => {
    const term = (searchTerm || "").toLowerCase();
    const name = (attendee.name || "").toLowerCase();
    const email = (attendee.email || "").toLowerCase();
    const code = (attendee.code || "").toLowerCase();
    const matchesSearch = name.includes(term) || email.includes(term) || code.includes(term);
    const eventSelectedKeys = Object.keys(selectedEvents).filter((k) => selectedEvents[k]);
    const matchesEvent = eventSelectedKeys.length === 0 || eventSelectedKeys.includes(attendee.eventName || "");
    return matchesSearch && matchesEvent;
  });

  const uniqueEvents = Array.from(new Set(attendees.map(a => a.eventName).filter(Boolean))).sort((a, b) => a.localeCompare(b));

  const exportToCSV = () => {
    const headers = ["Nome", "Email", "Código", "Quantidade", "Evento"];
    const lines = [headers.join(",")];
    
    filteredAttendees.forEach(attendee => {
      // Escapar aspas e vírgulas nos dados
      const name = (attendee.name || "").replace(/"/g, '""');
      const email = (attendee.email || "").replace(/"/g, '""');
      const code = (attendee.code || "").replace(/"/g, '""');
      const eventName = (attendee.eventName || "").replace(/"/g, '""');
      const quantity = String(attendee.quantity);
      
      // Adicionar aspas se contém vírgula, aspas ou quebra de linha
      const escapeField = (field: string) => {
        return field.includes(",") || field.includes('"') || field.includes("\n") 
          ? `"${field}"` : field;
      };
      
      lines.push([
        escapeField(name),
        escapeField(email),
        escapeField(code),
        quantity,
        escapeField(eventName)
      ].join(","));
    });
    
    // Adicionar BOM UTF-8 para garantir compatibilidade com Excel
    const csvContent = "\uFEFF" + lines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lista_participantes_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="text-center text-muted">Carregando lista de participantes...</div>;
  }

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="m-0">Lista de Participantes</h6>
          <button className="btn btn-sm btn-outline-warning" onClick={exportToCSV}>
            Exportar CSV
          </button>
        </div>
        
        <div className="row g-2 mb-3">
          <div className="col-md-12">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Buscar por nome, email ou código..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {uniqueEvents.length > 0 && (
          <div className="mb-3">
            <div className="text-muted small mb-1">Filtrar por evento</div>
            <div className="d-flex flex-wrap gap-3">
              {uniqueEvents.map((evName) => (
                <div className="form-check" key={evName}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`ev_${encodeURIComponent(evName)}`}
                    checked={!!selectedEvents[evName]}
                    onChange={(e) => setSelectedEvents((prev) => ({ ...prev, [evName]: e.target.checked }))}
                  />
                  <label className="form-check-label" htmlFor={`ev_${encodeURIComponent(evName)}`}>
                    {evName}
                  </label>
                </div>
              ))}
              {uniqueEvents.length > 1 && (
                <button
                  type="button"
                  className="btn btn-link btn-sm text-decoration-none"
                  onClick={() => setSelectedEvents({})}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>
        )}
        
        <div className="table-responsive">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Email</th>
                <th>Código</th>
                <th>Qtd</th>
                <th>Evento</th>
              </tr>
            </thead>
            <tbody>
              {filteredAttendees.map((attendee, index) => (
                <tr key={index}>
                  <td>{attendee.name}</td>
                  <td>{attendee.email}</td>
                  <td><code>{attendee.code}</code></td>
                  <td>{attendee.quantity}</td>
                  <td>{attendee.eventName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div className="text-muted small">
          Total: {filteredAttendees.length} participantes
        </div>
      </div>
    </div>
  );
}

export function FinancialReport({ eventId }: { eventId?: string }) {
  const [financialData, setFinancialData] = useState<{
    grossRevenue: number;
    stripeFees: number;
    netRevenue: number;
    averageTicket: number;
    totalTickets: number;
  }>({
    grossRevenue: 0,
    stripeFees: 0,
    netRevenue: 0,
    averageTicket: 0,
    totalTickets: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = eventId 
      ? query(collection(db, "tickets"), where("organizerUid", "==", auth.currentUser.uid), where("eventId", "==", eventId))
      : query(collection(db, "tickets"), where("organizerUid", "==", auth.currentUser.uid));

    const unsub = onSnapshot(q, async (snap) => {
      let grossRevenue = 0;
      let totalTickets = 0;
      
      for (const ticketDoc of snap.docs) {
        const ticket = ticketDoc.data() as TicketData;
        
        // Buscar dados do evento para obter o preço
        const eventDoc = await getDoc(doc(db, "events", ticket.eventId));
        const eventData = eventDoc.data() as EventData;
        
        if (eventData) {
          const ticketRevenue = ticket.quantity * eventData.price;
          grossRevenue += ticketRevenue;
          totalTickets += ticket.quantity;
        }
      }
      
      // Calcular taxas do Stripe (aproximadamente 3.4% + R$ 0,39 por transação)
      const stripeFees = grossRevenue * 0.034 + (snap.docs.length * 0.39);
      const netRevenue = grossRevenue - stripeFees;
      const averageTicket = totalTickets > 0 ? grossRevenue / totalTickets : 0;
      
      setFinancialData({
        grossRevenue,
        stripeFees,
        netRevenue,
        averageTicket,
        totalTickets
      });
      setLoading(false);
    });

    return () => unsub();
  }, [eventId]);

  const exportToPDF = () => {
    // Implementação básica - em produção, usar uma biblioteca como jsPDF
    const content = `
      RELATÓRIO FINANCEIRO
      Data: ${new Date().toLocaleDateString('pt-BR')}
      
      Receita Bruta: ${financialData.grossRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      Taxas Stripe: ${financialData.stripeFees.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      Receita Líquida: ${financialData.netRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      Ticket Médio: ${financialData.averageTicket.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      Total de Ingressos: ${financialData.totalTickets}
    `;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_financeiro_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="text-center text-muted">Carregando relatório financeiro...</div>;
  }

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="m-0">Relatório Financeiro</h6>
          <button className="btn btn-sm btn-outline-warning" onClick={exportToPDF}>
            Exportar PDF
          </button>
        </div>
        
        <div className="row g-3">
          <div className="col-md-6">
            <div className="card border-0 bg-light">
              <div className="card-body text-center">
                <div className="text-muted small">Receita Bruta</div>
                <div className="h5 text-success">
                  {financialData.grossRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-6">
            <div className="card border-0 bg-light">
              <div className="card-body text-center">
                <div className="text-muted small">Taxas Stripe</div>
                <div className="h5 text-danger">
                  -{financialData.stripeFees.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-6">
            <div className="card border-0 bg-light">
              <div className="card-body text-center">
                <div className="text-muted small">Receita Líquida</div>
                <div className="h5 text-primary">
                  {financialData.netRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
            </div>
          </div>
          <div className="col-md-6">
            <div className="card border-0 bg-light">
              <div className="card-body text-center">
                <div className="text-muted small">Ticket Médio</div>
                <div className="h5 text-warning">
                  {financialData.averageTicket.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-3 text-center">
          <div className="text-muted small">
            Total de Ingressos Vendidos: {financialData.totalTickets}
          </div>
        </div>
      </div>
    </div>
  );
}
