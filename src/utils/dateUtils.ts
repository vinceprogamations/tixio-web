export function parseEventDate(dateString?: string | null): Date | null {
  if (!dateString) {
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

