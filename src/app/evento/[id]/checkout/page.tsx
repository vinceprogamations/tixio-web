"use client";

import { ApproxPrice } from "@/components/ApproxPrice";
import { Icon } from "@/components/Icon";
import { TrustBadges } from "@/components/TrustBadges";
import { formatEventDate } from "@/utils/dateUtils";
import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import StripePaymentForm from "@/components/StripePaymentForm";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { validateEmail, validateCPF } from "@/utils/validation";
import type { EventData } from "@/types/event";
import type { User } from "firebase/auth";
import styles from "../evento.module.css";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

interface FormErrors {
  fullName?: string;
  email?: string;
  emailConfirmation?: string;
  cpf?: string;
}

export default function CheckoutPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [loading, setLoading] = useState(true);
  const [eventData, setEventData] = useState<EventData | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [processing, setProcessing] = useState(false);
  const [failed, setFailed] = useState(false);
  
  // Dados do formulário
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [emailConfirmation, setEmailConfirmation] = useState("");
  const [cpf, setCpf] = useState("");
  
  // Erros de validação
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof FormErrors, boolean>>>({});
  
  // Quantidade e tipo de ingresso (vem da query string)
  const quantity = parseInt(searchParams.get("qty") || "1");
  const ticketTypeId = searchParams.get("ticketType") || null;
  
  // Cupom
  const [couponCode, setCouponCode] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  
  const { error: toastError, success: toastSuccess } = useToast();

  useEffect(() => {
    // FASE 1: Checkout como Convidado - Não exige login
    const unsub = onAuthStateChanged(auth, async (u) => {
      // Se estiver logado, preencher dados automaticamente
      if (u) {
        setUser(u);
        if (u.email) {
          setEmail(u.email);
          setEmailConfirmation(u.email);
        }
        if (u.displayName) {
          setFullName(u.displayName);
        }
      }
      
      // Carregar dados do evento (sempre, mesmo sem login)
      const snap = await getDoc(doc(db, "events", params.id)).catch((err) => {
        console.error("Erro ao carregar evento:", err);
        return null;
      });
      if (!snap) {
        setFailed(true);
        setLoading(false);
        return;
      }
      if (!snap.exists()) {
        router.push(`/evento/${params.id}`);
        return;
      }
      const payload = { id: snap.id, ...snap.data() } as EventData;
      setEventData(payload);
      setLoading(false);
    });
    return () => unsub();
  }, [params.id, router]);

  const ticketTypes: Array<{ id: string; label: string; price: number; tickets?: number }> = useMemo(() => {
    const arr = Array.isArray(eventData?.ticketTypes) ? eventData.ticketTypes : [];
    return arr.map((x) => ({ 
      id: x.id, 
      label: x.label, 
      price: Number(x.price || eventData?.price || 0), 
      tickets: x.tickets 
    }));
  }, [eventData]);

  const unitPrice = useMemo(() => {
    const fallback = Number(eventData?.price || 0);
    if (ticketTypeId) {
      const found = ticketTypes.find(t => t.id === ticketTypeId);
      return found?.price ?? fallback;
    }
    return ticketTypes[0]?.price ?? fallback;
  }, [ticketTypeId, ticketTypes, eventData]);

  const feePercent = Number(eventData?.feePercent || 0);
  
  const subtotal = useMemo(() => unitPrice * quantity, [unitPrice, quantity]);
  const fee = useMemo(() => (subtotal - appliedDiscount) * (feePercent / 100), [subtotal, appliedDiscount, feePercent]);
  const totalWithDiscount = useMemo(() => {
    const total = subtotal + fee - appliedDiscount;
    return Math.max(0, total);
  }, [subtotal, fee, appliedDiscount]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim() || !eventData) return;
    
    setValidatingCoupon(true);
    setCouponError(null);
    
    try {
      const response = await fetch('/api/validate-coupon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          eventId: params.id,
          quantity,
          ticketTypeId,
          couponCode: couponCode.trim(),
        }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setAppliedDiscount(data.discount || 0);
        setCouponError(null);
      } else {
        setAppliedDiscount(0);
        setCouponError(data.error || 'Cupom inválido');
      }
    } catch (err: any) {
      setAppliedDiscount(0);
      setCouponError('Erro ao validar cupom');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handlePaymentSuccess = (ticketCode: string) => {
    toastSuccess("Pagamento aprovado", "Seu ingresso foi gerado com sucesso!");
    
    // Se já estiver logado, redirecionar direto para /usuario (fluxo antigo)
    if (user && user.uid) {
      router.push(`/usuario?success=${encodeURIComponent(ticketCode)}`);
    } else {
      // Se não estiver logado (guest), mostrar página de compra aprovada
      router.push(`/compra-aprovada?ticket=${encodeURIComponent(ticketCode)}&email=${encodeURIComponent(email)}&event=${encodeURIComponent(params.id)}`);
    }
  };

  const handlePaymentError = (error: string) => {
    toastError("Falha na compra", error);
  };

  const handlePaymentLoading = (loading: boolean) => {
    setProcessing(loading);
  };

  // Validação em tempo real
  const validateField = (field: keyof FormErrors, value: string) => {
    const newErrors = { ...errors };
    
    switch (field) {
      case 'fullName':
        if (!value.trim()) {
          newErrors.fullName = 'Nome completo é obrigatório';
        } else if (value.trim().length < 3) {
          newErrors.fullName = 'Nome deve ter pelo menos 3 caracteres';
        } else {
          delete newErrors.fullName;
        }
        break;
        
      case 'email':
        const emailValidation = validateEmail(value);
        if (!emailValidation.valid) {
          newErrors.email = emailValidation.errors[0];
        } else {
          delete newErrors.email;
        }
        break;
        
      case 'emailConfirmation':
        if (!value.trim()) {
          newErrors.emailConfirmation = 'Confirmação de e-mail é obrigatória';
        } else if (value !== email) {
          newErrors.emailConfirmation = 'Os e-mails não coincidem';
        } else {
          delete newErrors.emailConfirmation;
        }
        break;
        
      case 'cpf':
        const cpfValidation = validateCPF(value);
        if (!cpfValidation.valid) {
          newErrors.cpf = cpfValidation.errors[0];
        } else {
          delete newErrors.cpf;
        }
        break;
    }
    
    setErrors(newErrors);
  };

  const formatCPF = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 11) {
      return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4').replace(/(-\d{2})\d+?$/, '$1');
    }
    return value;
  };

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCPF(e.target.value);
    setCpf(formatted);
    if (touched.cpf) {
      validateField('cpf', formatted);
    }
  };

  // Validação do formulário completo
  const isFormValid = !errors.fullName && 
    !errors.email && 
    !errors.emailConfirmation && 
    !errors.cpf &&
    fullName.trim() && 
    email.trim() && 
    email === emailConfirmation && 
    cpf.trim().replace(/\D/g, '').length === 11;

  // Comprador fictício, para testar a compra sem digitar dados reais
  const fillDemoBuyer = () => {
    if (!user) {
      setEmail("visitante.demo@example.com");
      setEmailConfirmation("visitante.demo@example.com");
    }
    setFullName("Visitante Demonstração");
    setCpf("529.982.247-25");
    setErrors({});
  };

  const selectedTicketType = ticketTypes.find(t => t.id === ticketTypeId) || ticketTypes[0];

  if (loading) {
    return (
      <div className="tx-page" aria-busy="true">
        <p role="status" className="visually-hidden">Carregando pagamento</p>
        <div className="container" style={{ maxWidth: 1200 }}><Skeleton width={260} height={36} /></div>
        <div className={`container ${styles.layout}`}>
          <Skeleton height={560} style={{ borderRadius: 16 }} />
          <Skeleton height={320} style={{ borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="tx-page">
        <EmptyState icon="circle-alert" title="Não conseguimos abrir o pagamento" text="Verifique sua conexão e tente de novo. Nada foi cobrado.">
          <button className="btn btn-brand" onClick={() => window.location.reload()}>Tentar de novo</button>
        </EmptyState>
      </div>
    );
  }

  if (!eventData) {
    return null;
  }

  const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <BackLink href={`/evento/${params.id}`}>Voltar para o evento</BackLink>
        <h1 className="tx-page-title">Finalizar compra</h1>
      </div>

      <div className={`container ${styles.layout}`}>
        <div style={{ minWidth: 0 }}>
          <section className={`card ${styles.section}`}>
            <h2>1. Seus dados</h2>
            {isDemo && (
              <button type="button" className="btn btn-secondary w-100 mb-3 gap-2" onClick={fillDemoBuyer} disabled={processing}>
                <Icon name="wand-sparkles" size={16} />
                Preencher com dados fictícios
              </button>
            )}
            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="fullName">Nome completo</label>
              <input
                type="text"
                className={`form-control ${errors.fullName ? 'is-invalid' : ''}`}
                id="fullName"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (touched.fullName) {
                    validateField('fullName', e.target.value);
                  }
                }}
                onBlur={() => {
                  setTouched(prev => ({ ...prev, fullName: true }));
                  validateField('fullName', fullName);
                }}
                placeholder="Ex: João Silva"
                required
                disabled={processing}
                aria-invalid={!!errors.fullName}
                aria-describedby={errors.fullName ? 'fullName-error' : undefined}
              />
              {errors.fullName && (
                <div id="fullName-error" className="invalid-feedback d-block">
                  {errors.fullName}
                </div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="email">E-mail</label>
              <input
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                id="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (touched.email) {
                    validateField('email', e.target.value);
                  }
                  // Revalidar confirmação se já foi tocada
                  if (touched.emailConfirmation) {
                    validateField('emailConfirmation', emailConfirmation);
                  }
                }}
                onBlur={() => {
                  setTouched(prev => ({ ...prev, email: true }));
                  validateField('email', email);
                }}
                placeholder="seu@email.com"
                required
                disabled={processing}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
              {errors.email && (
                <div id="email-error" className="invalid-feedback d-block">
                  {errors.email}
                </div>
              )}
              <div className="form-text">Usado para identificar a sua compra</div>
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="emailConfirmation">Repita o e-mail</label>
              <input
                type="email"
                className={`form-control ${errors.emailConfirmation ? 'is-invalid' : ''}`}
                id="emailConfirmation"
                autoComplete="email"
                value={emailConfirmation}
                onChange={(e) => {
                  setEmailConfirmation(e.target.value);
                  if (touched.emailConfirmation) {
                    validateField('emailConfirmation', e.target.value);
                  }
                }}
                onBlur={() => {
                  setTouched(prev => ({ ...prev, emailConfirmation: true }));
                  validateField('emailConfirmation', emailConfirmation);
                }}
                placeholder="seu@email.com"
                required
                disabled={processing}
                aria-invalid={!!errors.emailConfirmation}
                aria-describedby={errors.emailConfirmation ? 'emailConfirmation-error' : undefined}
              />
              {errors.emailConfirmation && (
                <div id="emailConfirmation-error" className="invalid-feedback d-block">
                  {errors.emailConfirmation}
                </div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="cpf">CPF</label>
              <input
                type="text"
                className={`form-control ${errors.cpf ? 'is-invalid' : ''}`}
                id="cpf"
                inputMode="numeric"
                value={cpf}
                onChange={handleCpfChange}
                onBlur={() => {
                  setTouched(prev => ({ ...prev, cpf: true }));
                  validateField('cpf', cpf);
                }}
                placeholder="000.000.000-00"
                maxLength={14}
                required
                disabled={processing}
                aria-invalid={!!errors.cpf}
                aria-describedby={errors.cpf ? 'cpf-error' : undefined}
              />
              {errors.cpf && (
                <div id="cpf-error" className="invalid-feedback d-block">
                  {errors.cpf}
                </div>
              )}
              <div className="form-text">Necessário para emissão do ingresso</div>
            </div>
          </section>

          <section className={`card ${styles.section}`}>
            <h2>2. Pagamento</h2>
            {publishableKey ? (
              <StripePaymentForm
                eventId={params.id}
                quantity={quantity}
                unitPrice={unitPrice}
                feePercent={feePercent}
                ticketTypeId={ticketTypeId}
                couponCode={appliedDiscount > 0 ? couponCode : ""}
                appliedDiscount={appliedDiscount}
                buyerName={fullName}
                buyerEmail={email}
                buyerCpf={cpf}
                onSuccess={handlePaymentSuccess}
                onError={handlePaymentError}
                onLoading={handlePaymentLoading}
                disabled={!isFormValid || processing}
              />
            ) : (
              <div className="alert alert-danger">O pagamento está indisponível agora. Tente mais tarde ou fale com o atendimento.</div>
            )}
          </section>
        </div>

        <aside className={styles.aside}>
          <section className={`card ${styles.box}`} aria-labelledby="resumo">
            <h2 id="resumo">Resumo do pedido</h2>
            <p className="mb-3">
              <strong className="d-block">{eventData.eventName || eventData.organizerName}</strong>
              <span className="text-muted d-block">{formatEventDate(eventData.date, { weekday: "short", day: "2-digit", month: "long", year: "numeric" })}</span>
              <span className="text-muted d-block">{eventData.location}</span>
            </p>

            <dl className={styles.lines} aria-live="polite">
              <div><dt>{quantity} x {selectedTicketType?.label || "Ingresso"}</dt><dd>{brl(subtotal)}</dd></div>
              {appliedDiscount > 0 && <div className="text-success"><dt>Cupom {couponCode}</dt><dd>-{brl(appliedDiscount)}</dd></div>}
              {fee > 0 && <div><dt>Taxa de serviço ({feePercent}%)</dt><dd>{brl(fee)}</dd></div>}
              <div className={styles.total}><dt>Total a pagar</dt><dd>{brl(totalWithDiscount)}<ApproxPrice value={totalWithDiscount} /></dd></div>
            </dl>

            {fee > 0 && <p className="tx-allin"><Icon name="circle-check" size={20} /><span>Preço final já inclui todas as taxas. Sem surpresas!</span></p>}

            <label className="form-label fw-semibold" htmlFor="coupon">Tem um cupom de desconto?</label>
            <div className="d-flex gap-2">
              <input
                id="coupon"
                type="text"
                autoComplete="off"
                className={`form-control ${couponError ? "is-invalid" : ""}`}
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  setCouponError(null);
                  if (appliedDiscount > 0) setAppliedDiscount(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyCoupon();
                  }
                }}
                aria-invalid={!!couponError}
                aria-describedby="coupon-status"
                disabled={processing || validatingCoupon}
              />
              <button
                type="button"
                className="btn btn-secondary flex-shrink-0"
                style={{ minWidth: 96 }}
                onClick={handleApplyCoupon}
                disabled={!couponCode.trim() || validatingCoupon || processing}
              >
                {validatingCoupon ? <span className="spinner-border spinner-border-sm" aria-label="Validando" /> : "Aplicar"}
              </button>
            </div>
            <p id="coupon-status" role="status" className={`small mt-1 mb-0 ${couponError ? "text-danger" : "text-success"}`}>
              {couponError || (appliedDiscount > 0 ? `Desconto de ${brl(appliedDiscount)} aplicado` : "")}
            </p>
            <p className={styles.note}><Icon name="shield-check" size={16} />Este é o valor final, sem cobranças adicionais</p>
            <TrustBadges />
          </section>
        </aside>
      </div>
    </div>
  );
}
