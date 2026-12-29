"use client";

import { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js';

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

interface PaymentFormProps {
  eventId: string;
  quantity: number;
  unitPrice: number;
  feePercent?: number;
  userUid: string | null; // FASE 1: Opcional para guest checkout
  organizerUid: string;
  couponCode?: string;
  appliedDiscount?: number;
  buyerName?: string;
  buyerEmail?: string;
  buyerCpf?: string;
  disabled?: boolean;
  onSuccess: (ticketCode: string) => void;
  onError: (error: string) => void;
  onLoading: (loading: boolean) => void;
}

function PaymentForm({ 
  eventId, 
  quantity, 
  unitPrice, 
  feePercent = 0, 
  userUid, 
  organizerUid, 
  couponCode = "",
  appliedDiscount = 0,
  buyerName,
  buyerEmail,
  buyerCpf,
  disabled = false,
  onSuccess, 
  onError, 
  onLoading 
}: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [stripeLoaded, setStripeLoaded] = useState(false);

  useEffect(() => {
    if (stripe && elements) {
      setStripeLoaded(true);
    }
  }, [stripe, elements]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    
    if (!stripe || !elements) {
      return;
    }

    setProcessing(true);
    onLoading(true);

    try {
      // Criar Payment Intent
      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          eventId,
          quantity,
          unitPrice,
          feePercent,
          userUid,
          organizerUid,
          couponCode: couponCode.trim() || undefined,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao criar pagamento');
      }

      const { clientSecret, paymentIntentId } = data;

      // Confirmar pagamento
      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: elements.getElement(CardNumberElement)!,
        },
      });

      if (error) {
        onError(error.message || 'Erro no pagamento');
      } else if (paymentIntent?.status === 'succeeded') {
        // Buscar código do promoter do localStorage (com verificação de expiração)
        let promoterRef = null;
        try {
          if (typeof window !== 'undefined') {
            const stored = localStorage.getItem("promoterRef");
            if (stored) {
              const promoterData = JSON.parse(stored);
              // Verificar se não expirou
              if (promoterData.expires && Date.now() < promoterData.expires) {
                promoterRef = promoterData.code;
              } else {
                // Remover se expirado
                localStorage.removeItem("promoterRef");
              }
            }
          }
        } catch (err) {
          console.error('Erro ao ler promoterRef:', err);
        }

        // Confirmar no backend com dados do comprador
        const confirmResponse = await fetch('/api/confirm-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paymentIntentId,
            userUid,
            buyerName: buyerName || undefined,
            buyerEmail: buyerEmail || undefined,
            buyerCpf: buyerCpf ? buyerCpf.replace(/\D/g, '') : undefined,
            promoterLinkCode: promoterRef || undefined,
          }),
        });

        const result = await confirmResponse.json();
        
        if (confirmResponse.ok) {
          onSuccess(result.ticketCode);
        } else {
          onError(result.error || 'Erro ao confirmar pagamento');
        }
      }
    } catch (err: any) {
      onError(err.message || 'Erro na compra');
    } finally {
      setProcessing(false);
      onLoading(false);
    }
  };

  const cardElementOptions = {
    style: {
      base: {
        fontSize: '16px',
        color: '#424770',
        '::placeholder': {
          color: '#aab7c4',
        },
      },
      invalid: {
        color: '#9e2146',
      },
    },
  };

  if (!publishableKey) {
    return (
      <div className="mt-3">
        <div className="alert alert-warning">
          Configuração Stripe ausente. Defina <code>NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY</code> no <code>.env.local</code> para habilitar o pagamento.
        </div>
      </div>
    );
  }

  if (!stripeLoaded) {
    return (
      <div className="mt-3">
        <div className="alert alert-info">
          Carregando formulário de pagamento...
        </div>
      </div>
    );
  }

  const subtotal = unitPrice * quantity;
  const fee = subtotal * (feePercent / 100);
  const totalWithDiscount = subtotal + fee - appliedDiscount;
  const finalTotal = Math.max(0, totalWithDiscount);

  return (
    <form onSubmit={handleSubmit}>
      <div className="mb-3">
        <label className="form-label">Dados do Cartão</label>
        <div className="border rounded p-3" style={{ backgroundColor: '#fff', minHeight: '200px' }}>
          <div className="mb-3">
            <label className="form-label small">Número do Cartão</label>
            <div style={{ padding: '10px', border: '1px solid #ccc', borderRadius: '4px', backgroundColor: '#fff' }}>
              <CardNumberElement options={cardElementOptions} />
            </div>
          </div>
          <div className="row">
            <div className="col-6">
              <label className="form-label small">Data de Expiração</label>
              <div style={{ padding: '10px', border: '1px solid #ccc', borderRadius: '4px', backgroundColor: '#fff' }}>
                <CardExpiryElement options={cardElementOptions} />
              </div>
            </div>
            <div className="col-6">
              <label className="form-label small">CVC</label>
              <div style={{ padding: '10px', border: '1px solid #ccc', borderRadius: '4px', backgroundColor: '#fff' }}>
                <CardCvcElement options={cardElementOptions} />
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Passo 3: Concluir */}
      <div className="d-flex justify-content-end mt-4">
        <button 
          type="submit" 
          className="btn btn-warning btn-lg w-100"
          disabled={!stripe || processing || disabled}
          style={{ 
            height: '50px',
            fontSize: '1.1rem',
            fontWeight: '600'
          }}
        >
          {processing ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" role="status"></span>
              Processando...
            </>
          ) : (
            <>
              <i className="fas fa-credit-card me-2"></i>
              Pagar e Confirmar ({finalTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})
            </>
          )}
        </button>
      </div>
    </form>
  );
}

interface StripePaymentFormProps {
  eventId: string;
  quantity: number;
  unitPrice: number;
  feePercent?: number;
  userUid: string;
  organizerUid: string;
  couponCode?: string;
  appliedDiscount?: number;
  buyerName?: string;
  buyerEmail?: string;
  buyerCpf?: string;
  disabled?: boolean;
  onSuccess: (ticketCode: string) => void;
  onError: (error: string) => void;
  onLoading: (loading: boolean) => void;
}

export default function StripePaymentForm(props: StripePaymentFormProps) {
  return (
    <Elements stripe={stripePromise}>
      <PaymentForm {...props} />
    </Elements>
  );
}