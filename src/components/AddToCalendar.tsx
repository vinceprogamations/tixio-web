"use client";

import { Icon } from "@/components/Icon";
interface AddToCalendarProps {
  eventName: string;
  date: string;
  location: string;
  description?: string;
  startTime?: string; // HH:mm format
  duration?: number; // minutes, default 2 hours
  compact?: boolean; // Versão compacta para tabelas
}

export function AddToCalendar({ 
  eventName, 
  date, 
  location, 
  description = "",
  startTime = "18:00",
  duration = 120,
  compact = false
}: AddToCalendarProps) {
  
  // Formatar data no formato necessário para os calendários
  const formatDateForCalendar = (dateStr: string, timeStr: string = "18:00") => {
    const date = parseEventDate(dateStr) ?? new Date();
    const [hours, minutes] = timeStr.split(':');
    date.setHours(parseInt(hours), parseInt(minutes), 0);
    return date;
  };

  const startDate = formatDateForCalendar(date, startTime);
  const endDate = new Date(startDate.getTime() + duration * 60000);

  // Formatar datas para ISO 8601
  const formatISO = (d: Date) => {
    return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  const startISO = formatISO(startDate);
  const endISO = formatISO(endDate);

  // Google Agenda
  const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventName)}&dates=${startISO}/${endISO}&details=${encodeURIComponent(description)}&location=${encodeURIComponent(location)}`;

  // Outlook Calendar
  const outlookCalendarUrl = `https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent(eventName)}&startdt=${startDate.toISOString()}&enddt=${endDate.toISOString()}&location=${encodeURIComponent(location)}&body=${encodeURIComponent(description)}`;

  // Apple Calendar (arquivo .ics)
  const generateICS = () => {
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Tixio//Event Calendar//PT',
      'BEGIN:VEVENT',
      `DTSTART:${startISO.replace(/Z$/, '')}`,
      `DTEND:${endISO.replace(/Z$/, '')}`,
      `SUMMARY:${eventName}`,
      `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
      `LOCATION:${location}`,
      'STATUS:CONFIRMED',
      'SEQUENCE:0',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${eventName.replace(/[^a-z0-9]/gi, '_')}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (compact) {
    return (
      <div className="dropdown">
        <button
          className="btn btn-sm btn-outline-secondary dropdown-toggle"
          type="button"
          data-bs-toggle="dropdown"
          aria-expanded="false"
          title="Adicionar ao calendário">
          <Icon name="calendar-plus" />
        </button>
        <ul className="dropdown-menu dropdown-menu-end shadow" style={{ 
          borderRadius: "8px",
          border: "none",
          padding: "0.5rem"
        }}>
          <li>
            <a
              className="dropdown-item d-flex align-items-center"
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ 
                borderRadius: "8px",
                transition: "all 0.2s ease"
              }}
            >
              <Icon name="google" className="me-2 text-danger" />
              Google Agenda
            </a>
          </li>
          <li>
            <button
              className="dropdown-item d-flex align-items-center w-100"
              onClick={generateICS}
              style={{ 
                borderRadius: "8px",
                transition: "all 0.2s ease",
                border: "none",
                background: "transparent"
              }}
            >
              <Icon name="apple" className="me-2 text-dark" />
              Apple
            </button>
          </li>
          <li>
            <a
              className="dropdown-item d-flex align-items-center"
              href={outlookCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ 
                borderRadius: "8px",
                transition: "all 0.2s ease"
              }}
            >
              <Icon name="microsoft" className="me-2 text-primary" />
              Outlook
            </a>
          </li>
        </ul>
      </div>
    );
  }

  return (
    <div className="d-flex flex-wrap gap-2">
      <a
        href={googleCalendarUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-sm btn-outline-secondary"
        title="Adicionar ao Google Calendar"
      >
        <Icon name="google" className="me-2" />
        Google Agenda
      </a>
      <button
        onClick={generateICS}
        className="btn btn-sm btn-outline-secondary"
        title="Adicionar ao Apple Calendar">
        <Icon name="apple" className="me-2" />
        Apple
      </button>
      <a
        href={outlookCalendarUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-sm btn-outline-secondary"
        title="Adicionar ao Outlook Calendar"
      >
        <Icon name="microsoft" className="me-2" />
        Outlook
      </a>
    </div>
  );
}
import { parseEventDate } from "@/utils/dateUtils";

