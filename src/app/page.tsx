"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Carousel } from "@/components/Carousel";
import { SearchBox } from "@/components/SearchBox";
import { CategoryPills } from "@/components/CategoryPills";
import { EventCard } from "@/components/EventCard";
import { EventCardSkeleton } from "@/components/EventCardSkeleton";
import { TrustSection } from "@/components/TrustSection";
import { CompanyCTA } from "@/components/CompanyCTA";
import { Footer } from "@/components/Footer";
import { Skeleton } from "@/components/Skeleton";
import { auth, db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, limit, doc, getDoc, getDocs, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { isEventUpcoming } from "@/utils/dateUtils";
import { getRecommendedEvents, getPopularEvents } from "@/utils/recommendations";
import { PREDEFINED_CATEGORIES } from "@/constants";

interface CarouselSlide {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
}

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
  description?: string;
  organizerName?: string;
  ageRating?: AgeRating;
  ageRatingReason?: string;
}


export default function Home() {
  const router = useRouter();
  const [carouselData, setCarouselData] = useState<CarouselSlide[]>([]);
  const [events, setEvents] = useState<TixioEvent[]>([]);
  const [cityEvents, setCityEvents] = useState<TixioEvent[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState<string | null>(null);
  const [userCity, setUserCity] = useState<string | null>(null);
  const [isPersonalized, setIsPersonalized] = useState(false);
  const [hasCity, setHasCity] = useState(false);

  // Carousel data - Imagens de alta qualidade otimizadas
  const defaultCarouselData: CarouselSlide[] = [
    {
      id: "1",
      title: "Descubra seu próximo evento inesquecível",
      description: "Busque por shows, esportes, conferências e mais perto de você.",
      // Alta qualidade: w=3840 (4K), q=100 (qualidade máxima), auto=format (formato otimizado)
      imageUrl: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?ixlib=rb-4.0.3&auto=format&fit=crop&w=3840&q=100",
      ctaText: "Explorar Eventos",
      ctaLink: "/evento"
    },
    {
      id: "2", 
      title: "Eventos de Música ao Vivo",
      description: "Os melhores shows e festivais de música do país.",
      imageUrl: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?ixlib=rb-4.0.3&auto=format&fit=crop&w=3840&q=100",
      ctaText: "Ver Shows",
      ctaLink: "/evento?category=Música"
    },
    {
      id: "3",
      title: "Esportes e Atividades",
      description: "Participe de eventos esportivos e atividades físicas.",
      imageUrl: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&auto=format&fit=crop&w=3840&q=100",
      ctaText: "Ver Esportes",
      ctaLink: "/evento?category=Esportes"
    }
  ];

  useEffect(() => {
    setCarouselData(defaultCarouselData);
    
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
            
            // Verificar se tem perfil completo (interesses ou cidade)
            if (userData.status === 'member' && (userData.interests || userData.city)) {
              setIsPersonalized(true);
              
              // Buscar recomendações por interesses
              if (userData.interests && userData.interests.length > 0) {
                const recommended = await getRecommendedEvents({
                  interests: userData.interests || [],
                  city: userData.city || '',
                });
                const upcomingRecommended = recommended.filter((event) => isEventUpcoming(event.date));
                setEvents(upcomingRecommended.map(e => ({ ...e, tickets: e.tickets || 0 })));
              } else {
                // Se não tiver interesses, buscar eventos populares
                const popular = await getPopularEvents(8);
                const upcomingPopular = popular.filter((event) => isEventUpcoming(event.date));
                setEvents(upcomingPopular.map(e => ({ ...e, tickets: e.tickets || 0 })));
              }
              
              // Buscar eventos na cidade do usuário (se tiver cidade)
              if (userData.city) {
                try {
                  // Buscar eventos populares e filtrar por cidade (mais eficiente)
                  const popular = await getPopularEvents(30);
                  const cityFiltered = popular
                    .filter((event) => {
                      // Verificar se a cidade está no location (case-insensitive)
                      const locationLower = event.location.toLowerCase();
                      const cityLower = userData.city.toLowerCase();
                      return locationLower.includes(cityLower) || cityLower.includes(locationLower.split(',')[0].trim());
                    })
                    .filter((event) => isEventUpcoming(event.date))
                    .slice(0, 8)
                    .map(e => ({ ...e, tickets: e.tickets || 0 }));
                  setCityEvents(cityFiltered);
                } catch (error) {
                  console.error('Erro ao buscar eventos da cidade:', error);
                  setCityEvents([]);
                }
              }
              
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
      const popular = await getPopularEvents(8);
      const upcomingPopular = popular.filter((event) => isEventUpcoming(event.date));
      setEvents(upcomingPopular.map(e => ({ ...e, tickets: e.tickets || 0 })));
      setLoading(false);
    });

    return () => unsubAuth();
  }, []);

  const handleSearch = (query: string) => {
    if (query.trim()) {
      router.push(`/evento?search=${encodeURIComponent(query)}`);
    }
  };

  const handleCategoryToggle = (category: string) => {
    setSelectedCategories(prev => 
      prev.includes(category) 
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const filteredEvents = events.filter(event => {
    if (selectedCategories.length === 0) return true;
    return selectedCategories.some(cat => 
      event.category?.toLowerCase().includes(cat.toLowerCase())
    );
  });

  if (loading) {
    return (
      <div className="min-vh-100" style={{ background: "#fff7ef", padding: "2rem 1rem" }}>
        <div className="container">
          <div className="row mb-4">
            <div className="col-12">
              <Skeleton width="300px" height="3rem" className="mb-3" />
              <Skeleton width="200px" height="1.5rem" />
            </div>
          </div>
          <div className="row g-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="col-12 col-md-6 col-lg-4">
                <EventCardSkeleton />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh" }}>
      {/* Hero Section with Carousel */}
      <section style={{ position: "relative" }}>
        <Carousel data={carouselData} />
      </section>
      
      {/* Search Box - Integrada ao layout (não flutuante) */}
      <section className="container py-3" style={{ maxWidth: 1200 }}>
        <SearchBox 
          placeholder="Buscar eventos, locais ou categorias..."
          onSearch={handleSearch}
        />
      </section>

      {/* Events Section */}
      <section className="container py-4 py-md-5" style={{ maxWidth: 1200, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <div className="row">
          <div className="col-12">
            <h2 className="section-heading mb-3 mb-md-4" style={{ color: 'var(--text-primary)', fontSize: 'clamp(1.25rem, 5vw, 1.5rem)' }}>
              {isPersonalized && userName 
                ? `Recomendado para você, ${userName.split(' ')[0]}!` 
                : "Eventos em Destaque"}
            </h2>
            {isPersonalized && (
              <p className="text-muted mb-3">
                <i className="fas fa-magic me-2"></i>
                Eventos selecionados especialmente para você com base nos seus interesses
              </p>
            )}
            
            {/* Category Pills */}
            <CategoryPills
              categories={PREDEFINED_CATEGORIES}
              selectedCategories={selectedCategories}
              onCategoryToggle={handleCategoryToggle}
            />
            
            {/* Events Grid */}
            <div className="events-grid mt-4">
              {filteredEvents.length === 0 ? (
                <div className="col-12">
                  <div className="empty-state text-center py-5">
                    <i className="fas fa-calendar-alt fa-3x mb-3" style={{ color: 'var(--primary-orange)' }}></i>
                    <h5 style={{ color: 'var(--text-primary)' }}>Nenhum evento encontrado</h5>
                    <p className="text-muted">Tente ajustar os filtros ou explore todas as categorias</p>
                    <button 
                      className="btn btn-brand"
                      onClick={() => setSelectedCategories([])}
                    >
                      Ver Todos os Eventos
                    </button>
                  </div>
                </div>
              ) : (
                filteredEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))
              )}
            </div>
            
            {/* View All Events Button */}
            {filteredEvents.length > 0 && (
              <div className="text-center mt-4">
                <button 
                  className="btn btn-secondary-brand"
                  onClick={() => router.push('/evento')}
                >
                  Ver Todos os Eventos
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Seção de Eventos na Cidade do Usuário */}
        {hasCity && cityEvents.length > 0 && (
          <div className="row mt-4 mt-md-5">
            <div className="col-12">
              <h2 className="section-heading mb-3 mb-md-4" style={{ color: 'var(--text-primary)', fontSize: 'clamp(1.25rem, 5vw, 1.5rem)' }}>
                <i className="fas fa-map-marker-alt me-2" style={{ color: "#ff7a00" }}></i>
                Acontecer em {userCity}
              </h2>
              <p className="text-muted mb-3">
                Eventos imperdíveis perto de você
              </p>
              <div className="events-grid">
                {cityEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Trust Section */}
      <TrustSection />

      {/* Company CTA Section */}
      <CompanyCTA />

      {/* Footer */}
      <Footer />
    </div>
  );
}
