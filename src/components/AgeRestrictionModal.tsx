"use client";

import { ModalDialog } from "./ModalDialog";
import { AgeRating } from "./AgeRatingBadge";

interface AgeRestrictionModalProps {
  onClose: () => void;
  rating: AgeRating;
  userAge?: number;
  eventName?: string;
  reason?: string;
  onBuyForAdult?: () => void;
}

const RATING_CONFIG: Record<AgeRating, {
  color: string;
  textColor: string;
  label: string;
  minAge: number;
}> = {
  "L": { color: "#00C853", textColor: "#FFFFFF", label: "L", minAge: 0 },
  "10": { color: "#2962FF", textColor: "#FFFFFF", label: "10", minAge: 10 },
  "12": { color: "#FFD600", textColor: "#000000", label: "12", minAge: 12 },
  "14": { color: "#FF6D00", textColor: "#FFFFFF", label: "14", minAge: 14 },
  "16": { color: "#D50000", textColor: "#FFFFFF", label: "16", minAge: 16 },
  "18": { color: "#212121", textColor: "#FFFFFF", label: "18", minAge: 18 },
};

export function AgeRestrictionModal({
  onClose,
  rating,
  userAge,
  eventName,
  reason,
  onBuyForAdult
}: AgeRestrictionModalProps) {
  const config = RATING_CONFIG[rating];
  const ageText = userAge !== undefined ? `${userAge} anos` : "menor de idade";

  return (
    <ModalDialog labelledBy="ageRestrictionModalLabel" onClose={onClose}>
          <div className="text-center p-4 p-sm-5">
            {/* Ícone Gigante */}
            <div className="mb-4">
              <div
                style={{
                  backgroundColor: config.color,
                  color: config.textColor,
                  width: "120px",
                  height: "120px",
                  borderRadius: "16px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "bold",
                  fontSize: "48px",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
                  margin: "0 auto",
                }}
              >
                {config.label}
              </div>
            </div>

            {/* Título */}
            <h2 className="h4 fw-bold mb-3" id="ageRestrictionModalLabel">
              Evento Restrito
            </h2>

            {/* Texto */}
            <p className="text-muted mb-4" style={{ fontSize: "16px", lineHeight: "1.6" }}>
              {eventName && (
                <strong className="d-block mb-2">{eventName}</strong>
              )}
              Este evento é classificado para maiores de {config.minAge} anos.
              {userAge !== undefined && (
                <> Seu perfil indica que você tem {ageText}.</>
              )}
            </p>

            {reason && (
              <div className="alert alert-warning mb-4">
                <small>
                  <strong>Motivo:</strong> {reason}
                </small>
              </div>
            )}

            {/* Botões */}
            <div className="d-flex flex-column gap-2">
              <button
                type="button"
                className="btn btn-primary rounded-pill"
                onClick={onClose}
                style={{ minHeight: "44px", fontWeight: 600 }}
              >
                Entendi, vou escolher outro
              </button>
              
              {onBuyForAdult && (
                <button
                  type="button"
                  className="btn btn-link text-muted"
                  onClick={onBuyForAdult}>
                  Estou comprando para um adulto
                </button>
              )}
            </div>
          </div>
    </ModalDialog>
  );
}

