"use client";

import { useState } from "react";
import { Icon } from "./Icon";
import { TicketActionsMenu } from "./TicketActionsMenu";
import { categoryIcon } from "@/constants";
import { formatEventDate } from "@/utils/dateUtils";
import styles from "./TicketList.module.css";

interface TicketListProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tickets: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onViewDetails: (ticket: any) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onReview: (ticket: any) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onFeedback: (ticket: any) => void;
}

const STATUS: Record<string, { label: string; className: string }> = {
  active: { label: "Ativo", className: "badge-status-active" },
  soon: { label: "Próximo", className: "badge-status-upcoming" },
  past: { label: "Encerrado", className: "badge-status-ended" },
};

function Thumb({ src, category }: { src?: string; category?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.thumb}>
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <Icon name={categoryIcon(category)} size={24} />
      )}
    </span>
  );
}

export function TicketList({ tickets, onViewDetails, onReview, onFeedback }: TicketListProps) {
  return (
    <ul className={styles.list}>
      {tickets.map((ticket) => {
        const status = STATUS[ticket.__status];
        const name = ticket.event?.eventName || ticket.event?.organizerName || "Evento indisponível";
        return (
          <li key={ticket.id} className={styles.item}>
            <Thumb src={ticket.event?.imageUrl} category={ticket.event?.category} />
            <div className={styles.info}>
              <h3 className={styles.name}>{name}</h3>
              <p className={styles.meta}>
                <span><Icon name="calendar-days" size={14} />{formatEventDate(ticket.event?.date)}</span>
                <span><Icon name="ticket" size={14} />{ticket.quantity} {ticket.quantity === 1 ? "ingresso" : "ingressos"}</span>
                {ticket.event?.location && <span className={styles.place}><Icon name="map-pin" size={14} />{ticket.event.location}</span>}
              </p>
            </div>
            {status && <span className={`badge ${status.className} ${styles.status}`} title={ticket.__tooltip}>{status.label}</span>}
            <div className={styles.actions}>
              <TicketActionsMenu ticket={ticket} onViewDetails={onViewDetails} onReview={onReview} onFeedback={onFeedback} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
