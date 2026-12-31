"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { EventCard } from "@/components/EventCard";
import { EventGridSkeleton } from "@/components/EventCardSkeleton";
import { type AgeRating } from "@/components/AgeRatingBadge";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { LoadError } from "@/components/LoadError";
import { loginUrl } from "@/utils/redirect";
import { useUserFavorites } from "@/components/FavoriteButton";

interface EventData {
  id: string;
  eventName: string;
  description: string;
  location: string;
  date: string;
  price: number;
  category: string;
  imageUrl?: string;
  active: boolean;
  tickets: number;
  feePercent: number;
  ageRating?: AgeRating;
  organizerName: string;
}

export default function FavoritosPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [events, setEvents] = useState<EventData[] | null>(null);
  const [eventsFailed, setEventsFailed] = useState(false);
  const { favorites, loading, failed, retry } = useUserFavorites();

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) return router.replace(loginUrl());
    const account = await getDoc(doc(db, "users", user.uid)).catch(() => null); // a lista tem o próprio aviso de falha
    if (account?.data()?.type === "company") return router.replace("/dashboard");
    setReady(true);
  }), [router]);

  // Buscar dados dos eventos favoritados
  useEffect(() => {
    if (loading) return;
    let current = true;
    Promise.all(favorites.map((favorite) => getDoc(doc(db, "events", favorite.eventId))))
      .then((snaps) => {
        if (!current) return;
        setEventsFailed(false);
        setEvents(snaps.filter((snap) => snap.exists()).map((snap) => {
          const data = snap.data()!;
          return {
            id: snap.id,
            eventName: data.eventName || "",
            description: data.description || "",
            location: data.location || "",
            date: data.date || "",
            price: Number(data.price) || 0,
            category: data.category || "",
            imageUrl: data.imageUrl || "",
            active: data.active !== false,
            tickets: Number(data.tickets) || 0,
            feePercent: Number(data.feePercent) || 0,
            ageRating: data.ageRating,
            organizerName: data.organizerName || "",
          };
        }));
      })
      .catch((error) => {
        console.error("Erro ao buscar os eventos favoritos:", error);
        if (current) setEventsFailed(true);
      });
    return () => {
      current = false;
    };
  }, [favorites, loading]);

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <BackLink href="/usuario">Voltar aos meus ingressos</BackLink>
        <h1 className="tx-page-title mb-4">Favoritos</h1>
        {failed || eventsFailed ? (
          <LoadError title="Não conseguimos carregar seus favoritos" onRetry={retry} />
        ) : !ready || !events ? (
          <EventGridSkeleton count={4} />
        ) : events.length === 0 ? (
          <EmptyState icon="heart" title="Você ainda não tem favoritos" text="Toque no coração de um evento para guardá-lo aqui.">
            <Link href="/evento" className="btn btn-brand">Explorar eventos</Link>
          </EmptyState>
        ) : (
          <>
            <h2 className="visually-hidden">Eventos salvos</h2>
            <div className="events-grid">
              {events.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
