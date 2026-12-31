import { parseEventDate } from "@/utils/dateUtils";

interface CalendarInput {
  name: string;
  date: string;
  location: string;
  description?: string;
}

const isoDay = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
const icsText = (text: string) => text.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/**
 * Links de agenda de um evento. O cadastro guarda só o dia, sem horário, então ele entra como dia inteiro.
 * Devolve null quando a data não é válida.
 */
export function calendarEvent({ name, date, location, description = "" }: CalendarInput) {
  const day = parseEventDate(date);
  if (!day) return null;
  const start = isoDay(day);
  const end = isoDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)); // o fim não faz parte do evento
  const compact = (value: string) => value.replace(/-/g, "");
  const [title, place, details] = [name, location, description].map(encodeURIComponent);

  return {
    google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${compact(start)}/${compact(end)}&details=${details}&location=${place}`,
    outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${title}&startdt=${start}&enddt=${end}&allday=true&location=${place}&body=${details}`,
    /** Arquivo .ics; com lembrete, a agenda avisa às 9h da véspera. */
    ics: ({ reminder = false } = {}) =>
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Tixio//Eventos//PT",
        "BEGIN:VEVENT",
        `UID:${compact(start)}-${encodeURIComponent(name)}@tixio`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`,
        `DTSTART;VALUE=DATE:${compact(start)}`,
        `DTEND;VALUE=DATE:${compact(end)}`,
        `SUMMARY:${icsText(name)}`,
        `DESCRIPTION:${icsText(description)}`,
        `LOCATION:${icsText(location)}`,
        ...(reminder ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(name)}`, "TRIGGER:-PT15H", "END:VALARM"] : []),
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n"),
  };
}

export function downloadIcs(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, "_")}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
