"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FavoriteButton } from "./FavoriteButton";
import { AgeRatingBadge } from "./AgeRatingBadge";
import { AgeRating } from "./AgeRatingBadge";
import { useViewTransition } from "@/hooks/useViewTransition";
import { hapticSelection } from "@/utils/haptic";
import { formatLocation } from "@/utils/formatLocation";
import { useDeviceType } from "@/utils/device-detection-client";
import Link from "next/link";
import styles from "./EventCard.module.css";

interface EventCardProps {
  event: {
    id: string;
    eventName?: string;
    location: string;
    date: string;
    price: number;
    tickets: number;
    capacity?: number;
    imageUrl?: string;
    category?: string;
    description?: string;
    organizerName?: string;
    feePercent?: number;
    ageRating?: AgeRating;
    ageRatingReason?: string;
  };
}

export function EventCard({ event }: EventCardProps) {
  const router = useRouter();
  const { navigateWithTransition } = useViewTransition();
  const { isMobile } = useDeviceType();
  const [imageError, setImageError] = useState(false);

  const handleImageError = () => {
    setImageError(true);
  };

  const formatDate = (dateString: string, mobile: boolean) => {
    try {
      const date = new Date(dateString);
      if (mobile) {
        // Mobile: formato compacto "11 Fev • 20:00"
        const day = date.getDate().toString().padStart(2, '0');
        const month = date.toLocaleDateString("pt-BR", { month: "short" });
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${day} ${month} • ${hours}:${minutes}`;
      } else {
        // Desktop: formato completo
        return date.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric"
        });
      }
    } catch {
      return dateString;
    }
  };
  
  // Formatar endereço: simplificado no mobile, completo no desktop
  const formattedLocation = isMobile ? formatLocation(event.location) : event.location;

  const formatPrice = (price: number) => {
    return price.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  };

  // Calcular preço final com taxas (transparência total)
  const calculateFinalPrice = () => {
    const basePrice = event.price;
    const feePercent = event.feePercent || 0;
    const fee = basePrice * (feePercent / 100);
    return basePrice + fee;
  };

  const finalPrice = calculateFinalPrice();
  const hasFee = (event.feePercent || 0) > 0;

  const getAvailableTickets = () => {
    // event.tickets já representa os ingressos disponíveis (restantes)
    // event.capacity é a capacidade total do evento
    return event.tickets;
  };

  const isSoldOut = getAvailableTickets() <= 0;
  const availableTickets = getAvailableTickets();
  const isLowStock = availableTickets > 0 && availableTickets <= 50;

  const handleCardClick = () => {
    if (isSoldOut) return;
    hapticSelection();
    navigateWithTransition(`/evento/${event.id}`);
  };

  // Renderizar card base (imagem, badges, etc)
  const renderImageSection = () => (
    <div className="position-relative">
      <div className={`event-image ${styles.image} ${styles.imageHover}`}>
        {!imageError && event.imageUrl ? (
          <Image
            src={event.imageUrl}
            alt={event.eventName || "Evento"}
            fill
            className="card-img-top"
            style={{ objectFit: "cover" }}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            onError={handleImageError}
            loading="lazy"
            quality={85}
          />
        ) : (
          <div 
            className={`w-100 h-100 d-flex align-items-center justify-content-center ${styles.fallback}`}
          >
            <i className="fas fa-calendar-alt fa-3x"></i>
          </div>
        )}
      </div>

      {/* Badge de categoria */}
      {event.category && (
        <div className="position-absolute" style={{ top: "10px", left: "10px", zIndex: 5 }}>
          <span className={`badge px-2 py-1 ${styles.badgeCategory}`}>
            {event.category}
          </span>
        </div>
      )}

      {/* Badge de classificação indicativa */}
      {event.ageRating && event.ageRating !== "L" && (
        <AgeRatingBadge 
          rating={event.ageRating} 
          position="card"
          reason={event.ageRatingReason}
        />
      )}

      {/* Botão de favorito */}
      <div className="position-absolute" style={{ top: "10px", right: event.ageRating && event.ageRating !== "L" ? "50px" : "10px", zIndex: 5 }}>
        <div onClick={(e) => e.stopPropagation()}>
          <FavoriteButton eventId={event.id} />
        </div>
      </div>

      {/* Badge de esgotado */}
      {isSoldOut && (
        <div className="position-absolute" style={{ bottom: "10px", right: "10px" }}>
          <span className="badge bg-danger px-2 py-1">
            Esgotado
          </span>
        </div>
      )}
    </div>
  );

  // Mobile: Card inteiro clicável (estilo iPhone)
  if (isMobile) {
    return (
      <Link 
        href={isSoldOut ? '#' : `/evento/${event.id}`}
        onClick={(e) => {
          if (isSoldOut) {
            e.preventDefault();
            return;
          }
          e.preventDefault();
          handleCardClick();
        }}
        className={`card event-card h-100 shadow-sm border-0 ${styles.cardRoot} ${styles.clickableCard}`}
        style={{ textDecoration: 'none', color: 'inherit' }}
      >
        {renderImageSection()}
        
        <div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start mb-2">
            <h5 className={`card-title event-card-title mb-0 ${styles.title}`}>
              {event.eventName}
            </h5>
            {!isSoldOut && (
              <i className={`fas fa-chevron-right ${styles.chevron}`}></i>
            )}
          </div>
          
          <div className={`${styles.location} mb-1`}>
            <i className="fas fa-map-marker-alt me-1"></i>
            <span>{formattedLocation}</span>
          </div>
          
          <div className={`${styles.date} mb-3`}>
            <i className="fas fa-calendar me-1"></i>
            <span>{formatDate(event.date, true)}</span>
          </div>

          <div className={`mt-auto d-flex flex-column ${styles.footer}`}>
            {/* Status acima - ocupa toda a largura */}
            <div className={styles.ticketsInfo}>
              {isSoldOut ? (
                <span className={styles.soldOut}>
                  <i className="fas fa-ban me-1"></i>
                  Esgotado
                </span>
              ) : (
                <span className={isLowStock ? styles.lowStock : styles.ticketsAvailable}>
                  {isLowStock && <i className="fas fa-exclamation-circle me-1"></i>}
                  Restam {availableTickets}
                </span>
              )}
            </div>
            {/* Preço abaixo - ocupa toda a largura */}
            <div className={styles.priceContainer}>
              <span className={styles.price}>
                {formatPrice(finalPrice)}
              </span>
            </div>
          </div>
        </div>
      </Link>
    );
  }

  // Desktop: Card tradicional com botão "Ver Detalhes"
  return (
    <div className={`card event-card h-100 shadow-sm border-0 ${styles.cardRoot}`}>
      {renderImageSection()}
      
      <div className="card-body d-flex flex-column">
        <h5 className={`card-title event-card-title mb-2 ${styles.title}`}>
          {event.eventName}
        </h5>
        
        <div className="text-muted mb-2">
          <i className="fas fa-map-marker-alt me-1"></i>
          <small>{formattedLocation}</small>
        </div>
        
        <div className="text-muted mb-3">
          <i className="fas fa-calendar me-1"></i>
          <small>{formatDate(event.date, false)}</small>
        </div>

        <div className="mt-auto">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <div className={`h5 mb-0 ${styles.price}`}>
                {formatPrice(finalPrice)}
                {hasFee && (
                  <small className="text-muted d-block" style={{ fontSize: "0.7rem", fontWeight: "normal" }}>
                    <i className="fas fa-info-circle me-1" title="Preço final já inclui todas as taxas"></i>
                    Preço final (taxas inclusas)
                  </small>
                )}
              </div>
              <small className="text-muted">
                {isSoldOut ? "Esgotado" : `${availableTickets} ingressos restantes`}
              </small>
            </div>
          </div>

          <button
            className={`btn w-100 ${isSoldOut ? 'btn-outline-secondary' : 'btn-brand'}`}
            onClick={() => {
              hapticSelection();
              navigateWithTransition(`/evento/${event.id}`);
            }}
            disabled={isSoldOut}
            aria-label={isSoldOut ? `Evento ${event.eventName} está esgotado` : `Ver detalhes do evento ${event.eventName}`}
          >
            {isSoldOut ? (
              <>
                <i className="fas fa-ban"></i>
                Esgotado
              </>
            ) : (
              <>
                Ver Detalhes
                <i className="fas fa-arrow-right ms-2"></i>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
