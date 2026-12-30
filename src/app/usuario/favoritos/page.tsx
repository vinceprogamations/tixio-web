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
import { doc, getDoc, collection, query, where, onSnapshot } from "firebase/firestore";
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
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [events, setEvents] = useState<EventData[]>([]);
  const [eventsReady, setEventsReady] = useState(false);
  const { favorites, loading: favoritesLoading } = useUserFavorites();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      
      // Verificar se é empresa e redirecionar para dashboard
      try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          if (userData.type === "company") {
            router.replace("/dashboard");
            return;
          }
        }
      } catch (err) {
        console.error("Erro ao verificar tipo de usuário:", err);
      }
      
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [router]);

  // Buscar dados dos eventos favoritados
  useEffect(() => {
    if (favorites.length === 0) {
      setEvents([]);
      setEventsReady(!favoritesLoading);
      return;
    }

    const eventIds = favorites.map(fav => fav.eventId);
    const eventsData: EventData[] = [];

    const fetchEvents = async () => {
      for (const eventId of eventIds) {
        try {
          const eventDoc = await getDoc(doc(db, "events", eventId));
          if (eventDoc.exists()) {
            const eventData = eventDoc.data();
            eventsData.push({
              id: eventDoc.id,
              eventName: eventData.eventName || "",
              description: eventData.description || "",
              location: eventData.location || "",
              date: eventData.date || "",
              price: eventData.price || 0,
              category: eventData.category || "",
              imageUrl: eventData.imageUrl || "",
              active: eventData.active !== false,
              tickets: Number(eventData.tickets) || 0,
              feePercent: Number(eventData.feePercent) || 0,
              ageRating: eventData.ageRating,
              organizerName: eventData.organizerName || ""
            });
          }
        } catch (error) {
          console.error("Erro ao buscar evento:", error);
        }
      }
      setEvents(eventsData);
      setEventsReady(true);
    };

    fetchEvents();
  }, [favorites, favoritesLoading]);

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <BackLink href="/usuario">Voltar aos meus ingressos</BackLink>
        <h1 className="tx-page-title mb-4">Favoritos</h1>
        {loading || favoritesLoading || !eventsReady ? (
          <EventGridSkeleton count={4} />
        ) : events.length === 0 ? (
          <EmptyState icon="heart" title="Você ainda não tem favoritos" text="Toque no coração de um evento para guardá-lo aqui.">
            <Link href="/evento" className="btn btn-brand">Explorar eventos</Link>
          </EmptyState>
        ) : (
          <div className="events-grid">
            {events.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        )}
      </div>
    </div>
  );
}
