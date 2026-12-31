"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { ModalDialog } from "@/components/ModalDialog";
import { StarInput } from "@/components/StarInput";
import { useToast } from "@/components/Toast";
import { authHeader } from "@/lib/auth-header";
import styles from "./FeedbackForm.module.css";

interface FeedbackFormProps {
  ticketId: string;
  eventName: string;
  onClose: () => void;
}

export function FeedbackForm({ ticketId, eventName, onClose }: FeedbackFormProps) {
  const [npsScore, setNpsScore] = useState<number | null>(null);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { success } = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const incomplete = npsScore === null && rating === 0; // 0 é uma nota válida

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setProblem(null);
    try {
      const response = await fetch("/api/submit-feedback/", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ ticketId, npsScore, rating: rating || null, feedback: feedback.trim() || null }),
      });
      if (response.ok) {
        onClose();
        success("Feedback enviado!", "Obrigado por sua avaliação!");
        return;
      }
      const { error } = await response.json().catch(() => ({ error: null }));
      setProblem(error || "Tente novamente mais tarde.");
    } catch {
      setProblem("Verifique sua internet e tente novamente.");
    }
    setSubmitting(false);
  };

  return (
    <ModalDialog labelledBy="feedback-titulo" onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 id="feedback-titulo" className="tx-section-title mb-0"><Icon name="star" size={20} />Avalie o Evento</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Fechar" />
        </div>
        <p className="text-muted mb-4">Como foi sua experiência no evento <strong>{eventName}</strong>?</p>

        <fieldset className="mb-4">
          <legend className="form-label fw-semibold fs-6">Em uma escala de 0 a 10, o quanto você recomendaria este evento?</legend>
          <div className={styles.scale}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
              <label key={score} className={styles.score}>
                <input type="radio" name="nps" className="visually-hidden" checked={npsScore === score} onChange={() => setNpsScore(score)} />
                {score}
              </label>
            ))}
          </div>
          <div className="d-flex justify-content-between mt-2 small text-muted">
            <span>Muito improvável</span>
            <span>Muito provável</span>
          </div>
        </fieldset>

        <StarInput label="Avaliação geral (opcional)" value={rating} onChange={setRating} />

        <label className="form-label fw-semibold mt-4" htmlFor="feedback-texto">Comentários (opcional)</label>
        <textarea
          id="feedback-texto"
          className="form-control mb-4"
          rows={4}
          maxLength={1000}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Conte-nos mais sobre sua experiência..."
        />

        {problem && <p className="alert alert-danger py-2" role="alert">{problem}</p>}
        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-brand flex-grow-1" disabled={submitting || incomplete}>
            {submitting ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Enviando...</> : <><Icon name="send" className="me-2" />Enviar Feedback</>}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </ModalDialog>
  );
}
