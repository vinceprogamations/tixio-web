"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";

/** Foto do organizador na página do evento. Até carregar, ou sem foto, ficam as iniciais. */
export function OrganizerAvatar({ organizerUid, name, size }: { organizerUid: string; name: string; size?: number }) {
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/organizers/${encodeURIComponent(organizerUid)}/`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setPhoto(data?.photoURL || null))
      .catch(() => {});
    return () => controller.abort();
  }, [organizerUid]);

  return <Avatar src={photo} name={name} size={size} />;
}
