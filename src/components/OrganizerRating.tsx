"use client";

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
    <div className="d-flex align-items-center gap-2 p-2 rounded" style={{ 
      background: "linear-gradient(135deg, rgba(255, 122, 0, 0.1) 0%, rgba(255, 193, 7, 0.1) 100%)",
      border: "1px solid rgba(255, 122, 0, 0.2)"
    }}>
      <div className="d-flex align-items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <i
            key={i}
            className={`fas fa-star ${i < fullStars ? 'text-warning' : i === fullStars && hasHalfStar ? 'text-warning' : 'text-muted'}`}
            style={{ 
              fontSize: '1rem',
              opacity: i === fullStars && hasHalfStar ? 0.5 : 1,
              filter: i < fullStars ? 'drop-shadow(0 1px 2px rgba(255,193,7,0.3))' : 'none',
              transition: 'all 0.2s ease'
            }}
          ></i>
        ))}
      </div>
      <span className="fw-bold" style={{ color: "#ff7a00", fontSize: "1.1rem" }}>
        {rating.toFixed(1)}
      </span>
      <span className="text-muted small" style={{ fontSize: "0.85rem" }}>
        ({reviewCount} {reviewCount === 1 ? 'avaliação' : 'avaliações'})
      </span>
    </div>
  );
}

