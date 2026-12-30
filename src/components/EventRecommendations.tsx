"use client";

import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";
import { EventCard } from "./EventCard";

interface EventRecommendationsProps {
  eventId: string;
  title?: string;
  limit?: number;
}

export function EventRecommendations({ 
  eventId, 
  title = "Você também pode gostar",
  limit = 4 
}: EventRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecommendations = async () => {
      try {
        const response = await fetch(`/api/calculate-similarity?eventId=${eventId}&limit=${limit}`);
        const data = await response.json();

        if (data.success) {
          setRecommendations(data.recommendations || []);
        }
      } catch (err) {
        console.error('Erro ao buscar recomendações:', err);
      } finally {
        setLoading(false);
      }
    };

    if (eventId) {
      fetchRecommendations();
    }
  }, [eventId, limit]);

  if (loading) {
    return (
      <div className="mb-4">
        <h5 className="mb-3 fw-semibold" style={{ fontSize: "1.2rem", color: "var(--text-primary)" }}>
          {title}
        </h5>
        <div className="row g-3">
          {Array.from({ length: limit }).map((_, i) => (
            <div key={i} className="col-md-6 col-lg-3">
              <div className="card border-0 shadow-sm" style={{ borderRadius: "16px" }}>
                <div className="skeleton" style={{ height: "200px", borderRadius: "16px 16px 0 0" }}></div>
                <div className="card-body p-3">
                  <div className="skeleton mb-2" style={{ height: "1rem", width: "80%" }}></div>
                  <div className="skeleton" style={{ height: "0.8rem", width: "60%" }}></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return null;
  }

  return (
    <div className="mb-4">
      <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "var(--text-primary)" }}>
        <Icon name="sparkles" className="me-2" />
        {title}
      </h5>
      <div className="row g-3">
        {recommendations.map((event: any) => (
          <div key={event.id} className="col-md-6 col-lg-3">
            <EventCard event={{
              id: event.id,
              eventName: event.eventName || event.organizerName || "Evento",
              location: event.location || "Local não informado",
              date: event.date || new Date().toISOString(),
              price: event.price || 0,
              tickets: event.tickets || 0,
              capacity: event.capacity,
              imageUrl: event.imageUrl,
              category: event.category,
              description: event.description,
              organizerName: event.organizerName,
              feePercent: event.feePercent,
            }} />
          </div>
        ))}
      </div>
    </div>
  );
}

