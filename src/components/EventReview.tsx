"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { ModalDialog } from "@/components/ModalDialog";
import { StarInput } from "@/components/StarInput";
import { useToast } from "@/components/Toast";
import { authHeader } from "@/lib/auth-header";

interface EventReviewProps {
  eventId: string;
  eventName: string;
  onClose: () => void;
}

export function EventReview({ eventId, eventName, onClose }: EventReviewProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const { success } = useToast();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    // Se a consulta falhar, o formulário continua aberto: o servidor recusa a segunda avaliação
    (async () => {
      const response = await fetch(`/api/reviews/?eventId=${encodeURIComponent(eventId)}`, { headers: await authHeader() });
      if (response.ok) setReviewed((await response.json()).reviewed);
    })().catch((error) => console.error("Erro ao verificar avaliação existente:", error));
  }, [eventId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setProblem(null);
    try {
      const response = await fetch("/api/reviews/", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ eventId, rating, comment: comment.trim() || null }),
      });
      if (response.ok) {
        onClose();
        success("Avaliação enviada!", "Obrigado por compartilhar sua experiência!");
        return;
      }
      const { error } = await response.json().catch(() => ({ error: null }));
      setProblem(error || "Tente novamente.");
    } catch (error) {
      console.error("Erro ao enviar avaliação:", error);
      setProblem("Verifique sua conexão e tente de novo.");
    }
    setSubmitting(false);
  };

  if (reviewed) {
    return (
      <ModalDialog labelledBy="avaliacao-titulo" onClose={onClose}>
        <div className="p-4 text-center">
          <Icon name="star" size={48} filled className="mb-3" style={{ color: "var(--brand)" }} />
          <h2 id="avaliacao-titulo" className="tx-heading mb-2">Obrigado pelo seu feedback!</h2>
          <p className="text-muted mb-4">Você já deixou uma avaliação para este evento. Sua opinião ajuda outros clientes!</p>
          <button type="button" className="btn btn-success w-100 fw-semibold" onClick={onClose}><Icon name="check" className="me-2" />Entendi</button>
        </div>
      </ModalDialog>
    );
  }

  return (
    <ModalDialog labelledBy="avaliacao-titulo" onClose={onClose}>
      <div className="d-flex align-items-center justify-content-between px-4 py-3" style={{ background: "var(--action)" }}>
        <h2 id="avaliacao-titulo" className="h5 text-white fw-bold mb-0"><Icon name="star" className="me-2" />Deixar Avaliação</h2>
        <button type="button" className="btn-close btn-close-white" onClick={onClose} aria-label="Fechar" />
      </div>
      <form onSubmit={handleSubmit} className="p-4">
        <p className="text-muted small mb-1">Evento avaliado</p>
        <p className="p-3 rounded mb-4 fw-semibold text-break" style={{ background: "#f8f9fa" }}>{eventName}</p>

        <StarInput label="Nota" value={rating} onChange={setRating} />

        <label className="form-label fw-semibold mt-4" htmlFor="avaliacao-comentario">Comentário <span className="text-muted small">(Opcional)</span></label>
        <textarea
          id="avaliacao-comentario"
          className="form-control"
          rows={4}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="O que você mais gostou? O que poderia melhorar?"
          maxLength={500}
          aria-describedby="avaliacao-dica"
        />
        <div className="d-flex justify-content-between align-items-center gap-2 mt-2 mb-4 small text-muted">
          <span id="avaliacao-dica"><Icon name="info" className="me-1" />Seu comentário ajuda outros clientes a tomar decisões</span>
          <span>{comment.length}/500</span>
        </div>

        {problem && <p className="alert alert-danger py-2" role="alert">{problem}</p>}
        <div className="d-flex flex-wrap justify-content-end gap-2">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={submitting}>Cancelar</button>
          <button type="submit" className="btn btn-warning fw-semibold" disabled={submitting || rating === 0}>
            {submitting ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Enviando...</> : <><Icon name="send" className="me-2" />Enviar Avaliação</>}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
