"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import Link from "next/link";
import { EventCard } from "@/components/EventCard";

export default function OrganizerProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [organizerData, setOrganizerData] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        // Buscar dados do organizador
        const organizerRef = doc(db, "users", params.id);
        const organizerSnap = await getDoc(organizerRef);
        
        if (!organizerSnap.exists()) {
          setError("Organizador não encontrado");
          setLoading(false);
          return;
        }

        const data = organizerSnap.data();
        if (data.type !== "company") {
          setError("Este perfil não é de um organizador de eventos");
          setLoading(false);
          return;
        }

        setOrganizerData(data);

        // Buscar eventos deste organizador (apenas ativos)
        const eventsQuery = query(
          collection(db, "events"),
          where("organizerUid", "==", params.id)
        );
        const eventsSnap = await getDocs(eventsQuery);
        
        const eventsList = eventsSnap.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter((event: any) => event.active !== false); // Filtrar apenas eventos ativos
        
        setEvents(eventsList);
        setLoading(false);
      } catch (err: any) {
        console.error("Erro ao carregar perfil:", err);
        setError(err?.message || "Erro ao carregar perfil do organizador");
        setLoading(false);
      }
    }

    loadData();
  }, [params.id]);

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef", paddingTop: "100px" }}>
        <div className="d-flex align-items-center gap-2 text-muted">
          <span className="me-2">Carregando...</span>
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      </div>
    );
  }

  if (error || !organizerData) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef", paddingTop: "100px" }}>
        <div className="text-center">
          <div className="text-danger mb-3">
            <i className="fas fa-exclamation-triangle fa-3x"></i>
          </div>
          <h5 className="text-danger mb-3">{error || "Organizador não encontrado"}</h5>
          <button className="btn btn-brand" onClick={() => router.push("/evento")}>
            Voltar aos Eventos
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100" style={{ background: "#fff7ef", paddingTop: "100px", paddingBottom: "50px" }}>
      <div className="container" style={{ maxWidth: 1200 }}>
        <div className="mb-4">
          <button 
            className="btn btn-link text-decoration-none p-0 mb-2 d-inline-flex align-items-center" 
            onClick={() => router.push("/evento")}
            style={{ 
              color: "#ff7a00",
              fontWeight: "500",
              transition: "all 0.2s ease"
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "#e96e00";
              e.currentTarget.style.transform = "translateX(-4px)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "#ff7a00";
              e.currentTarget.style.transform = "translateX(0)";
            }}
          >
            <i className="fas fa-arrow-left me-2"></i>
            Voltar aos Eventos
          </button>
        </div>

        {/* Perfil do Organizador */}
        <div className="card shadow-sm border-0 mb-4 fade-in" style={{ 
          borderTop: "4px solid #ff7a00",
          borderRadius: "12px",
          overflow: "hidden"
        }}>
          <div className="card-body p-5">
            <div className="d-flex align-items-center gap-4 flex-wrap">
              <div className="position-relative">
                <img
                  src={organizerData.photoURL || "https://via.placeholder.com/120x120.png?text=Logo"}
                  alt={organizerData.name || "Organizador"}
                  width={140}
                  height={140}
                  className="rounded-circle shadow"
                  style={{ 
                    objectFit: 'cover', 
                    border: '4px solid #fff',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }}
                />
              </div>
              <div className="flex-grow-1">
                <h2 className="mb-3 fw-bold" style={{ color: "#343a40" }}>
                  <i className="fas fa-building me-2" style={{ color: "#ff7a00" }}></i>
                  {organizerData.name || "Organizador"}
                </h2>
                {organizerData.description && (
                  <p className="text-muted mb-0 fs-6" style={{ maxWidth: "700px", lineHeight: "1.6" }}>
                    {organizerData.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Outros Eventos */}
        <div className="mb-4 fade-in" style={{ animationDelay: '0.2s' }}>
          <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
            <h4 className="section-heading mb-0">
              <i className="fas fa-calendar-alt me-2" style={{ color: "#ff7a00" }}></i>
              Outros Eventos deste Organizador
            </h4>
            {events.length > 0 && (
              <span className="badge bg-warning text-dark px-3 py-2 fw-semibold" style={{ fontSize: "0.9rem" }}>
                <i className="fas fa-calendar-check me-1"></i>
                {events.length} {events.length === 1 ? 'evento' : 'eventos'} disponível{events.length !== 1 ? 'eis' : ''}
              </span>
            )}
          </div>
          
          {events.length === 0 ? (
            <div className="card border-0 shadow-sm" style={{ borderRadius: "12px" }}>
              <div className="card-body text-center py-5">
                <div className="mb-3" style={{ opacity: 0.5 }}>
                  <i className="fas fa-calendar-times fa-4x text-muted"></i>
                </div>
                <h5 className="text-muted mb-2">Nenhum evento ativo no momento</h5>
                <p className="text-muted small mb-0">Este organizador ainda não possui eventos disponíveis.</p>
              </div>
            </div>
          ) : (
            <div className="row g-4">
              {events.map((event) => (
                <div key={event.id} className="col-12 col-md-6 col-lg-4">
                  <EventCard event={event} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

