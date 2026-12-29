"use client";

import { authHeader } from "@/lib/auth-header";
import { TestCardNotice } from '@/components/TestCardNotice';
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
const stripePromise = publishableKey ? loadStripe(publishableKey, { locale: 'pt-BR' }) : null;

interface PaidIntent {
  paymentIntentId: string;
  clientSecret: string;
}

const paidKey = (eventId: string) => `tixio-paid-${eventId}`;

function readPaid(eventId: string): PaidIntent | null {
  try {
    return JSON.parse(sessionStorage.getItem(paidKey(eventId)) || 'null');
  } catch {
    return null;
  }
}

function savePaid(eventId: string, payment: PaidIntent | null) {
  try {
    if (payment) sessionStorage.setItem(paidKey(eventId), JSON.stringify(payment));
    else sessionStorage.removeItem(paidKey(eventId));
  } catch {}
}

interface PaymentFormProps {
  eventId: string;
  quantity: number;
  unitPrice: number;
  feePercent?: number;
  ticketTypeId?: string | null;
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
  ticketTypeId,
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

      // Um pagamento já aprovado e sem ingresso só repete a confirmação, sem cobrar de novo
      let payment = readPaid(eventId);
      if (!payment) {
        const response = await fetch('/api/create-payment-intent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(await authHeader()),
          },
          body: JSON.stringify({
            eventId,
            quantity,
            ticketTypeId,
            couponCode: couponCode.trim() || undefined,
            buyerName: buyerName || undefined,
            buyerEmail: buyerEmail || undefined,
            promoterLinkCode: promoterRef || undefined,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Erro ao criar pagamento');
        }

        const { error, paymentIntent } = await stripe.confirmCardPayment(data.clientSecret, {
          payment_method: {
            card: elements.getElement(CardNumberElement)!,
          },
        });
        if (error) {
          throw new Error(error.message || 'Erro no pagamento');
        }
        if (paymentIntent?.status !== 'succeeded') {
          throw new Error('O pagamento não foi concluído. Tente novamente.');
        }
        payment = { clientSecret: data.clientSecret, paymentIntentId: data.paymentIntentId };
        savePaid(eventId, payment);
      }
      const { clientSecret, paymentIntentId } = payment;

      {
        // Confirmar no backend com dados do comprador
        const confirmResponse = await fetch('/api/confirm-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            paymentIntentId,
            clientSecret,
            buyerName: buyerName || undefined,
            buyerEmail: buyerEmail || undefined,
            buyerCpf: buyerCpf ? buyerCpf.replace(/\D/g, '') : undefined,
            promoterLinkCode: promoterRef || undefined,
          }),
        });

        const result = await confirmResponse.json();
        
        if (confirmResponse.ok) {
          savePaid(eventId, null);
          onSuccess(result.ticketCode);
        } else {
          if (result.code === 'REFUNDED') savePaid(eventId, null);
          onError(result.code === 'REFUNDED' ? result.error : 'Pagamento aprovado, mas o ingresso ainda não saiu. Clique em pagar de novo: você não será cobrado outra vez.');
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
  const fee = (subtotal - appliedDiscount) * (feePercent / 100);
  const totalWithDiscount = subtotal + fee - appliedDiscount;
  const finalTotal = Math.max(0, totalWithDiscount);

  return (
    <form onSubmit={handleSubmit}>
      {process.env.NEXT_PUBLIC_DEMO_MODE === 'true' && <TestCardNotice />}
      <div className="mb-3">
        <label className="form-label">Dados do Cartão</label>
        <div className="border rounded p-3" style={{ backgroundColor: '#fff', minHeight: '200px' }}>
          <div className="mb-3">
            <label className="form-label small">Número do Cartão</label>
            <div style={{ padding: '10px', border: '1px solid #ccc', borderRadius: '4px', backgroundColor: '#fff' }}>
              <CardNumberElement options={{ ...cardElementOptions, disableLink: true }} />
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
  ticketTypeId?: string | null;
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