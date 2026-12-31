"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocsFromServer } from "firebase/firestore";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { EventCard } from "@/components/EventCard";
import { EventGridSkeleton } from "@/components/EventCardSkeleton";
import { Icon } from "@/components/Icon";
import { LoadError } from "@/components/LoadError";
import { ReviewList } from "@/components/ReviewList";
import { Skeleton } from "@/components/Skeleton";
import { isEventUpcoming } from "@/utils/dateUtils";

export default function OrganizerProfilePage() {
  const params = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [organizerData, setOrganizerData] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        // Buscar dados do organizador
        const response = await fetch(`/api/organizers/${encodeURIComponent(params.id)}/?reviews=1`);
        if (response.status === 404) {
          setLoading(false);
          return;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setOrganizerData(await response.json());

        // Buscar eventos deste organizador (apenas ativos)
        const eventsQuery = query(
          collection(db, "events"),
          where("organizerUid", "==", params.id)
        );
        const eventsSnap = await getDocsFromServer(eventsQuery);
        
        const eventsList = eventsSnap.docs
          .filter((doc) => doc.data().active !== false && doc.data().draft !== true)
          .map((doc) => ({ id: doc.id, ...doc.data() }));
        
        setEvents(eventsList);
        setLoading(false);
      } catch (err) {
        console.error("Erro ao carregar perfil:", err);
        setFailed(true);
      }
    }

    loadData();
  }, [params.id]);

  if (failed) {
    return <div className="tx-page"><LoadError page title="Não conseguimos carregar o organizador" /></div>;
  }

  if (!loading && !organizerData) {
    return (
      <div className="tx-page">
        <EmptyState page icon="circle-alert" title="Organizador não encontrado" text="Confira o link ou veja a lista de eventos.">
          <Link href="/evento" className="btn btn-brand">Ver todos os eventos</Link>
        </EmptyState>
      </div>
    );
  }

  const upcoming = events.filter((event) => isEventUpcoming(event.date));

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <BackLink href="/evento">Ver todos os eventos</BackLink>
        <div className="card p-4 mb-4">
          <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center gap-3 gap-md-4">
            {loading ? <Skeleton width={96} height={96} style={{ borderRadius: 16, flex: "none" }} /> : <Avatar src={organizerData.photoURL} name={organizerData.name} size={96} />}
            <div className="flex-grow-1" style={{ minWidth: 0 }}>
              {loading ? <><Skeleton width="50%" height={32} className="mb-2" /><Skeleton width="80%" /></> : (
                <>
                  <h1 className="tx-page-title">{organizerData.name || "Organizador"}</h1>
                  {organizerData.description && <p className="text-muted mt-2 mb-0" style={{ maxWidth: "68ch" }}>{organizerData.description}</p>}
                  {organizerData.email && <a className="d-inline-flex align-items-center gap-2 mt-2" href={`mailto:${organizerData.email}`}><Icon name="mail" size={16} />{organizerData.email}</a>}
                </>
              )}
            </div>
          </div>
        </div>

        <h2 className="tx-heading mb-3">Próximos eventos</h2>
        {loading ? (
          <EventGridSkeleton count={4} />
        ) : upcoming.length === 0 ? (
          <EmptyState icon="calendar-x" title="Nenhum evento marcado" text="Este organizador não tem eventos à venda agora.">
            <Link href="/evento" className="btn btn-brand">Ver outros eventos</Link>
          </EmptyState>
        ) : (
          <div className="events-grid">
            {upcoming.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        )}
        {organizerData?.reviews?.length > 0 && (
          <section className="mt-5">
            <h2 className="tx-heading mb-3">O que o público achou</h2>
            <ReviewList reviews={organizerData.reviews} />
          </section>
        )}
      </div>
    </div>
  );
}
