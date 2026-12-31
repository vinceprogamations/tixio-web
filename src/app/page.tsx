"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Carousel, type CarouselSlide } from "@/components/Carousel";
import { SmartSearch, useSearchSuggestions } from "@/components/SmartSearch";
import { CategoryPills } from "@/components/CategoryPills";
import { EventCard } from "@/components/EventCard";
import { EventGridSkeleton } from "@/components/EventCardSkeleton";
import { TrustSection } from "@/components/TrustSection";
import { CompanyCTA } from "@/components/CompanyCTA";
import { Footer } from "@/components/Footer";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { isEventUpcoming } from "@/utils/dateUtils";
import { getPopularEvents, pickRecommended } from "@/utils/recommendations";
import { exactEvent } from "@/utils/eventFilters";
import { PREDEFINED_CATEGORIES } from "@/constants";

import { AgeRating } from "@/components/AgeRatingBadge";

interface TixioEvent {
  id: string;
  eventName: string;
  location: string;
  date: string;
  price: number;
  feePercent?: number;
  tickets: number;
  capacity?: number;
  imageUrl?: string;
  category?: string;
  categories?: string[];
  description?: string;
  organizerName?: string;
  ageRating?: AgeRating;
  ageRatingReason?: string;
}

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1920&q=80`;

const HIGHLIGHTS: CarouselSlide[] = [
  {
    id: "1",
    title: "Descubra seu próximo evento inesquecível",
    description: "Busque por shows, esportes, conferências e mais perto de você.",
    imageUrl: photo("photo-1470229722913-7c0e2dbbafd3"),
    ctaText: "Explorar Eventos",
    ctaLink: "/evento",
  },
  {
    id: "2",
    title: "Eventos de Música ao Vivo",
    description: "Os melhores shows e festivais de música do país.",
    imageUrl: photo("photo-1493225457124-a3eb161ffa5f"),
    ctaText: "Ver Shows",
    ctaLink: "/evento?category=Música",
  },
  {
    id: "3",
    title: "Esportes e Atividades",
    description: "Participe de eventos esportivos e atividades físicas.",
    imageUrl: photo("photo-1571019613454-1cb2f99b2d8b"),
    ctaText: "Ver Esportes",
    ctaLink: "/evento?category=Esportes",
  },
];

const plain = (text = "") => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** De segunda a domingo da semana que vem, em AAAA-MM-DD. */
function nextWeek() {
  const day = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + ((8 - date.getDay()) % 7 || 7) + offset);
    return date.toLocaleDateString("sv-SE");
  };
  return { start: day(0), end: day(6) };
}

const categoriesOf = (event: TixioEvent) => event.categories?.length ? event.categories : [event.category ?? ""];

const SHORTCUTS: Array<{ label: string; matches: (event: TixioEvent) => boolean }> = [
  { label: "Pop", matches: (event) => plain([event.eventName, ...categoriesOf(event)].join(" ")).split(/\W+/).includes("pop") },
  { label: "Gratuitos", matches: (event) => !Number(event.price) },
  {
    label: "Próxima semana",
    matches: (event) => {
      const { start, end } = nextWeek();
      const date = event.date.slice(0, 10);
      return date >= start && date <= end;
    },
  },
];

export default function Home() {
  const router = useRouter();
  const [events, setEvents] = useState<TixioEvent[]>([]);
  const [searchable, setSearchable] = useState<TixioEvent[]>([]);
  const [cityEvents, setCityEvents] = useState<TixioEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [userCity, setUserCity] = useState<string | null>(null);
  const [isPersonalized, setIsPersonalized] = useState(false);
  const [hasCity, setHasCity] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [shortcut, setShortcut] = useState<string | null>(null);

  useEffect(() => {
    // FASE 4: Verificar se usuário está logado e buscar recomendações personalizadas
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Usuário logado: buscar perfil e recomendações
        try {
          const userRef = doc(db, "users", user.uid);
          const userSnap = await getDoc(userRef);
          
          if (userSnap.exists()) {
            const userData = userSnap.data();
            setUserName(userData.name || user.displayName || null);
            setUserCity(userData.city || null);
            setHasCity(!!userData.city);
            
            if (userData.type !== 'company' && (userData.interests?.length || userData.city)) {
              const upcoming = (await getPopularEvents(100)).filter((event) => isEventUpcoming(event.date));
              const city = plain((userData.city || '').split(',')[0].trim());
              setIsPersonalized(true);
              setSearchable(upcoming);
              setEvents(pickRecommended(upcoming, userData));
              setCityEvents(city ? upcoming.filter((event) => plain(event.location).includes(city)).slice(0, 8) : []);
              setLoading(false);
              return;
            }
          }
        } catch (error) {
          console.error('Erro ao buscar perfil do usuário:', error);
        }
      }
      
      // Se não estiver logado ou não tiver perfil: buscar eventos populares
      setIsPersonalized(false);
      try {
        // Busca mais do que mostra: a caixa de busca sugere todos
        const popular = await getPopularEvents(100);
        const upcoming = popular.filter((event) => isEventUpcoming(event.date));
        setEvents(upcoming);
        setSearchable(upcoming);
      } catch (error) {
        console.error('Erro ao buscar eventos:', error);
        setFailed(true);
      }
      setLoading(false);
    });

    return () => unsubAuth();
  }, []);

  const suggestions = useSearchSuggestions(searchable);

  const handleSearch = (query: string) => {
    const event = exactEvent(searchable, query);
    if (event) router.push(`/evento/${event.id}`);
    else if (query) router.push(`/evento?search=${encodeURIComponent(query)}`);
  };

  const filtering = categories.length > 0 || shortcut !== null;
  const activeShortcut = SHORTCUTS.find((item) => item.label === shortcut);
  // Sem filtro, mostra os recomendados; com filtro, procura em todos
  const shown = (filtering ? searchable : events)
    .filter((event) => categories.length === 0 || categories.some((category) => categoriesOf(event).some((own) => plain(own) === plain(category))))
    .filter((event) => !activeShortcut || activeShortcut.matches(event))
    .slice(0, 8);

  const clearFilters = () => {
    setCategories([]);
    setShortcut(null);
  };

  return (
    <div style={{ background: "var(--background-off-white)" }}>
      <Carousel data={HIGHLIGHTS} />

      <section className="container py-4" style={{ maxWidth: 1200 }}>
        <SmartSearch placeholder="Busque por evento, cidade ou categoria" onSearch={handleSearch} suggestions={suggestions} />
        <div className="chip-group mt-3" role="group" aria-label="Atalhos de busca">
          {SHORTCUTS.map(({ label }) => (
            <button
              key={label}
              type="button"
              className={`chip ${shortcut === label ? "active" : ""}`}
              aria-pressed={shortcut === label}
              onClick={() => setShortcut(shortcut === label ? null : label)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="container pb-5" style={{ maxWidth: 1200 }}>
        <div className="d-flex align-items-end justify-content-between gap-3 mb-3">
          <div>
            <h2 className="tx-heading">
              {isPersonalized && userName ? `Recomendado para você, ${userName.split(" ")[0]}!` : "Eventos em Destaque"}
            </h2>
            {isPersonalized && <p className="text-muted mb-0">Eventos selecionados especialmente para você com base nos seus interesses</p>}
          </div>
        </div>

        <div className="mb-3">
          <CategoryPills
            categories={PREDEFINED_CATEGORIES}
            selectedCategories={categories}
            onCategoryToggle={(category) =>
              setCategories((current) => (current.includes(category) ? current.filter((c) => c !== category) : [...current, category]))
            }
          />
        </div>

        {loading ? (
          <EventGridSkeleton />
        ) : failed ? (
          <EmptyState icon="circle-alert" title="Não conseguimos carregar os eventos" text="Verifique sua conexão e tente de novo.">
            <button className="btn btn-brand" onClick={() => window.location.reload()}>Tentar de novo</button>
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState icon="calendar-days" title={shortcut === "Gratuitos" ? "Nenhum evento gratuito no momento" : "Nenhum evento encontrado"} text="Tente ajustar os filtros ou explore todas as categorias.">
            {filtering
              ? <button className="btn btn-brand" onClick={clearFilters}>Ver Todos os Eventos</button>
              : <Link href="/evento" className="btn btn-brand">Ver Todos os Eventos</Link>}
          </EmptyState>
        ) : (
          <>
            <div className="events-grid">
              {shown.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
            <div className="text-center mt-4">
              <Link href="/evento" className="btn btn-secondary btn-lg gap-2">
                Ver Todos os Eventos
                <Icon name="arrow-right" size={18} className="tx-arrow" />
              </Link>
            </div>
          </>
        )}

        {hasCity && cityEvents.length > 0 && (
          <div className="mt-5">
            <h2 className="tx-heading mb-1">Acontece em {userCity}</h2>
            <p className="text-muted mb-3">Eventos imperdíveis perto de você</p>
            <div className="events-grid">
              {cityEvents.map((event) => <EventCard key={event.id} event={event} />)}
            </div>
          </div>
        )}
      </section>

      <TrustSection />
      <CompanyCTA />
      <Footer />
    </div>
  );
}
