"use client";

import React, { useState, useMemo } from "react";

interface TicketSearchProps {
  tickets: Array<{
    id: string;
    eventId: string;
    quantity: number;
    createdAt?: any;
    event?: any;
    code?: string;
    __eventDate?: Date | null;
    __status?: string;
    __tooltip?: string;
  }>;
  onFilteredTickets: (filteredTickets: any[]) => void;
}

export function TicketSearch({ tickets, onFilteredTickets }: TicketSearchProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "soon" | "past">("all");

  const filteredTickets = useMemo(() => {
    let filtered = tickets;

    // Filtrar por status
    if (statusFilter !== "all") {
      filtered = filtered.filter(ticket => ticket.__status === statusFilter);
    }

    // Filtrar por termo de busca
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(ticket => {
        const eventName = ticket.event?.organizerName || ticket.event?.eventName || "";
        const location = ticket.event?.location || "";
        const code = ticket.code || "";
        
        return (
          eventName.toLowerCase().includes(term) ||
          location.toLowerCase().includes(term) ||
          code.toLowerCase().includes(term)
        );
      });
    }

    return filtered;
  }, [tickets, searchTerm, statusFilter]);

  // Notificar componente pai sobre os tickets filtrados
  React.useEffect(() => {
    onFilteredTickets(filteredTickets);
  }, [filteredTickets, onFilteredTickets]);

  return (
    <div className="row mb-3">
      <div className="col-md-8">
        <div className="input-group">
          <span className="input-group-text">
            <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
              <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
            </svg>
          </span>
          <input
            type="text"
            className="form-control"
            placeholder="Buscar por evento, local ou código..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>
      <div className="col-md-4">
        <select
          className="form-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
        >
          <option value="all">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="soon">Próximos</option>
          <option value="past">Passados</option>
        </select>
      </div>
    </div>
  );
}
