"use client";

import { Icon } from "@/components/Icon";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";

interface OrganizerRatingProps {
  organizerUid: string;
}

export function OrganizerRating({ organizerUid }: OrganizerRatingProps) {
  const [rating, setRating] = useState<number | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRating() {
      try {
        const q = query(
          collection(db, "reviews"),
          where("organizerUid", "==", organizerUid)
        );
        const snap = await getDocs(q);
        
        if (snap.empty) {
          setRating(null);
          setReviewCount(0);
          setLoading(false);
          return;
        }

        const reviews = snap.docs.map(doc => doc.data());
        const totalRating = reviews.reduce((sum, review) => sum + (review.rating || 0), 0);
        const average = totalRating / reviews.length;
        
        setRating(average);
        setReviewCount(reviews.length);
      } catch (err) {
        console.error("Erro ao buscar avaliações:", err);
        setRating(null);
      } finally {
        setLoading(false);
      }
    }

    if (organizerUid) {
      fetchRating();
    }
  }, [organizerUid]);

  if (loading) {
    return null;
  }

  if (rating === null || reviewCount === 0) {
    return null;
  }

  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;

  return (
    <div className="d-flex flex-wrap align-items-center gap-2">
      <div className="d-flex align-items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <Icon
            key={i}
            name="star"
            size={16}
            filled={i < fullStars}
            style={{ color: "var(--brand)", opacity: i < fullStars || (i === fullStars && hasHalfStar) ? 1 : 0.45 }}
          />
        ))}
      </div>
      <span className="fw-bold" style={{ color: "var(--brand-text)", fontSize: 16 }}>
        {rating.toFixed(1)}
      </span>
      <span className="text-muted small" style={{ fontSize: 14 }}>
        ({reviewCount} {reviewCount === 1 ? 'avaliação' : 'avaliações'})
      </span>
    </div>
  );
}

