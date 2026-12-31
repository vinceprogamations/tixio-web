"use client";

import { useEffect, useState } from "react";
import { fetchOrganizer } from "@/lib/organizer";
import { Avatar } from "@/components/Avatar";

/** Foto do organizador na página do evento. Até carregar, ou sem foto, ficam as iniciais. */
export function OrganizerAvatar({ organizerUid, name, size }: { organizerUid: string; name: string; size?: number }) {
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchOrganizer(organizerUid).then((data) => current && setPhoto(data?.photoURL || null));
    return () => {
      current = false;
    };
  }, [organizerUid]);

  return <Avatar src={photo} name={name} size={size} />;
}
