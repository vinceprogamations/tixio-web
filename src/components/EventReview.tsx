"use client";

import React, { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, where, getDocs } from "firebase/firestore";
import { useToast } from "./Toast";

interface EventReviewProps {
  eventId: string;
  eventName: string;
  organizerUid: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export function EventReview({ eventId, eventName, organizerUid, onClose, onSuccess }: EventReviewProps) {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hasExistingReview, setHasExistingReview] = useState(false);
  const { success, error: toastError } = useToast();

  useEffect(() => {
    // Verificar se já existe avaliação deste usuário para este evento
    async function checkExistingReview() {
      if (!auth.currentUser) return;
      
      try {
        const q = query(
          collection(db, "reviews"),
          where("eventId", "==", eventId),
          where("userUid", "==", auth.currentUser.uid)
        );
        const snap = await getDocs(q);
        setHasExistingReview(!snap.empty);
      } catch (err) {
        console.error("Erro ao verificar avaliação existente:", err);
      }
    }
    
    checkExistingReview();
  }, [eventId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!auth.currentUser) {
      toastError("Erro", "Você precisa estar logado para deixar uma avaliação.");
      return;
    }

    if (rating === 0) {
      toastError("Avaliação incompleta", "Por favor, selecione uma nota de 1 a 5 estrelas.");
      return;
    }

    setSubmitting(true);
    
    try {
      await addDoc(collection(db, "reviews"), {
        eventId,
        eventName,
        organizerUid,
        userUid: auth.currentUser.uid,
        rating,
        comment: comment.trim() || null,
        createdAt: serverTimestamp(),
      });

      success("Avaliação enviada!", "Obrigado por compartilhar sua experiência!");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error("Erro ao enviar avaliação:", err);
      toastError("Erro", "Não foi possível enviar sua avaliação. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  if (hasExistingReview) {
    return (
      <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content shadow-lg" style={{ borderRadius: "16px", border: "none" }}>
            <div className="modal-header border-0 pb-0" style={{ background: "linear-gradient(135deg, #198754 0%, #157347 100%)", borderRadius: "16px 16px 0 0" }}>
              <h5 className="modal-title text-white fw-bold">
                <i className="fas fa-check-circle me-2"></i>
                Avaliação Enviada
              </h5>
              <button 
                type="button" 
                className="btn-close btn-close-white" 
                onClick={onClose}
                style={{ filter: "invert(1)" }}
              ></button>
            </div>
            <div className="modal-body p-4 text-center">
              <div className="mb-3">
                <i className="fas fa-star fa-4x text-warning"></i>
              </div>
              <h6 className="fw-semibold mb-2">Obrigado pelo seu feedback!</h6>
              <p className="text-muted mb-0">
                Você já deixou uma avaliação para este evento. Sua opinião ajuda outros clientes!
              </p>
            </div>
            <div className="modal-footer border-0">
              <button 
                type="button" 
                className="btn btn-success w-100 fw-semibold" 
                onClick={onClose}
                style={{ borderRadius: "8px", padding: "0.75rem" }}
              >
                <i className="fas fa-check me-2"></i>
                Entendi
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content shadow-lg" style={{ borderRadius: "16px", border: "none" }}>
          <div className="modal-header border-0 pb-0" style={{ background: "linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)", borderRadius: "16px 16px 0 0" }}>
            <h5 className="modal-title text-white fw-bold">
              <i className="fas fa-star me-2"></i>
              Deixar Avaliação
            </h5>
            <button 
              type="button" 
              className="btn-close btn-close-white" 
              onClick={onClose}
              style={{ filter: "invert(1)" }}
            ></button>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="modal-body p-4">
              <div className="mb-4">
                <label className="form-label fw-semibold text-muted small text-uppercase" style={{ letterSpacing: "0.5px" }}>
                  Evento Avaliado
                </label>
                <div className="p-3 rounded" style={{ background: "#f8f9fa" }}>
                  <p className="mb-0 fw-semibold" style={{ color: "#343a40" }}>{eventName}</p>
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label fw-semibold d-block mb-3">
                  Nota <span className="text-danger">*</span>
                </label>
                <div className="d-flex flex-column gap-3">
                  <div className="d-flex gap-2 align-items-center justify-content-center">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className="btn btn-link p-0"
                        onClick={() => setRating(star)}
                        style={{ 
                          fontSize: '2.5rem', 
                          color: star <= rating ? '#ffc107' : '#e0e0e0',
                          textDecoration: 'none',
                          transition: 'all 0.2s ease',
                          transform: star <= rating ? 'scale(1.1)' : 'scale(1)',
                          filter: star <= rating ? 'drop-shadow(0 2px 4px rgba(255,193,7,0.3))' : 'none'
                        }}
                        onMouseEnter={(e) => {
                          if (rating === 0 || star <= rating) {
                            e.currentTarget.style.transform = 'scale(1.2)';
                            e.currentTarget.style.color = '#ffc107';
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = star <= rating ? 'scale(1.1)' : 'scale(1)';
                          e.currentTarget.style.color = star <= rating ? '#ffc107' : '#e0e0e0';
                        }}
                      >
                        <i className="fas fa-star"></i>
                      </button>
                    ))}
                  </div>
                  <div className="text-center">
                    <span className={`fw-semibold ${rating > 0 ? 'text-warning' : 'text-muted'}`} style={{ fontSize: '1.1rem' }}>
                      {rating > 0 ? `${rating} de 5 estrelas` : "Clique nas estrelas para avaliar"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mb-0">
                <label className="form-label fw-semibold">
                  Comentário <span className="text-muted small">(Opcional)</span>
                </label>
                <textarea
                  className="form-control"
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Compartilhe sua experiência com este evento... O que você mais gostou? O que poderia melhorar?"
                  maxLength={500}
                  style={{ 
                    borderRadius: "8px",
                    border: "1px solid #dee2e6",
                    resize: "vertical"
                  }}
                />
                <div className="d-flex justify-content-between align-items-center mt-2">
                  <div className="form-text small text-muted">
                    <i className="fas fa-info-circle me-1"></i>
                    Seu comentário ajuda outros clientes a tomar decisões
                  </div>
                  <span className={`small ${comment.length > 450 ? 'text-warning' : 'text-muted'}`}>
                    {comment.length}/500
                  </span>
                </div>
              </div>
            </div>
            <div className="modal-footer border-0 pt-0">
              <button 
                type="button" 
                className="btn btn-outline-secondary" 
                onClick={onClose}
                disabled={submitting}
                style={{ borderRadius: "8px", padding: "0.5rem 1.5rem" }}
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                className="btn btn-warning fw-semibold"
                disabled={submitting || rating === 0}
                style={{ 
                  borderRadius: "8px", 
                  padding: "0.5rem 1.5rem",
                  boxShadow: rating > 0 ? "0 4px 12px rgba(255, 122, 0, 0.3)" : "none",
                  transition: "all 0.2s ease"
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
                    Enviar Avaliação
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

