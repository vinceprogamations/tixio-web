interface OrganizerSummary {
  photoURL?: string | null;
  rating?: { average: number; count: number } | null;
}

const pending = new Map<string, Promise<OrganizerSummary | null>>();

/** Foto e nota do organizador. Quem pedir ao mesmo tempo recebe a mesma resposta. */
export function fetchOrganizer(uid: string) {
  let request = pending.get(uid);
  if (!request) {
    request = fetch(`/api/organizers/${encodeURIComponent(uid)}/`)
      .then((response) => (response.ok ? response.json() : null))
      .catch((error) => {
        console.error("Erro ao buscar o organizador:", error);
        return null;
      })
      .finally(() => pending.delete(uid));
    pending.set(uid, request);
  }
  return request;
}
