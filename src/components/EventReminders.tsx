"use client";

import React, { useState, useEffect } from "react";

interface EventReminder {
  id: string;
  eventName: string;
  location: string;
  date: Date;
  timeUntil: string;
  type: "tomorrow" | "today" | "soon";
}

interface EventRemindersProps {
  tickets: Array<{
    id: string;
    event?: {
      organizerName?: string;
      eventName?: string;
      location?: string;
      date?: string;
    };
    __eventDate?: Date | null;
    __status?: string;
  }>;
}

export function EventReminders({ tickets }: EventRemindersProps) {
  const [reminders, setReminders] = useState<EventReminder[]>([]);

  useEffect(() => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    const dayAfterTomorrow = new Date(tomorrow);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);

    const upcomingReminders: EventReminder[] = [];

    tickets.forEach(ticket => {
      if (!ticket.__eventDate || ticket.__status === "past") return;

      const eventDate = ticket.__eventDate;
      const eventName = ticket.event?.eventName || ticket.event?.organizerName || "Evento";
      const location = ticket.event?.location || "";

      // Evento hoje
      if (eventDate.toDateString() === now.toDateString()) {
        upcomingReminders.push({
          id: ticket.id,
          eventName,
          location,
          date: eventDate,
          timeUntil: "hoje",
          type: "today"
        });
      }
      // Evento amanhã
      else if (eventDate.toDateString() === tomorrow.toDateString()) {
        upcomingReminders.push({
          id: ticket.id,
          eventName,
          location,
          date: eventDate,
          timeUntil: "amanhã",
          type: "tomorrow"
        });
      }
      // Evento em breve (próximos 3 dias)
      else if (eventDate > now && eventDate <= dayAfterTomorrow) {
        const diffTime = eventDate.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        upcomingReminders.push({
          id: ticket.id,
          eventName,
          location,
          date: eventDate,
          timeUntil: `em ${diffDays} dias`,
          type: "soon"
        });
      }
    });

    setReminders(upcomingReminders);
  }, [tickets]);

  if (reminders.length === 0) {
    return null;
  }

  const getReminderIcon = (type: string) => {
    switch (type) {
      case "today":
        return (
          <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
          </svg>
        );
      case "tomorrow":
        return (
          <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z" />
          </svg>
        );
      case "soon":
        return (
          <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        );
      default:
        return null;
    }
  };

  const getReminderClass = (type: string) => {
    switch (type) {
      case "today":
        return "alert-danger";
      case "tomorrow":
        return "alert-warning";
      case "soon":
        return "alert-info";
      default:
        return "alert-secondary";
    }
  };

  const getReminderMessage = (reminder: EventReminder) => {
    switch (reminder.type) {
      case "today":
        return `🎉 Você tem um evento hoje!`;
      case "tomorrow":
        return `📅 Você tem um evento amanhã!`;
      case "soon":
        return `⏰ Você tem um evento ${reminder.timeUntil}!`;
      default:
        return "Você tem um evento próximo!";
    }
  };

  return (
    <div className="mb-4">
      {reminders.map((reminder, index) => (
        <div key={reminder.id} className={`alert ${getReminderClass(reminder.type)} alert-dismissible fade show slide-in`} role="alert" style={{ animationDelay: `${index * 0.1}s` }}>
          <div className="d-flex align-items-center">
            <div className="me-3">
              {getReminderIcon(reminder.type)}
            </div>
            <div className="flex-grow-1">
              <h6 className="alert-heading mb-1">
                {getReminderMessage(reminder)}
              </h6>
              <p className="mb-1">
                <strong>{reminder.eventName}</strong>
                {reminder.location && (
                  <span className="text-muted"> • {reminder.location}</span>
                )}
              </p>
              <small className="text-muted">
                {reminder.date.toLocaleString("pt-BR", {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </small>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
