"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Icon } from "@/components/Icon";
import { Skeleton } from "@/components/Skeleton";
import { formatEventDate } from "@/utils/dateUtils";
import { AddToCalendar } from "./AddToCalendar";
import { TicketPDFGenerator } from "./TicketPDFGenerator";
import styles from "./TicketDetails.module.css";

interface TicketDetailsProps {
  ticket: {
    id: string;
    eventId: string;
    quantity: number;
    createdAt?: any;
    event?: any;
    code?: string;
    buyerName?: string;
    ticketType?: string | null;
    __eventDate?: Date | null;
    __status?: string;
    __tooltip?: string;
  };
  onClose: () => void;
}

const STATUS: Record<string, { label: string; badge: string }> = {
  active: { label: "Ativo", badge: "badge-status-active" },
  soon: { label: "Próximo", badge: "badge-status-upcoming" },
  past: { label: "Encerrado", badge: "badge-status-ended" },
};

export function TicketDetails({ ticket, onClose }: TicketDetailsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [qrFailed, setQrFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (!ticket.code) return;
    let current = true;
    // Escuro no branco e sem imagem no meio: é o que as câmeras leem mais rápido
    QRCode.toDataURL(ticket.code, { width: 640, margin: 2, errorCorrectionLevel: "M", color: { dark: "#212529", light: "#ffffff" } })
      .then((url) => current && setQrCodeUrl(url))
      .catch((error) => {
        console.error("Erro ao gerar QR code:", error);
        if (current) setQrFailed(true);
      });
    return () => {
      current = false;
    };
  }, [ticket.code]);

  const event = ticket.event;
  const name = event?.eventName || event?.organizerName || "Evento";
  const status = STATUS[ticket.__status || ""];

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="ingresso-titulo"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className={styles.head}>
        <div>
          <h2 id="ingresso-titulo">{name}</h2>
          {status && <span className={`badge ${status.badge}`}>{status.label}</span>}
        </div>
        <button type="button" className={`btn btn-secondary ${styles.close}`} onClick={onClose} aria-label="Fechar">
          <Icon name="x" size={20} />
        </button>
      </div>

      <div className={styles.body}>
        <div style={{ minWidth: 0 }}>
          <dl className={styles.facts}>
            <div><dt>Data</dt><dd>{formatEventDate(event?.date, { weekday: "short", day: "2-digit", month: "long", year: "numeric" })}</dd></div>
            <div><dt>Quantidade</dt><dd>{ticket.quantity} {ticket.quantity === 1 ? "ingresso" : "ingressos"}</dd></div>
            <div className={styles.wide}><dt>Local</dt><dd>{event?.location || "—"}</dd></div>
            {ticket.buyerName && <div><dt>Titular</dt><dd>{ticket.buyerName}</dd></div>}
            {ticket.ticketType && <div><dt>Tipo</dt><dd>{ticket.ticketType}</dd></div>}
            <div className={styles.wide}><dt>Código</dt><dd className={styles.code}>{ticket.code || "—"}</dd></div>
          </dl>

          {ticket.__status !== "past" && event?.date && (
            <>
              <h3 className="h6 fw-semibold mb-2">Guardar na agenda</h3>
              <AddToCalendar eventName={name} date={event.date} location={event.location || ""} description={event.description || ""} />
            </>
          )}
        </div>

        <div className={styles.qr}>
          {qrCodeUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrCodeUrl} alt="QR code do ingresso" />
          ) : ticket.code && !qrFailed ? (
            <Skeleton height="auto" style={{ aspectRatio: "1", borderRadius: 12 }} />
          ) : (
            <div className={styles.qrEmpty}>QR code indisponível. Use o código do ingresso na entrada.</div>
          )}
          <p className="text-muted mb-0">Mostre este QR code na entrada</p>
          <TicketPDFGenerator ticket={ticket} />
          {qrCodeUrl && (
            <a className="btn btn-link" href={qrCodeUrl} download={`ingresso-${ticket.code}.png`}>Baixar só o QR code</a>
          )}
        </div>
      </div>
    </dialog>
  );
}
