"use client";

import React from "react";
import { SkeletonStats } from "@/components/Skeleton";

interface UserStatsProps {
  tickets: Array<{
    __status?: string;
    __eventDate?: Date | null;
  }>;
}

export function UserStats({ tickets }: UserStatsProps) {
  const stats = React.useMemo(() => {
    const now = new Date();
    
    const activeTickets = tickets.filter(t => t.__status === "active").length;
    const upcomingTickets = tickets.filter(t => t.__status === "soon").length;
    const pastTickets = tickets.filter(t => t.__status === "past").length;
    const totalTickets = tickets.length;
    
    // Calcular eventos únicos participados
    const uniqueEvents = new Set(tickets.map(t => t.__eventDate?.toDateString())).size;
    
    // Calcular total gasto (assumindo que temos o preço nos dados do evento)
    // Como não temos acesso direto ao preço aqui, vamos usar uma estimativa baseada na quantidade
    const totalSpent = tickets.reduce((sum, ticket) => {
      // Esta é uma estimativa - em um caso real, você teria o preço do evento
      return sum + (ticket.__status === "past" ? 1 : 0); // Contar apenas eventos passados como "participados"
    }, 0);

    return {
      activeTickets,
      upcomingTickets,
      pastTickets,
      totalTickets,
      uniqueEvents,
      totalSpent
    };
  }, [tickets]);

  if (stats.totalTickets === 0) {
    return null;
  }

  return (
    <div className="card border-0 shadow-sm mb-4">
      <div className="card-body">
        <h6 className="card-title mb-3">
          <svg width="20" height="20" fill="currentColor" className="me-2 text-primary" viewBox="0 0 24 24">
            <path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" />
          </svg>
          Suas Estatísticas
        </h6>
        <div className="row text-center">
          <div className="col-md-3 col-6 mb-3">
            <div className="border rounded p-3 bg-light slide-in" style={{ animationDelay: '0.1s' }}>
              <div className="h4 text-primary mb-1">{stats.totalTickets}</div>
              <div className="small text-muted">Total de Ingressos</div>
            </div>
          </div>
          <div className="col-md-3 col-6 mb-3">
            <div className="border rounded p-3 bg-light slide-in" style={{ animationDelay: '0.2s' }}>
              <div className="h4 text-success mb-1">{stats.activeTickets}</div>
              <div className="small text-muted">Ativos</div>
            </div>
          </div>
          <div className="col-md-3 col-6 mb-3">
            <div className="border rounded p-3 bg-light slide-in" style={{ animationDelay: '0.3s' }}>
              <div className="h4 text-warning mb-1">{stats.upcomingTickets}</div>
              <div className="small text-muted">Próximos</div>
            </div>
          </div>
          <div className="col-md-3 col-6 mb-3">
            <div className="border rounded p-3 bg-light slide-in" style={{ animationDelay: '0.4s' }}>
              <div className="h4 text-info mb-1">{stats.pastTickets}</div>
              <div className="small text-muted">Participados</div>
            </div>
          </div>
        </div>
        {stats.pastTickets > 0 && (
          <div className="mt-3 text-center">
            <div className="badge bg-primary fs-6">
              🎉 Você já participou de {stats.pastTickets} evento{stats.pastTickets > 1 ? 's' : ''}!
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
