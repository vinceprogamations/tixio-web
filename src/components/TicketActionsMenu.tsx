"use client";

import { useState, useRef, useEffect } from "react";
import { TicketDetails } from "./TicketDetails";
import { AddToCalendar } from "./AddToCalendar";
import { EventReview } from "./EventReview";
import { FeedbackForm } from "./FeedbackForm";
import { auth } from "@/lib/firebase";
import { useToast } from "./Toast";

interface TicketActionsMenuProps {
  ticket: {
    id: string;
    eventId: string;
    quantity: number;
    createdAt?: any;
    event?: any;
    code?: string;
    __eventDate?: Date | null;
    __status?: string;
    __tooltip?: string;
  };
  onViewDetails: (ticket: any) => void;
  onReview: (ticket: any) => void;
  onFeedback: (ticket: any) => void;
}

export function TicketActionsMenu({ ticket, onViewDetails, onReview, onFeedback }: TicketActionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { success } = useToast();

  // Fechar menu ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const isPast = ticket.__status === "past";

  // QOL: Copiar código do ingresso
  const handleCopyCode = async () => {
    if (ticket.code) {
      try {
        await navigator.clipboard.writeText(ticket.code);
        success("Código copiado!", "O código do ingresso foi copiado para a área de transferência");
        setIsOpen(false);
      } catch (err) {
        console.error("Erro ao copiar código:", err);
      }
    }
  };

  // QOL: Compartilhar ingresso
  const handleShare = async () => {
    const eventName = ticket.event?.eventName || ticket.event?.organizerName || "Evento";
    const shareText = `Comprei ingressos para ${eventName}! 🎫`;
    const shareUrl = typeof window !== 'undefined' ? window.location.origin + `/evento/${ticket.eventId}` : '';

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Ingresso: ${eventName}`,
          text: shareText,
          url: shareUrl,
        });
        setIsOpen(false);
      } catch (err) {
        // Usuário cancelou ou erro
        console.log("Compartilhamento cancelado");
      }
    } else {
      // Fallback: copiar link
      try {
        await navigator.clipboard.writeText(shareUrl);
        success("Link copiado!", "O link do evento foi copiado para a área de transferência");
        setIsOpen(false);
      } catch (err) {
        console.error("Erro ao copiar link:", err);
      }
    }
  };

  // QOL: Ver informações do evento
  const handleViewEvent = () => {
    if (typeof window !== 'undefined') {
      window.open(`/evento/${ticket.eventId}`, '_blank');
      setIsOpen(false);
    }
  };

  // QOL: Adicionar lembrete (notificação)
  const handleSetReminder = () => {
    if (ticket.event?.date && typeof window !== 'undefined' && 'Notification' in window) {
      const eventDate = new Date(ticket.event.date);
      const now = new Date();
      const timeUntilEvent = eventDate.getTime() - now.getTime();
      
      if (timeUntilEvent > 0) {
        // Solicitar permissão para notificações
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            // Agendar notificação (24h antes do evento)
            const reminderTime = timeUntilEvent - (24 * 60 * 60 * 1000);
            if (reminderTime > 0) {
              setTimeout(() => {
                new Notification(`Lembrete: ${ticket.event?.eventName || 'Evento'}`, {
                  body: `Seu evento é amanhã! Não esqueça de levar seu ingresso.`,
                  icon: '/favicon.ico',
                });
              }, reminderTime);
              success("Lembrete ativado!", "Você receberá uma notificação 24h antes do evento");
            } else {
              success("Lembrete ativado!", "Você receberá uma notificação no dia do evento");
            }
          } else {
            success("Permissão necessária", "Ative as notificações do navegador para receber lembretes");
          }
          setIsOpen(false);
        });
      } else {
        success("Evento já passou", "Não é possível criar lembrete para eventos passados");
        setIsOpen(false);
      }
    }
  };

  return (
    <>
      <div className="d-flex align-items-center gap-2">
        {/* Botão Ver Detalhes (à esquerda) */}
        <button
          className="btn btn-sm btn-outline-primary"
          onClick={() => onViewDetails(ticket)}
          title="Ver detalhes do ingresso"
          style={{
            borderRadius: "6px",
            minWidth: "36px",
            padding: "6px 10px",
          }}
        >
          <i className="fas fa-eye"></i>
        </button>

        {/* Menu Kebab (3 pontos) */}
        <div className="position-relative" ref={menuRef}>
          <button
            className="btn btn-sm btn-outline-secondary"
            onClick={() => setIsOpen(!isOpen)}
            style={{
              borderRadius: "6px",
              minWidth: "36px",
              padding: "6px 10px",
            }}
            aria-label="Mais ações"
            aria-expanded={isOpen}
          >
            <i className="fas fa-ellipsis-v"></i>
          </button>

        {isOpen && (
          <div
            className="dropdown-menu show position-absolute end-0"
            style={{
              minWidth: "220px",
              borderRadius: "8px",
              boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
              border: "none",
              padding: "0.5rem 0",
              zIndex: 1000,
            }}
          >
            {/* Ações para eventos ativos/próximos */}
            {!isPast && (
              <>
                <button
                  className="dropdown-item d-flex align-items-center"
                  onClick={() => {
                    setIsOpen(false);
                    setShowDetails(true);
                  }}
                  style={{
                    padding: "0.75rem 1rem",
                    borderRadius: "6px",
                    margin: "0 0.5rem",
                  }}
                >
                  <i className="fas fa-file-pdf me-2" style={{ color: "#dc3545", width: "20px" }}></i>
                  Gerar PDF
                </button>
                {ticket.code && (
                  <button
                    className="dropdown-item d-flex align-items-center"
                    onClick={handleCopyCode}
                    style={{
                      padding: "0.75rem 1rem",
                      borderRadius: "6px",
                      margin: "0 0.5rem",
                    }}
                  >
                    <i className="fas fa-copy me-2" style={{ color: "#6c757d", width: "20px" }}></i>
                    Copiar Código
                  </button>
                )}
                <button
                  className="dropdown-item d-flex align-items-center"
                  onClick={handleShare}
                  style={{
                    padding: "0.75rem 1rem",
                    borderRadius: "6px",
                    margin: "0 0.5rem",
                  }}
                >
                  <i className="fas fa-share-alt me-2" style={{ color: "#28a745", width: "20px" }}></i>
                  Compartilhar
                </button>
                {ticket.event?.date && (
                  <div style={{ margin: "0 0.5rem" }}>
                    <AddToCalendar
                      eventName={ticket.event?.eventName || ticket.event?.organizerName || "Evento"}
                      date={ticket.event.date}
                      location={ticket.event.location || ""}
                      description={ticket.event.description || ""}
                      compact={true}
                    />
                  </div>
                )}
                {ticket.event?.date && (
                  <button
                    className="dropdown-item d-flex align-items-center"
                    onClick={handleSetReminder}
                    style={{
                      padding: "0.75rem 1rem",
                      borderRadius: "6px",
                      margin: "0 0.5rem",
                    }}
                  >
                    <i className="fas fa-bell me-2" style={{ color: "#ffc107", width: "20px" }}></i>
                    Definir Lembrete
                  </button>
                )}
                <button
                  className="dropdown-item d-flex align-items-center"
                  onClick={handleViewEvent}
                  style={{
                    padding: "0.75rem 1rem",
                    borderRadius: "6px",
                    margin: "0 0.5rem",
                  }}
                >
                  <i className="fas fa-info-circle me-2" style={{ color: "#17a2b8", width: "20px" }}></i>
                  Ver Informações do Evento
                </button>
                <hr className="dropdown-divider my-2" style={{ margin: "0.5rem 0" }} />
              </>
            )}

            {/* Ações para eventos encerrados */}
            {isPast && (
              <>
                <button
                  className="dropdown-item d-flex align-items-center"
                  onClick={() => {
                    setIsOpen(false);
                    onReview(ticket);
                  }}
                  style={{
                    padding: "0.75rem 1rem",
                    borderRadius: "6px",
                    margin: "0 0.5rem",
                  }}
                >
                  <i className="fas fa-star me-2" style={{ color: "#ffc107", width: "20px" }}></i>
                  Avaliar Evento
                </button>
                <button
                  className="dropdown-item d-flex align-items-center"
                  onClick={() => {
                    setIsOpen(false);
                    onFeedback(ticket);
                  }}
                  style={{
                    padding: "0.75rem 1rem",
                    borderRadius: "6px",
                    margin: "0 0.5rem",
                  }}
                >
                  <i className="fas fa-comment-dots me-2" style={{ color: "#ff7a00", width: "20px" }}></i>
                  Enviar Feedback (NPS)
                </button>
                {ticket.code && (
                  <button
                    className="dropdown-item d-flex align-items-center"
                    onClick={handleCopyCode}
                    style={{
                      padding: "0.75rem 1rem",
                      borderRadius: "6px",
                      margin: "0 0.5rem",
                    }}
                  >
                    <i className="fas fa-copy me-2" style={{ color: "#6c757d", width: "20px" }}></i>
                    Copiar Código
                  </button>
                )}
                <button
                  className="dropdown-item d-flex align-items-center"
                  onClick={handleViewEvent}
                  style={{
                    padding: "0.75rem 1rem",
                    borderRadius: "6px",
                    margin: "0 0.5rem",
                  }}
                >
                  <i className="fas fa-info-circle me-2" style={{ color: "#17a2b8", width: "20px" }}></i>
                  Ver Informações do Evento
                </button>
                <hr className="dropdown-divider my-2" style={{ margin: "0.5rem 0" }} />
              </>
            )}
          </div>
        )}
        </div>
      </div>

      {/* Modal de Detalhes (para PDF) */}
      {showDetails && (
        <TicketDetails
          ticket={ticket}
          onClose={() => setShowDetails(false)}
        />
      )}

      {/* Modal de Avaliação */}
      {showReview && ticket.event && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: "600px" }}>
            <div className="modal-content">
              <EventReview
                eventId={ticket.eventId}
                eventName={ticket.event?.eventName || ticket.event?.organizerName || "Evento"}
                organizerUid={ticket.event?.organizerUid || ""}
                onClose={() => setShowReview(false)}
                onSuccess={() => setShowReview(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal de Feedback */}
      {showFeedback && auth.currentUser && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: "600px" }}>
            <div className="modal-content">
              <FeedbackForm
                eventId={ticket.eventId}
                ticketId={ticket.id}
                userUid={auth.currentUser.uid}
                eventName={ticket.event?.eventName || "Evento"}
                onClose={() => setShowFeedback(false)}
                onSuccess={() => setShowFeedback(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

