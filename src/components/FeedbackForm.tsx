"use client";

import { useState } from "react";
import { useToast } from "./Toast";

interface FeedbackFormProps {
  eventId: string;
  ticketId?: string;
  userUid: string;
  eventName: string;
  onSuccess?: () => void;
  onClose?: () => void;
}

export function FeedbackForm({ eventId, ticketId, userUid, eventName, onSuccess, onClose }: FeedbackFormProps) {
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId,
          ticketId,
          userUid,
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
    <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
      <div className="card-body p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="mb-0 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
            <i className="fas fa-star me-2" style={{ color: "#ff7a00" }}></i>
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
            <label className="form-label fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "#495057" }}>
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
                      className="btn"
                      onClick={() => setNpsScore(score)}
                      aria-label={`Avaliar com nota ${score} de 10`}
                      aria-pressed={npsScore === score ? 'true' : 'false'}
                      role="radio"
                      style={{
                        flex: 1,
                        borderRadius: "12px",
                        padding: "12px 4px",
                        background: npsScore === score
                          ? "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)"
                          : "#f5f5f7",
                        color: npsScore === score ? "#fff" : "#6b7280",
                        border: "none",
                        fontWeight: npsScore === score ? "600" : "400",
                        transition: "all 0.2s ease",
                        fontSize: "0.9rem",
                      }}
                      onMouseEnter={(e) => {
                        if (npsScore !== score) {
                          e.currentTarget.style.background = "#e5e7eb";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (npsScore !== score) {
                          e.currentTarget.style.background = "#f5f5f7";
                        }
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
            <label className="form-label fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "#495057" }}>
              Avaliação geral (opcional)
            </label>
            <div className="d-flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className="btn p-0"
                  onClick={() => setRating(star)}
                  style={{
                    background: "transparent",
                    border: "none",
                    fontSize: "2rem",
                    color: rating && star <= rating ? "#ffc107" : "#d1d5db",
                    transition: "all 0.2s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!rating || star > rating) {
                      e.currentTarget.style.color = "#ffc107";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!rating || star > rating) {
                      e.currentTarget.style.color = "#d1d5db";
                    }
                  }}
                >
                  <i className="fas fa-star"></i>
                </button>
              ))}
            </div>
          </div>

          {/* Feedback Text */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ fontSize: "0.95rem", color: "#495057" }}>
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
              className="btn flex-grow-1"
              disabled={submitting || (!npsScore && !rating)}
              style={{
                borderRadius: "16px",
                padding: "14px 24px",
                fontWeight: "600",
                background: (!npsScore && !rating) || submitting
                  ? "#d1d5db"
                  : "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                color: "#fff",
                border: "none",
                boxShadow: (!npsScore && !rating) || submitting
                  ? "none"
                  : "0 4px 12px rgba(255, 122, 0, 0.3)",
                transition: "all 0.2s ease",
              }}
            >
              {submitting ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Enviando...
                </>
              ) : (
                <>
                  <i className="fas fa-paper-plane me-2"></i>
                  Enviar Feedback
                </>
              )}
            </button>
            {onClose && (
              <button
                type="button"
                className="btn"
                onClick={onClose}
                style={{
                  borderRadius: "16px",
                  padding: "14px 24px",
                  fontWeight: "600",
                  background: "#fff",
                  color: "#6b7280",
                  border: "1px solid #d2d2d7",
                }}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

