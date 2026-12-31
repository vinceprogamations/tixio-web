"use client";

import { Icon } from "@/components/Icon";
import { calendarEvent, downloadIcs } from "@/utils/calendar";

interface AddToCalendarProps {
  eventName: string;
  date: string;
  location: string;
  description?: string;
  compact?: boolean; // Versão em lista, para menus
}

export function AddToCalendar({ eventName, date, location, description = "", compact = false }: AddToCalendarProps) {
  const links = calendarEvent({ name: eventName, date, location, description });
  if (!links) return null;

  const className = compact ? "dropdown-item d-flex align-items-center" : "btn btn-sm btn-outline-secondary";
  const style = compact ? { padding: "0.75rem 1rem", borderRadius: 8 } : undefined;
  const web = { target: "_blank", rel: "noopener noreferrer", className, style };

  return (
    <div className={compact ? undefined : "d-flex flex-wrap gap-2"} role="group" aria-label="Adicionar ao calendário">
      <a href={links.google} {...web}><Icon name="google" className="me-2" />Google Agenda</a>
      <button type="button" className={className} style={style} onClick={() => downloadIcs(eventName, links.ics())}><Icon name="apple" className="me-2" />Apple</button>
      <a href={links.outlook} {...web}><Icon name="microsoft" className="me-2" />Outlook</a>
    </div>
  );
}
