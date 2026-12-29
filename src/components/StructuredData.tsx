"use client";

import { useMemo } from "react";

interface EventStructuredDataProps {
  event: {
    id: string;
    eventName: string;
    description?: string;
    location: string;
    date: string;
    price: number;
    imageUrl?: string;
    organizerName?: string;
    category?: string;
  };
}

export function EventStructuredData({ event }: EventStructuredDataProps) {
  const structuredData = useMemo(() => {
    const eventDate = new Date(event.date);
    const startDate = eventDate.toISOString();
    const endDate = new Date(eventDate.getTime() + 2 * 60 * 60 * 1000).toISOString(); // +2h default

    return {
      "@context": "https://schema.org",
      "@type": "Event",
      "name": event.eventName,
      "description": event.description || `${event.eventName} em ${event.location}`,
      "startDate": startDate,
      "endDate": endDate,
      "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
      "eventStatus": "https://schema.org/EventScheduled",
      "location": {
        "@type": "Place",
        "name": event.location,
        "address": {
          "@type": "PostalAddress",
          "addressLocality": event.location.split(',')[0] || event.location,
        }
      },
      "image": event.imageUrl || undefined,
      "offers": {
        "@type": "Offer",
        "url": typeof window !== 'undefined' ? `${window.location.origin}/evento/${event.id}` : "",
        "price": event.price,
        "priceCurrency": "BRL",
        "availability": "https://schema.org/InStock",
        "validFrom": new Date().toISOString(),
      },
      "organizer": event.organizerName ? {
        "@type": "Organization",
        "name": event.organizerName,
      } : undefined,
      "eventCategory": event.category || "Event",
    };
  }, [event]);

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
    />
  );
}

