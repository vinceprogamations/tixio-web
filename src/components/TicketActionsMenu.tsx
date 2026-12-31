"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { calendarEvent, downloadIcs } from "@/utils/calendar";
import { AddToCalendar } from "./AddToCalendar";
import { useToast } from "./Toast";

interface TicketEvent { eventName?: string; organizerName?: string; date?: string; location?: string; description?: string }
type Ticket = { eventId: string; code?: string; event?: TicketEvent | null; __status?: string };

interface TicketActionsMenuProps<T extends Ticket> {
  ticket: T;
  onViewDetails: (ticket: T) => void;
  onReview: (ticket: T) => void;
  onFeedback: (ticket: T) => void;
}

export function TicketActionsMenu<T extends Ticket>({ ticket, onViewDetails, onReview, onFeedback }: TicketActionsMenuProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const { success, error: toastError } = useToast();

  useEffect(() => {
    if (!isOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  const isPast = ticket.__status === "past";
  const event = ticket.event;
  const name = event?.eventName || event?.organizerName || "Evento";
  const calendar = event?.date ? calendarEvent({ name, date: event.date, location: event.location || "", description: event.description || "" }) : null;

  const copy = async (text: string, title: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      success(title, message);
    } catch {
      toastError("Não foi possível copiar", "Seu navegador bloqueou a cópia.");
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/evento/${ticket.eventId}/`;
    if (!navigator.share) return copy(url, "Link copiado!", "O link do evento foi copiado para a área de transferência");
    try {
      await navigator.share({ title: `Ingresso: ${name}`, text: `Comprei ingressos para ${name}!`, url });
    } catch {} // a pessoa fechou a janela de compartilhar
  };

  const remind = () => {
    if (!calendar) return;
    downloadIcs(name, calendar.ics({ reminder: true }));
    success("Lembrete pronto", "Abra o arquivo baixado para a agenda avisar às 9h da véspera.");
  };

  const item = (icon: IconName, label: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      className="dropdown-item d-flex align-items-center"
      style={{ padding: "0.75rem 1rem", borderRadius: 8 }}
      onClick={() => {
        setIsOpen(false);
        toggleRef.current?.focus();
        onClick();
      }}
    >
      <Icon name={icon} className="me-2" style={{ width: 20 }} />
      {label}
    </button>
  );

  const copyCode = ticket.code && item("copy", "Copiar Código", () => copy(ticket.code!, "Código copiado!", "O código do ingresso foi copiado para a área de transferência"));

  return (
    <div className="d-flex align-items-center gap-2">
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onViewDetails(ticket)}>
        <Icon name="ticket" size={16} className="me-2" />
        Ver ingresso
      </button>

      <div className="position-relative" ref={menuRef}>
        <button
          ref={toggleRef}
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={() => setIsOpen(!isOpen)}
          style={{ width: 44, padding: 0 }}
          aria-label={`Mais ações para ${name}`}
          aria-expanded={isOpen}
        >
          <Icon name="ellipsis-vertical" />
        </button>

        {isOpen && (
          <div className="dropdown-menu show position-absolute end-0" style={{ minWidth: 240, borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.15)", border: "none", padding: 8, zIndex: 1000 }}>
            {isPast ? (
              <>
                {item("star", "Avaliar Evento", () => onReview(ticket))}
                {item("message-circle", "Enviar Feedback (NPS)", () => onFeedback(ticket))}
                {copyCode}
              </>
            ) : (
              <>
                {item("file-down", "Gerar PDF", () => onViewDetails(ticket))}
                {copyCode}
                {item("share-2", "Compartilhar", share)}
                {calendar && event?.date && (
                  <>
                    {item("bell", "Definir Lembrete", remind)}
                    <hr className="dropdown-divider my-2" />
                    <AddToCalendar eventName={name} date={event.date} location={event.location || ""} description={event.description || ""} compact />
                    <hr className="dropdown-divider my-2" />
                  </>
                )}
              </>
            )}
            {item("info", "Ver Informações do Evento", () => window.open(`/evento/${ticket.eventId}/`, "_blank", "noopener"))}
          </div>
        )}
      </div>
    </div>
  );
}
