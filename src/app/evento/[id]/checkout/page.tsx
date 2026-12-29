"use client";

import { formatEventDate } from "@/utils/dateUtils";
import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import StripePaymentForm from "@/components/StripePaymentForm";
import { CouponInput } from "@/components/CouponInput";
import { useToast } from "@/components/Toast";
import { validateEmail, validateCPF } from "@/utils/validation";
import type { EventData } from "@/types/event";
import type { User } from "firebase/auth";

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
      const ref = doc(db, "events", params.id);
      const snap = await getDoc(ref);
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
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef", paddingTop: "100px" }}>
        <div className="d-flex align-items-center gap-2 text-muted">
          <span className="me-2">Carregando...</span>
          <div className="spinner-border text-primary" role="status"></div>
        </div>
      </div>
    );
  }

  if (!eventData) {
    return null;
  }

  return (
    <div className="min-vh-100" style={{ background: "#fff7ef", paddingTop: "100px", paddingBottom: "50px" }}>
      <div className="container" style={{ maxWidth: 1200 }}>
        <div className="mb-4">
          <button 
            className="btn btn-link text-decoration-none p-0 mb-2" 
            onClick={() => router.push(`/evento/${params.id}`)}
            style={{ color: "#ff7a00" }}
          >
            <i className="fas fa-arrow-left me-2"></i>
            Voltar para o evento
          </button>
          <h2 className="m-0">Finalizar Compra</h2>
        </div>

        <div className="row g-4">
          {/* Coluna Esquerda - Formulário */}
          <div className="col-lg-7">
            <div className="card shadow-sm border-0">
              <div className="card-body p-4">
                {/* Passo 1: Seus Dados */}
                <div className="mb-4">
                  <h5 className="mb-3">
                    <span className="badge bg-warning text-dark me-2">1</span>
                    Seus Dados
                  </h5>
                  {isDemo && (
                    <button type="button" className="btn btn-outline-dark w-100 mb-3" onClick={fillDemoBuyer} disabled={processing}>
                      <i className="fas fa-wand-magic-sparkles me-2" aria-hidden="true"></i>
                      Preencher com dados fictícios
                    </button>
                  )}
                  
                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Nome Completo <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-control ${errors.fullName ? 'is-invalid' : touched.fullName && fullName.trim() ? 'is-valid' : ''}`}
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
                    <label className="form-label fw-semibold">
                      E-mail <span className="text-danger">*</span>
                    </label>
                    <input
                      type="email"
                      className={`form-control ${errors.email ? 'is-invalid' : touched.email && email.trim() && !errors.email ? 'is-valid' : ''}`}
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
                    <div className="form-text">Usado para identificar a compra e criar sua conta depois</div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Confirmação de E-mail <span className="text-danger">*</span>
                    </label>
                    <input
                      type="email"
                      className={`form-control ${errors.emailConfirmation ? 'is-invalid' : touched.emailConfirmation && emailConfirmation.trim() && !errors.emailConfirmation ? 'is-valid' : ''}`}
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
                    <label className="form-label fw-semibold">
                      CPF <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-control ${errors.cpf ? 'is-invalid' : touched.cpf && cpf.trim() && !errors.cpf ? 'is-valid' : ''}`}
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
                </div>

                {/* Passo 2: Pagamento */}
                <div className="mb-4">
                  <h5 className="mb-3">
                    <span className="badge bg-warning text-dark me-2">2</span>
                    Pagamento
                  </h5>
                  
                  {publishableKey ? (
                      <StripePaymentForm
                        eventId={params.id}
                        quantity={quantity}
                        unitPrice={unitPrice}
                        feePercent={feePercent}
                        ticketTypeId={ticketTypeId}
                        couponCode={couponCode}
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
                    <div className="alert alert-warning">
                      Configuração Stripe ausente. Contate o suporte.
                    </div>
                  )}
                </div>

                {/* Passo 3: Concluir (botão já está no StripePaymentForm) */}
              </div>
            </div>
          </div>

          {/* Coluna Direita - Resumo (Sticky) */}
          <div className="col-lg-5">
            <div className="sticky-top" style={{ top: "120px" }}>
              <div className="card shadow-sm border-0" style={{ borderTop: "4px solid #ff7a00" }}>
                <div className="card-body p-4">
                  <h5 className="card-title mb-4">
                    <i className="fas fa-receipt me-2"></i>
                    Resumo do Pedido
                  </h5>

                  <div className="mb-3">
                    <div className="d-flex align-items-start gap-2 mb-2">
                      <i className="fas fa-calendar-alt text-muted mt-1"></i>
                      <div>
                        <strong>{eventData.eventName || eventData.organizerName}</strong>
                        <div className="text-muted small">{formatEventDate(eventData.date)}</div>
                        <div className="text-muted small">{eventData.location}</div>
                      </div>
                    </div>
                  </div>

                  <hr />

                  {/* Resumo de Preços - Grid System Profissional */}
                  <div className="mb-3 p-3 rounded" style={{ 
                    background: "#f8f9fa",
                    border: "1px solid #dee2e6"
                  }}>
                    {/* Header */}
                    <div className="mb-3 pb-2" style={{ borderBottom: "1px solid #dee2e6" }}>
                      <h6 className="mb-0 fw-semibold small" style={{ color: "#495057", fontSize: "0.875rem" }}>
                        <i className="fas fa-shopping-cart me-2" style={{ color: "#ff7a00" }}></i>
                        Detalhamento
                      </h6>
                    </div>
                    
                    {/* Grid: 2 colunas consistentes */}
                    <div className="row g-2 mb-2">
                      <div className="col-7">
                        <span className="text-muted small" style={{ fontSize: "0.8rem" }}>
                          {selectedTicketType?.label || "Ingresso Padrão"} x {quantity}
                        </span>
                      </div>
                      <div className="col-5 text-end">
                        <span className="fw-semibold small" style={{ 
                          color: "#495057", 
                          fontSize: "0.8rem",
                          whiteSpace: "nowrap",
                          display: "inline-block"
                        }}>
                          {(unitPrice * quantity).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                    </div>
                    
                    <div className="row g-2 mb-2">
                      <div className="col-7">
                        <span className="text-muted small" style={{ fontSize: "0.8rem" }}>Subtotal:</span>
                      </div>
                      <div className="col-5 text-end">
                        <span className="fw-semibold small" style={{ 
                          color: "#495057", 
                          fontSize: "0.8rem",
                          whiteSpace: "nowrap",
                          display: "inline-block"
                        }}>
                          {subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                    </div>
                    
                    {fee > 0 && (
                      <div className="row g-2 mb-2">
                        <div className="col-7">
                          <span className="text-muted small d-flex align-items-center gap-1" style={{ fontSize: "0.8rem" }}>
                            Taxa de serviço ({feePercent}%)
                            <i 
                              className="fas fa-info-circle" 
                              style={{ fontSize: "0.7rem", color: "#6c757d", cursor: "help" }}
                              title="Taxa que cobre os custos operacionais da plataforma"
                            ></i>
                          </span>
                        </div>
                        <div className="col-5 text-end">
                          <span className="fw-semibold small" style={{ 
                            color: "#495057", 
                            fontSize: "0.8rem",
                            whiteSpace: "nowrap",
                            display: "inline-block"
                          }}>
                            {fee.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </span>
                        </div>
                      </div>
                    )}
                    
                    {appliedDiscount > 0 && (
                      <div className="row g-2 mb-2">
                        <div className="col-7">
                          <span className="text-success small d-flex align-items-center gap-1" style={{ fontSize: "0.8rem" }}>
                            <i className="fas fa-ticket-alt"></i>
                            Desconto (cupom)
                          </span>
                        </div>
                        <div className="col-5 text-end">
                          <span className="fw-semibold text-success small" style={{ 
                            fontSize: "0.8rem",
                            whiteSpace: "nowrap",
                            display: "inline-block"
                          }}>
                            -{appliedDiscount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </span>
                        </div>
                      </div>
                    )}
                    
                    {fee > 0 && (
                      <div className="alert alert-success py-2 px-2 mt-2 mb-0" style={{ 
                        fontSize: "0.75rem", 
                        borderRadius: "6px",
                        border: "1px solid rgba(40, 167, 69, 0.2)",
                        background: "rgba(40, 167, 69, 0.1)"
                      }}>
                        <i className="fas fa-check-circle me-1"></i>
                        Preço final já inclui todas as taxas. Sem surpresas!
                      </div>
                    )}
                  </div>

                  <hr />

                  {/* Campo de Cupom */}
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      <i className="fas fa-ticket-alt me-1"></i>
                      Tem um cupom de desconto?
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Digite o código"
                        value={couponCode}
                        onChange={(e) => {
                          setCouponCode(e.target.value.toUpperCase());
                          if (appliedDiscount > 0) {
                            setAppliedDiscount(0);
                            setCouponError(null);
                          }
                        }}
                        disabled={processing || validatingCoupon}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-warning"
                        onClick={handleApplyCoupon}
                        disabled={!couponCode.trim() || validatingCoupon || processing}
                      >
                        {validatingCoupon ? (
                          <span className="spinner-border spinner-border-sm" role="status"></span>
                        ) : (
                          "Aplicar"
                        )}
                      </button>
                    </div>
                    {couponError && (
                      <div className="text-danger small mt-1">
                        <i className="fas fa-exclamation-triangle me-1"></i>
                        {couponError}
                      </div>
                    )}
                    {appliedDiscount > 0 && (
                      <div className="text-success small mt-1">
                        <i className="fas fa-check-circle me-1"></i>
                        Cupom aplicado! Desconto de {appliedDiscount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </div>
                    )}
                  </div>

                  <hr />

                  {/* Total - Destaque Máximo (Hierarquia Visual) */}
                  <div className="mb-3 p-4 rounded" style={{ 
                    background: "linear-gradient(135deg, rgba(255, 122, 0, 0.12) 0%, rgba(255, 193, 7, 0.08) 100%)",
                    border: "2px solid rgba(255, 122, 0, 0.3)",
                    boxShadow: "0 2px 8px rgba(255, 122, 0, 0.15)"
                  }}>
                    <div className="row g-2 align-items-center">
                      <div className="col-7">
                        <strong className="fw-bold" style={{ fontSize: "1.1rem", color: "#212529" }}>
                          Total a pagar:
                        </strong>
                      </div>
                      <div className="col-5 text-end">
                        <strong className="fw-bold" style={{ 
                          fontSize: "1.6rem", 
                          color: "#ff7a00",
                          textShadow: "0 1px 3px rgba(255, 122, 0, 0.2)",
                          whiteSpace: "nowrap",
                          display: "inline-block"
                        }}>
                          {totalWithDiscount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </strong>
                      </div>
                    </div>
                  </div>
                  
                  {/* Badge de Garantia - Feedback Positivo */}
                  <div className="text-center mb-3 p-2 rounded" style={{ 
                    background: "rgba(0, 123, 255, 0.08)",
                    border: "1px solid rgba(0, 123, 255, 0.2)"
                  }}>
                    <i className="fas fa-shield-alt me-2" style={{ color: "#007bff" }}></i>
                    <span className="small fw-semibold" style={{ fontSize: "0.8rem", color: "#495057" }}>
                      Este é o valor final. Não haverá cobranças adicionais.
                    </span>
                  </div>

                  {/* Ícones de Confiança */}
                  <div className="text-center pt-3 border-top">
                    <div className="d-flex align-items-center justify-content-center gap-3 text-muted small">
                      <div className="d-flex align-items-center gap-1">
                        <i className="fas fa-lock"></i>
                        <span>100% Seguro</span>
                      </div>
                      <div className="d-flex align-items-center gap-1">
                        <i className="fas fa-shield-alt"></i>
                        <span>Garantia</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

