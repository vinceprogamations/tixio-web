"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ApproxPrice } from "./ApproxPrice";
import { Icon } from "@/components/Icon";
import { categoryIcon } from "@/constants";
import { formatEventDate, isEventUpcoming } from "@/utils/dateUtils";
import { formatLocation } from "@/utils/formatLocation";
import { hapticSelection } from "@/utils/haptic";
import { AgeRatingBadge, type AgeRating } from "./AgeRatingBadge";
import { FavoriteButton } from "./FavoriteButton";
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

const LOW_STOCK = 50;

/** O link do título cobre o cartão inteiro; os botões de detalhes e favoritar ficam por cima dele. */
export function EventCard({ event }: EventCardProps) {
  const [imageError, setImageError] = useState(false);
  const [seen, setSeen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  const feePercent = Number(event.feePercent) || 0;
  const price = Number(event.price) || 0;
  const finalPrice = price + price * (feePercent / 100);
  const soldOut = event.tickets <= 0;
  const open = !soldOut && isEventUpcoming(event.date);
  const lowStock = !soldOut && event.tickets <= LOW_STOCK;

  return (
    <article ref={cardRef} className={`card ${styles.card}`} data-seen={seen || undefined}>
      <div className={styles.image}>
        {!imageError && event.imageUrl ? (
          <Image
            src={event.imageUrl}
            alt=""
            fill
            sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 300px"
            style={{ objectFit: "cover" }}
            onError={() => setImageError(true)}
          />
        ) : (
          <span className={styles.fallback}><Icon name="calendar-days" size={32} /></span>
        )}
        {event.category && (
          <span className={styles.category}>
            <Icon name={categoryIcon(event.category)} size={16} />
            {event.category}
          </span>
        )}
      </div>

      <div className={styles.body}>
        <p className={styles.date}>{formatEventDate(event.date, { weekday: "short", day: "2-digit", month: "short" })}</p>
        <h3 className={styles.title}>
          <Link href={`/evento/${event.id}`} className={styles.link} onClick={() => hapticSelection()}>
            {event.eventName || "Evento"}
          </Link>
        </h3>
        <p className={styles.location} title={event.location}>
          <Icon name="map-pin" size={16} />
          <span>{formatLocation(event.location)}</span>
        </p>

        <div className={styles.footer}>
          <p className={styles.price}>
            {finalPrice > 0 ? finalPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "Grátis"}
            {finalPrice > 0 && feePercent > 0 && <small>taxas inclusas</small>}
            <ApproxPrice value={finalPrice} />
          </p>
          {open && (
            <p className={`${styles.left} ${lowStock ? styles.low : ""}`}>
              {event.tickets} {event.tickets === 1 ? "ingresso restante" : "ingressos restantes"}
            </p>
          )}
        </div>

        {open ? (
          <Link
            href={`/evento/${event.id}`}
            className={`btn btn-brand ${styles.buy}`}
            onClick={() => hapticSelection()}
            aria-label={`Ver detalhes: ${event.eventName || "Evento"}`}
          >
            Ver detalhes
            <Icon name="arrow-right" size={18} className="tx-arrow" />
          </Link>
        ) : (
          <span className={`${styles.buy} ${styles.closed}`}>{soldOut ? "Esgotado" : "Encerrado"}</span>
        )}
      </div>

      {event.ageRating && event.ageRating !== "L" && (
        <span className={styles.age}>
          <AgeRatingBadge rating={event.ageRating} position="card" reason={event.ageRatingReason} />
        </span>
      )}
      <span className={styles.favorite}>
        <FavoriteButton eventId={event.id} eventName={event.eventName} />
      </span>
    </article>
  );
}
