"use client";

import { Icon } from "@/components/Icon";
import { authHeader } from "@/lib/auth-header";
import { useState } from "react";
import { useToast } from "./Toast";

interface FeedbackFormProps {
  ticketId?: string;
  eventName: string;
  onSuccess?: () => void;
  onClose?: () => void;
}

export function FeedbackForm({ ticketId, eventName, onSuccess, onClose }: FeedbackFormProps) {
  const [npsScore, setNpsScore] = useState<number | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { success, error: toastError } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!npsScore && !rating) {
      toastError("Avaliação necessária", "Por favor, forneça uma avaliação NPS ou por estrelas.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/submit-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({
          ticketId,
          npsScore,
          rating,
          feedback: feedback.trim() || null,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        success("Feedback enviado!", "Obrigado por sua avaliação!");
        if (onSuccess) onSuccess();
        if (onClose) onClose();
      } else {
        toastError("Erro ao enviar", data.error || "Tente novamente mais tarde.");
      }
    } catch (err) {
      toastError("Erro de conexão", "Verifique sua internet e tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card border-0 shadow-sm" style={{ borderRadius: "16px" }}>
      <div className="card-body p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="mb-0 fw-semibold" style={{ fontSize: "1.2rem", color: "var(--text-primary)" }}>
            <Icon name="star" className="me-2" />
            Avalie o Evento
          </h5>
          {onClose && (
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Fechar"
            ></button>
          )}
        </div>

        <p className="text-muted mb-4">
          Como foi sua experiência no evento <strong>{eventName}</strong>?
        </p>

        <form onSubmit={handleSubmit}>
          {/* NPS Score */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "var(--text-secondary)" }}>
              Em uma escala de 0 a 10, o quanto você recomendaria este evento?
            </label>
            <div className="d-flex justify-content-between align-items-center">
              <span className="small text-muted">0</span>
              <div className="flex-grow-1 mx-3">
                <div className="d-flex justify-content-between gap-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                    <button
                      key={score}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setNpsScore(score)}
                      aria-label={`Avaliar com nota ${score} de 10`}
                      aria-pressed={npsScore === score ? 'true' : 'false'}
                      role="radio"
                      style={{
                        flex: 1,
                        background: npsScore === score
                          ? "var(--action)"
                          : "#f5f5f7",
                      }}
                    >
                      {score}
                    </button>
                  ))}
                </div>
              </div>
              <span className="small text-muted">10</span>
            </div>
            <div className="d-flex justify-content-between mt-2">
              <span className="small text-muted">Muito improvável</span>
              <span className="small text-muted">Muito provável</span>
            </div>
          </div>

          {/* Rating (Estrelas) */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "var(--text-secondary)" }}>
              Avaliação geral (opcional)
            </label>
            <div className="d-flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className="btn btn-secondary p-0" style={{ width: 44 }} aria-label={`${star} de 5 estrelas`}
                  onClick={() => setRating(star)}>
                  <Icon name="star" size={24} filled={star <= (rating ?? 0)} style={{ color: "var(--brand)" }} />
                </button>
              ))}
            </div>
          </div>

          {/* Feedback Text */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ fontSize: "0.95rem", color: "var(--text-secondary)" }}>
              Comentários (opcional)
            </label>
            <textarea
              className="form-control"
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Conte-nos mais sobre sua experiência..."
              style={{
                borderRadius: "12px",
                border: "1px solid #d2d2d7",
                padding: "12px",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div className="d-flex gap-2">
            <button
              type="submit"
              className="btn btn-secondary flex-grow-1"
              disabled={submitting || (!npsScore && !rating)}
              style={{
                background: (!npsScore && !rating) || submitting
                  ? "#d1d5db"
                  : "var(--action)",
                boxShadow: (!npsScore && !rating) || submitting
                  ? "none"
                  : "0 4px 12px rgba(255, 122, 0, 0.3)",
              }}
            >
              {submitting ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Enviando...
                </>
              ) : (
                <>
                  <Icon name="send" className="me-2" />
                  Enviar Feedback
                </>
              )}
            </button>
            {onClose && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

