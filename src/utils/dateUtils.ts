import { readPreferences } from "@/utils/preferences";
export function parseEventDate(dateString?: string | null): Date | null {
  // O valor vem do banco: um tipo inesperado não pode derrubar a lista inteira
  if (!dateString || typeof dateString !== "string") {
    return null;
  }

  const parts = dateString.split("-");
  if (parts.length < 3) {
    const parsed = new Date(dateString);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  const [yearStr, monthStr, dayStr] = parts;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if ([year, month, day].some((value) => Number.isNaN(value))) {
    return null;
  }

  const localDate = new Date(year, month - 1, day);
  if (isNaN(localDate.getTime())) {
    return null;
  }

  return localDate;
}

export function isEventUpcoming(dateString?: string | null): boolean {
  const eventDate = parseEventDate(dateString);

  if (!eventDate) {
    return true;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return eventDate >= today;
}

/** Formata a data do evento (AAAA-MM-DD) no idioma e formato da pessoa, sem trocar o dia por causa do fuso. */
export function formatEventDate(
  dateString?: string | null,
  options?: Intl.DateTimeFormatOptions
): string {
  const date = parseEventDate(dateString);
  if (!date) return "—";
  const { language, dateFormat } = readPreferences();
  if (options) return date.toLocaleDateString(language, options);
  const [year, month, day] = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0"));
  return dateFormat.replace("YYYY", year).replace("MM", month).replace("DD", day);
}
