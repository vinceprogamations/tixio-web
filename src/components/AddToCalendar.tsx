"use client";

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

  // Google Calendar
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
          title="Adicionar ao calendário"
          style={{
            borderRadius: "6px",
            borderColor: "#dee2e6",
            transition: "all 0.2s ease"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#ff7a00";
            e.currentTarget.style.color = "#ff7a00";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "#dee2e6";
            e.currentTarget.style.color = "#6c757d";
          }}
        >
          <i className="fas fa-calendar-plus"></i>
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
                borderRadius: "6px",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#f8f9fa";
              }}
            >
              <i className="fab fa-google me-2 text-danger"></i>
              Google Calendar
            </a>
          </li>
          <li>
            <button
              className="dropdown-item d-flex align-items-center w-100"
              onClick={generateICS}
              style={{ 
                borderRadius: "6px",
                transition: "all 0.2s ease",
                border: "none",
                background: "transparent"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#f8f9fa";
              }}
            >
              <i className="fab fa-apple me-2 text-dark"></i>
              Apple Calendar
            </button>
          </li>
          <li>
            <a
              className="dropdown-item d-flex align-items-center"
              href={outlookCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ 
                borderRadius: "6px",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#f8f9fa";
              }}
            >
              <i className="fab fa-microsoft me-2 text-primary"></i>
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
        style={{
          borderRadius: "8px",
          transition: "all 0.2s ease",
          borderColor: "#dee2e6"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "#dc3545";
          e.currentTarget.style.color = "#dc3545";
          e.currentTarget.style.transform = "translateY(-2px)";
          e.currentTarget.style.boxShadow = "0 4px 8px rgba(220,53,69,0.2)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "#dee2e6";
          e.currentTarget.style.color = "#6c757d";
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "none";
        }}
      >
        <i className="fab fa-google me-2"></i>
        Google Calendar
      </a>
      <button
        onClick={generateICS}
        className="btn btn-sm btn-outline-secondary"
        title="Adicionar ao Apple Calendar"
        style={{
          borderRadius: "8px",
          transition: "all 0.2s ease",
          borderColor: "#dee2e6"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "#343a40";
          e.currentTarget.style.color = "#343a40";
          e.currentTarget.style.transform = "translateY(-2px)";
          e.currentTarget.style.boxShadow = "0 4px 8px rgba(0,0,0,0.1)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "#dee2e6";
          e.currentTarget.style.color = "#6c757d";
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "none";
        }}
      >
        <i className="fab fa-apple me-2"></i>
        Apple Calendar
      </button>
      <a
        href={outlookCalendarUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-sm btn-outline-secondary"
        title="Adicionar ao Outlook Calendar"
        style={{
          borderRadius: "8px",
          transition: "all 0.2s ease",
          borderColor: "#dee2e6"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "#0078d4";
          e.currentTarget.style.color = "#0078d4";
          e.currentTarget.style.transform = "translateY(-2px)";
          e.currentTarget.style.boxShadow = "0 4px 8px rgba(0,120,212,0.2)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "#dee2e6";
          e.currentTarget.style.color = "#6c757d";
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "none";
        }}
      >
        <i className="fab fa-microsoft me-2"></i>
        Outlook
      </a>
    </div>
  );
}
import { parseEventDate } from "@/utils/dateUtils";

