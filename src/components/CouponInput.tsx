"use client";

import { Icon } from "@/components/Icon";
import { useState } from "react";

interface CouponInputProps {
  onApply: (code: string) => Promise<{ success: boolean; discount?: number; error?: string }>;
  disabled?: boolean;
}

export function CouponInput({ onApply, disabled = false }: CouponInputProps) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discount, setDiscount] = useState<number | null>(null);

  const handleApply = async () => {
    if (!code.trim()) {
      setError("Digite um código de cupom");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await onApply(code.trim().toUpperCase());
      
      if (result.success) {
        setApplied(true);
        setDiscount(result.discount || null);
        setError(null);
      } else {
        setError(result.error || "Cupom inválido");
        setApplied(false);
        setDiscount(null);
      }
    } catch (err) {
      setError("Erro ao aplicar cupom. Tente novamente.");
      setApplied(false);
      setDiscount(null);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = () => {
    setCode("");
    setApplied(false);
    setDiscount(null);
    setError(null);
  };

  return (
    <div className="mb-3">
      <label className="form-label fw-semibold mb-2" htmlFor="cupom">
        <Icon name="tag" className="me-2" />
        Cupom de Desconto
      </label>
      {!applied ? (
        <div className="input-group">
          <input
            id="cupom"
            type="text"
            className={`form-control ${error ? 'is-invalid' : ''}`}
            placeholder="Digite o código do cupom"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setError(null);
            }}
            disabled={loading || disabled}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                handleApply();
              }
            }}
            aria-label="Código do cupom de desconto"
            aria-describedby={error ? 'coupon-error' : undefined}
            aria-invalid={error ? 'true' : 'false'}
            style={{
              textTransform: 'uppercase',
              fontFamily: 'monospace'
            }}
          />
          <button
            className="btn btn-outline-secondary"
            type="button"
            onClick={handleApply}
            disabled={loading || disabled || !code.trim()}
            aria-label="Aplicar cupom de desconto"
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2"></span>
                Aplicando...
              </>
            ) : (
              <>
                <Icon name="check" className="me-2" />
                Aplicar
              </>
            )}
          </button>
          {error && (
            <div id="coupon-error" className="invalid-feedback d-block" role="alert">
              {error}
            </div>
          )}
        </div>
      ) : (
        <div className="alert alert-success d-flex align-items-center justify-content-between">
          <div>
            <Icon name="circle-check" className="me-2" />
            <strong>Cupom aplicado!</strong>
            {discount && (
              <span className="ms-2">
                Desconto de {discount}%
              </span>
            )}
          </div>
          <button
            className="btn btn-sm btn-outline-success"
            onClick={handleRemove}
            type="button"
            aria-label="Remover cupom aplicado"
          >
            <Icon name="x" className="me-1" />
            Remover
          </button>
        </div>
      )}
    </div>
  );
}

