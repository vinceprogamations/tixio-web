"use client";

import { formatEventDate } from "@/utils/dateUtils";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, collection, query, where, onSnapshot } from "firebase/firestore";
import { useUserFavorites, FavoriteButton } from "@/components/FavoriteButton";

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
  organizerName: string;
}

export default function FavoritosPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [events, setEvents] = useState<EventData[]>([]);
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
              organizerName: eventData.organizerName || ""
            });
          }
        } catch (error) {
          console.error("Erro ao buscar evento:", error);
        }
      }
      setEvents(eventsData);
    };

    fetchEvents();
  }, [favorites]);

  if (loading || favoritesLoading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center">
        <div className="text-center text-muted">Carregando favoritos...</div>
      </div>
    );
  }

  return (
    <div className="container py-4" style={{ maxWidth: 1200 }}>
      <div className="d-flex align-items-center mb-4">
        <button className="btn btn-link me-2" onClick={() => router.push("/usuario")}>← Voltar</button>
        <h4 className="m-0">Meus Eventos Favoritos</h4>
      </div>

      {events.length === 0 ? (
        <div className="card border-0 shadow-sm">
          <div className="card-body text-center py-5">
            <svg width="64" height="64" fill="currentColor" className="text-muted mb-3" viewBox="0 0 24 24">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <h5 className="text-muted">Nenhum evento favoritado</h5>
            <p className="text-muted">Explore eventos e adicione aos seus favoritos para vê-los aqui.</p>
            <button className="btn btn-warning" onClick={() => router.push("/evento")}>
              Explorar Eventos
            </button>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {events.map((event) => (
            <div key={event.id} className="col-12 col-md-6 col-lg-4">
              <div className="card h-100 border-0 shadow-sm">
                {event.imageUrl && (
                  <img
                    src={event.imageUrl}
                    className="card-img-top"
                    alt={event.eventName || event.description || "Evento favoritado"}
                    style={{ height: "200px", objectFit: "cover" }}
                  />
                )}
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <span className="badge text-bg-warning">{event.category}</span>
                    <span className={`badge ${event.active ? 'text-bg-success' : 'text-bg-secondary'}`}>
                      {event.active ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>
                  
                  <h6 className="card-title">{event.eventName || event.description || "Evento"}</h6>
                  {event.organizerName && (
                    <p className="text-muted small mb-2">{event.organizerName}</p>
                  )}
                  <p className="text-muted small mb-2">
                    <svg width="16" height="16" fill="currentColor" className="me-1" viewBox="0 0 24 24">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                    </svg>
                    {event.location}
                  </p>
                  
                  <p className="text-muted small mb-2">
                    <svg width="16" height="16" fill="currentColor" className="me-1" viewBox="0 0 24 24">
                      <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z" />
                    </svg>
                    {formatEventDate(event.date)}
                  </p>
                  
                  <div className="mt-auto">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <span className="h5 text-warning mb-0">
                        {event.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    </div>
                    
                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-warning flex-fill"
                        onClick={() => router.push(`/evento/${event.id}`)}
                      >
                        Ver Detalhes
                      </button>
                      <FavoriteButton 
                        eventId={event.id} 
                        eventName={event.eventName || event.description}
                        size="sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
