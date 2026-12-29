"use client";

import React, { useState, useEffect } from "react";
import { collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { SkeletonSuggestions } from "@/components/Skeleton";
import { TruncatedCardText } from "@/components/TruncatedText";
import { isEventUpcoming } from "@/utils/dateUtils";

interface EventSuggestion {
  id: string;
  organizerName: string;
  eventName?: string;
  location: string;
  date: string;
  price: number;
  category?: string;
  description?: string;
  imageUrl?: string;
}

interface EventSuggestionsProps {
  userTickets: Array<{
    event?: {
      category?: string;
      location?: string;
    };
  }>;
}

export function EventSuggestions({ userTickets }: EventSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<EventSuggestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        // Analisar preferências do usuário baseadas nos tickets comprados
        const categories = new Set<string>();
        const locations = new Set<string>();
        
        userTickets.forEach(ticket => {
          if (ticket.event?.category) {
            categories.add(ticket.event.category);
          }
          if (ticket.event?.location) {
            locations.add(ticket.event.location);
          }
        });

        // Buscar eventos similares
        const suggestions: EventSuggestion[] = [];
        
        // Buscar eventos ativos (sem filtros complexos para evitar índices compostos)
        const q = query(
          collection(db, "events"),
          where("active", "==", true),
          limit(20) // Buscar mais eventos e filtrar no cliente
        );
        const snapshot = await getDocs(q);
        
        // Filtrar eventos baseados nas preferências do usuário
        const filteredEvents = snapshot.docs
          .map(doc => {
            const data = doc.data();
            return {
              id: doc.id,
              organizerName: data.organizerName || "",
              eventName: data.eventName,
              location: data.location || "",
              date: data.date || "",
              price: data.price || 0,
              category: data.category,
              description: data.description,
              imageUrl: data.imageUrl,
              createdAt: data.createdAt
            };
          })
          .filter(event => isEventUpcoming(event.date))
          .filter(event => {
            // Filtrar por categoria ou localização
            const matchesCategory = categories.size === 0 || categories.has(event.category);
            const matchesLocation = locations.size === 0 || locations.has(event.location);
            return matchesCategory || matchesLocation;
          })
          .sort((a, b) => {
            // Ordenar por data de criação (mais recentes primeiro)
            const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return bTime - aTime;
          })
          .slice(0, 6); // Limitar a 6 sugestões

        setSuggestions(filteredEvents);
      } catch (error) {
        console.error('Erro ao buscar sugestões:', error);
      } finally {
        setLoading(false);
      }
    };

    if (userTickets.length > 0) {
      fetchSuggestions();
    } else {
      setLoading(false);
    }
  }, [userTickets]);

  if (loading) {
    return <SkeletonSuggestions />;
  }

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className="card border-0 shadow-sm mb-4">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="card-title m-0">
            <svg width="20" height="20" fill="currentColor" className="me-2 text-primary" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            Sugestões para você
          </h6>
          <small className="text-muted">Baseado no seu histórico</small>
        </div>
        <div className="row">
          {suggestions.map((event, index) => (
            <div key={event.id} className="col-md-4 mb-3">
              <div className="card border-0 bg-light h-100 slide-in" style={{ animationDelay: `${index * 0.1}s` }}>
                {event.imageUrl && (
                  <img 
                    src={event.imageUrl} 
                    className="card-img-top" 
                    alt={event.eventName || event.organizerName}
                    style={{ height: '120px', objectFit: 'cover' }}
                  />
                )}
                <div className="card-body d-flex flex-column">
                  <h6 className="card-title">
                    <TruncatedCardText text={event.eventName || event.organizerName} maxLength={20} />
                  </h6>
                  <p className="card-text small text-muted mb-2">
                    <svg width="14" height="14" fill="currentColor" className="me-1" viewBox="0 0 24 24">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                    </svg>
                    <TruncatedCardText text={event.location} maxLength={25} />
                  </p>
                  <p className="card-text small text-muted mb-2">
                    <svg width="14" height="14" fill="currentColor" className="me-1" viewBox="0 0 24 24">
                      <path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z" />
                    </svg>
                    {new Date(event.date).toLocaleDateString("pt-BR")}
                  </p>
                  <div className="mt-auto">
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="fw-bold text-primary">
                        R$ {event.price.toFixed(2)}
                      </span>
                      <button 
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => window.location.href = `/evento/${event.id}`}
                      >
                        Ver evento
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
