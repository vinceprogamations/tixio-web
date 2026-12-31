"use client";

import { useEffect, useState } from "react";
import { fetchOrganizer } from "@/lib/organizer";
import { Icon } from "@/components/Icon";

/** Nota média do organizador. Sem avaliações, não mostra nada. */
export function OrganizerRating({ organizerUid }: { organizerUid: string }) {
  const [rating, setRating] = useState<{ average: number; count: number } | null>(null);

  useEffect(() => {
    let current = true;
    fetchOrganizer(organizerUid).then((data) => current && setRating(data?.rating ?? null));
    return () => {
      current = false;
    };
  }, [organizerUid]);

  if (!rating) return null;

  const fullStars = Math.floor(rating.average);
  const hasHalfStar = rating.average % 1 >= 0.5;

  return (
    <div className="d-flex flex-wrap align-items-center gap-2">
      <div className="d-flex align-items-center gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <Icon key={i} name="star" size={16} filled={i < fullStars} style={{ color: "var(--brand)", opacity: i < fullStars || (i === fullStars && hasHalfStar) ? 1 : 0.45 }} />
        ))}
      </div>
      <span className="fw-bold" style={{ color: "var(--brand-text)", fontSize: 16 }}>{rating.average.toFixed(1).replace(".", ",")}</span>
      <span className="text-muted small" style={{ fontSize: 14 }}>({rating.count} {rating.count === 1 ? "avaliação" : "avaliações"})</span>
    </div>
  );
}
