"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { FavoriteButton } from "@/components/FavoriteButton";
import dynamic from "next/dynamic";
import { useToast } from "@/components/Toast";
import { OrganizerRating } from "@/components/OrganizerRating";
import { EventStructuredData } from "@/components/StructuredData";
import { ShareButton } from "@/components/ShareButton";
import { AddToCalendar } from "@/components/AddToCalendar";
import { AgeRatingBadge } from "@/components/AgeRatingBadge";
import { AgeRestrictionModal } from "@/components/AgeRestrictionModal";
import { validateAgeAccess } from "@/utils/ageValidation";
import type { EventData } from "@/types/event";

const MapContainer = dynamic(() => import("react-leaflet").then(m => m.MapContainer), { ssr: false }) as any;
const TileLayer = dynamic(() => import("react-leaflet").then(m => m.TileLayer), { ssr: false }) as any;
const Marker = dynamic(() => import("react-leaflet").then(m => m.Marker), { ssr: false });

export default function EventDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg] = useState<string | null>(null);
  const [eventData, setEventData] = useState<EventData | null>(null);
  const [qty, setQty] = useState(1);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [shortAddress, setShortAddress] = useState<string>("");
  const [userBirthDate, setUserBirthDate] = useState<string | null>(null);
  const [showAgeRestrictionModal, setShowAgeRestrictionModal] = useState(false);
  const { error: toastError } = useToast();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.replace("/login");
        return;
      }
      
      // Buscar data de nascimento do usuário
      try {
        const userRef = doc(db, "users", u.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          if (userData.birthDate) {
            setUserBirthDate(userData.birthDate);
          }
        }
      } catch (err) {
        console.error("Erro ao buscar data de nascimento:", err);
      }
      
      const ref = doc(db, "events", params.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        setError("Evento não encontrado");
        setLoading(false);
        return;
      }
      const payload = { id: snap.id, ...snap.data() } as EventData;
      setEventData(payload);
      // Se tiver coordenadas, buscar endereço resumido
      if (payload?.latitude && payload?.longitude) {
        try {
          const res = await fetch(`/api/geocode?lat=${payload.latitude}&lon=${payload.longitude}`);
          const data = await res.json();
          const full = data?.display_name || data?.[0]?.display_name || "";
          if (full) {
            const parts = full.split(",").map((s: string) => s.trim());
            setShortAddress(parts.slice(0, 3).join(", "));
          }
        } catch {}
      }
      setLoading(false);
    });
    return () => unsub();
  }, [params.id, router]);


  const ticketTypes: Array<{ id: string; label: string; price: number; tickets?: number }> = useMemo(() => {
    const arr = Array.isArray(eventData?.ticketTypes) ? eventData.ticketTypes : [];
    return arr.map((x) => ({ id: x.id, label: x.label, price: Number(x.price || eventData?.price || 0), tickets: x.tickets }));
  }, [eventData]);

  const unitPrice = useMemo(() => {
    const fallback = Number(eventData?.price || 0);
    if (!selectedTypeId) return ticketTypes[0]?.price ?? fallback;
    const found = ticketTypes.find(t => t.id === selectedTypeId);
    return found?.price ?? fallback;
  }, [selectedTypeId, ticketTypes, eventData]);

  const feePercent = Number(eventData?.feePercent || 0);
  const total = useMemo(() => {
    const subtotal = unitPrice * qty;
    const fee = subtotal * (feePercent / 100);
    return subtotal + fee;
  }, [unitPrice, qty, feePercent]);

  function getAvailableTicketsForSelection(): number {
    const globalAvailable = Number(eventData?.tickets || 0);
    if (!selectedTypeId) return globalAvailable;
    const selectedType = ticketTypes.find(t => t.id === selectedTypeId);
    const typeAvailable = Number(selectedType?.tickets ?? NaN);
    return Number.isFinite(typeAvailable) ? typeAvailable : globalAvailable;
  }

  function handleOpenPayment() {
    const requested = Number(qty);
    const available = getAvailableTicketsForSelection();
    if (!Number.isFinite(requested) || requested < 1) {
      const msg = "Informe uma quantidade válida (mínimo 1).";
      setError(msg);
      try { toastError("Quantidade inválida", msg); } catch {}
      return;
    }
    if (available < requested) {
      const msg = `Quantidade indisponível. Restam apenas ${available} ingresso(s).`;
      setError(msg);
      try { toastError("Quantidade indisponível", msg); } catch {}
      return;
    }
    
    // Validar idade se houver classificação indicativa
    if (eventData?.ageRating && eventData.ageRating !== "L") {
      const validation = validateAgeAccess(userBirthDate, eventData.ageRating);
      if (!validation.allowed) {
        setShowAgeRestrictionModal(true);
        return;
      }
    }
    
    setError(null);
    // Redirecionar para página de checkout
    const queryParams = new URLSearchParams({
      qty: qty.toString(),
    });
    if (selectedTypeId) {
      queryParams.set('ticketType', selectedTypeId);
    }
    router.push(`/evento/${params.id}/checkout?${queryParams.toString()}`);
  }

  const availableTickets = getAvailableTicketsForSelection();
  const isSoldOut = availableTickets <= 0;
  const isDisabled = saving || isSoldOut || eventData?.active === false;

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef" }}>
        <div className="d-flex align-items-center gap-2 text-muted">
          <span className="me-2">Carregando evento...</span>
          <div className="spinner-border text-primary" role="status" aria-label="Carregando"></div>
        </div>
      </div>
    );
  }

  if (error && !eventData) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef" }}>
        <div className="text-center">
          <div className="text-danger mb-3">
            <i className="fas fa-exclamation-triangle fa-3x"></i>
          </div>
          <h5 className="text-danger">{error}</h5>
          <button className="btn btn-brand" onClick={() => router.push("/evento")}>
            Voltar aos Eventos
          </button>
        </div>
      </div>
    );
  }

  if (!eventData) return null;

  return (
    <div className="min-vh-100 event-details-page" style={{ background: "#fff7ef", paddingTop: 'clamp(60px, 10vw, 80px)' }}>
      {/* Structured Data para SEO */}
      <EventStructuredData event={{
        id: eventData.id,
        eventName: eventData.eventName || "Evento",
        description: eventData.description,
        location: eventData.location,
        date: eventData.date,
        price: eventData.price,
        imageUrl: eventData.imageUrl,
        organizerName: eventData.organizerName,
        category: eventData.category,
      }} />
      
      {/* Seção Herói - Conforme Prompt 3 */}
      <div className="hero-section" style={{ 
        height: 'clamp(300px, 50vh, 400px)', 
        background: `linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)`,
        position: 'relative',
        overflow: 'hidden',
        marginTop: '-clamp(60px, 10vw, 80px)' // Compensar padding-top
      }}>
        {eventData?.imageUrl ? (
          <Image 
            src={eventData.imageUrl} 
            alt={eventData?.eventName || "Evento"} 
            fill
            style={{ 
              objectFit: 'cover',
              opacity: 0.8
            }} 
          />
        ) : (
          <div className="d-flex align-items-center justify-content-center h-100 text-white">
            <i className="fas fa-calendar-alt fa-5x opacity-50"></i>
          </div>
        )}
        
        {/* Overlay com informações do evento */}
        <div className="position-absolute bottom-0 start-0 end-0 p-4" style={{
          background: 'linear-gradient(transparent, rgba(0,0,0,0.8))'
        }}>
          <div className="container" style={{ maxWidth: 1200 }}>
            <div className="row">
              <div className="col-lg-8">
                <div className="d-flex align-items-center gap-3 mb-2 flex-wrap">
                  <h1 className="text-white mb-0" style={{ fontSize: 'clamp(1.5rem, 6vw, 2.5rem)', fontWeight: '700' }}>
                    {eventData?.eventName || eventData?.organizerName || "Evento"}
                  </h1>
                  {eventData?.ageRating && (
                    <AgeRatingBadge 
                      rating={eventData.ageRating} 
                      position="detail"
                      reason={eventData.ageRatingReason}
                    />
                  )}
                </div>
                <div className="d-flex align-items-center gap-4 text-white flex-wrap" style={{ fontSize: 'clamp(0.875rem, 3vw, 1rem)' }}>
                  <div className="d-flex align-items-center gap-2">
                    <i className="fas fa-map-marker-alt"></i>
                    <span>{shortAddress || eventData?.location}</span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <i className="fas fa-calendar"></i>
                    <span>{eventData?.date}</span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <i className="fas fa-ticket-alt"></i>
                    <span>{availableTickets} ingresso{availableTickets !== 1 ? 's' : ''} disponível{availableTickets !== 1 ? 'is' : ''}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Botões de Ação */}
        <div className="position-absolute top-0 end-0 m-4 d-flex flex-column gap-2" style={{ zIndex: 10 }}>
          <FavoriteButton 
            eventId={params.id} 
            eventName={eventData?.eventName || eventData?.organizerName || "Evento"}
            size="lg"
          />
          <ShareButton 
            event={{
              id: params.id,
              eventName: eventData?.eventName || "Evento",
              description: eventData?.description,
              imageUrl: eventData?.imageUrl,
            }}
          />
        </div>
      </div>

      {/* Layout de Duas Colunas - Conforme Prompt 3 */}
      <div className="container py-4 event-details-container" style={{ maxWidth: 1200, position: 'relative', zIndex: 1 }}>
        <div className="row g-4">
          
          {/* Coluna Esquerda - Informação */}
          <div className="col-lg-8">
            <div className="fade-in">
              
              {/* Sobre o Evento */}
              <div className="card mb-4">
                <div className="card-body p-4">
                  <h4 className="section-heading mb-3">Sobre o Evento</h4>
                  <p className="text-muted mb-3">
                    {eventData?.description || "Descrição não disponível para este evento."}
                  </p>
                  
                  {/* Informações do Organizador */}
                  {eventData?.organizerName && eventData?.organizerUid && (
                    <div className="mb-4 p-3 rounded" style={{ 
                      background: "linear-gradient(135deg, rgba(255, 122, 0, 0.05) 0%, rgba(255, 193, 7, 0.05) 100%)",
                      border: "1px solid rgba(255, 122, 0, 0.15)"
                    }}>
                      <h6 className="fw-bold mb-3" style={{ color: "#343a40" }}>
                        <i className="fas fa-building me-2" style={{ color: "#ff7a00" }}></i>
                        Organizador
                      </h6>
                      <div className="mb-3">
                        <Link 
                          href={`/organizador/${eventData.organizerUid}`}
                          className="text-decoration-none d-inline-flex align-items-center gap-2"
                          style={{ 
                            color: "#ff7a00",
                            fontSize: "1.1rem",
                            fontWeight: "600",
                            transition: "all 0.2s ease"
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = "#e96e00";
                            e.currentTarget.style.transform = "translateX(4px)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = "#ff7a00";
                            e.currentTarget.style.transform = "translateX(0)";
                          }}
                        >
                          <span>{eventData.organizerName}</span>
                          <i className="fas fa-arrow-right small"></i>
                        </Link>
                      </div>
                      <div className="mb-2">
                        <OrganizerRating organizerUid={eventData.organizerUid} />
                      </div>
                      <div className="form-text small mt-2">
                        <i className="fas fa-info-circle me-1"></i>
                        Clique para ver outros eventos deste organizador
                      </div>
                    </div>
                  )}
                  
                  {/* Detalhes do Evento */}
                  <div className="row g-3">
                    <div className="col-md-6">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <i className="fas fa-map-marker-alt text-primary-brand"></i>
                        <span className="fw-600">Local</span>
                      </div>
                      <p className="text-muted mb-0">{shortAddress || eventData?.location}</p>
                    </div>
                    <div className="col-md-6">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <i className="fas fa-calendar text-primary-brand"></i>
                        <span className="fw-600">Data</span>
                      </div>
                      <p className="text-muted mb-0">{eventData?.date}</p>
                    </div>
                    <div className="col-md-6">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <i className="fas fa-ticket-alt text-primary-brand"></i>
                        <span className="fw-600">Capacidade</span>
                      </div>
                      <p className="text-muted mb-0">{eventData?.tickets} ingressos</p>
                    </div>
                    <div className="col-md-6">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <i className="fas fa-tag text-primary-brand"></i>
                        <span className="fw-600">Categoria</span>
                      </div>
                      <p className="text-muted mb-0">{eventData?.category || "Não especificada"}</p>
                    </div>
                  </div>

                  {/* Adicionar ao Calendário */}
                  <div className="mt-4">
                    <AddToCalendar
                      eventName={eventData?.eventName || "Evento"}
                      date={eventData?.date || ""}
                      location={eventData?.location || ""}
                      description={eventData?.description}
                    />
                  </div>
                </div>
              </div>

              {/* Mapa Interativo */}
              {eventData?.latitude && eventData?.longitude && (
                <div className="card mb-4">
                  <div className="card-body p-4">
                    <h4 className="section-heading mb-3">Localização</h4>
                    <MapContainer
                      center={[Number(eventData.latitude), Number(eventData.longitude)] as [number, number]}
                      zoom={13}
                      style={{ height: 300, width: "100%", borderRadius: 12 }}
                      scrollWheelZoom={false}
                      dragging={true}
                      touchZoom={true}
                      doubleClickZoom={false}
                      boxZoom={false}
                      keyboard={false}
                      key={`map-${eventData.id}`}
                    >
                      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>' />
                      <AsyncMarker lat={Number(eventData.latitude)} lon={Number(eventData.longitude)} />
                    </MapContainer>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita - Box de Compra Sticky - Conforme Prompt 3 */}
          <div className="col-lg-4">
            <div className="sticky-top purchase-box-sticky" style={{ top: '100px' }}>
              <div className="card purchase-box fade-in" style={{ animationDelay: '0.1s' }}>
                <div className="card-body p-4">
                  {/* Collapse toggle */}
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h4 className="section-heading m-0">Garanta seu Ingresso</h4>
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      type="button"
                      data-bs-toggle="collapse"
                      data-bs-target="#purchaseBoxCollapse"
                      aria-expanded="true"
                      aria-controls="purchaseBoxCollapse"
                    >
                      Mostrar/Ocultar
                    </button>
                  </div>
                  <div id="purchaseBoxCollapse" className="collapse show">
                  <h4 className="section-heading mb-4">Garanta seu Ingresso</h4>
                  
                  {/* Seleção de Tipo de Ingresso */}
                  {ticketTypes.length > 0 && (
                    <div className="mb-4">
                      <label className="form-label fw-600">Tipo de ingresso</label>
                      <select 
                        className="form-select" 
                        value={selectedTypeId ?? (ticketTypes[0]?.id || "")} 
                        onChange={(e)=> setSelectedTypeId(e.target.value)}
                        disabled={isDisabled}
                      >
                        {ticketTypes.map(tt => (
                          <option key={tt.id} value={tt.id}>
                            {tt.label} — {tt.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Seleção de Quantidade */}
                  <div className="mb-4">
                    <label className="form-label fw-600">Quantidade</label>
                    <div className="d-flex align-items-center gap-2">
                      <button 
                        className="btn btn-outline-secondary"
                        onClick={() => setQty(Math.max(1, qty - 1))}
                        disabled={isDisabled || qty <= 1}
                        style={{ width: '40px', height: '40px' }}
                      >
                        <i className="fas fa-minus"></i>
                      </button>
                      <input 
                        type="number" 
                        min={1} 
                        max={availableTickets}
                        className="form-control text-center" 
                        style={{ maxWidth: '80px' }}
                        value={qty} 
                        onChange={(e)=>setQty(Number(e.target.value))}
                        disabled={isDisabled}
                      />
                      <button 
                        className="btn btn-outline-secondary"
                        onClick={() => setQty(Math.min(availableTickets, qty + 1))}
                        disabled={isDisabled || qty >= availableTickets}
                        style={{ width: '40px', height: '40px' }}
                      >
                        <i className="fas fa-plus"></i>
                      </button>
                    </div>
                    <small className="text-muted">
                      {availableTickets} ingresso{availableTickets !== 1 ? 's' : ''} disponível{availableTickets !== 1 ? 'is' : ''}
                    </small>
                  </div>

                  {/* Feedback de Preço em Tempo Real - Transparência Total (Grid System + Psicologia das Cores) */}
                  <div className="mb-4 price-summary" style={{ 
                    background: "linear-gradient(135deg, rgba(255, 122, 0, 0.08) 0%, rgba(255, 193, 7, 0.05) 100%)",
                    borderRadius: "12px",
                    border: "2px solid rgba(255, 122, 0, 0.2)",
                    padding: "20px",
                    boxShadow: "0 2px 8px rgba(255, 122, 0, 0.1)"
                  }}>
                    {/* Header - Hierarquia Visual */}
                    <div className="mb-3 pb-2" style={{ borderBottom: "1px solid rgba(255, 122, 0, 0.15)" }}>
                      <h6 className="mb-0 fw-bold" style={{ color: "#343a40", fontSize: "0.95rem" }}>
                        <i className="fas fa-receipt me-2" style={{ color: "#ff7a00" }}></i>
                        Resumo do Pedido
                      </h6>
                    </div>
                    
                    {/* Grid System: 2 colunas (Label | Valor) */}
                    <div className="row g-2 mb-2">
                      <div className="col-7">
                        <span className="text-muted small" style={{ fontSize: "0.875rem" }}>
                          Preço base ({qty} ingresso{qty > 1 ? 's' : ''})
                        </span>
                      </div>
                      <div className="col-5 text-end">
                        <span className="fw-semibold" style={{ 
                          color: "#495057", 
                          fontSize: "0.875rem",
                          whiteSpace: "nowrap",
                          display: "inline-block"
                        }}>
                          {(unitPrice * qty).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                    </div>
                    
                    {feePercent > 0 && (
                      <>
                        <div className="row g-2 mb-2">
                          <div className="col-7">
                            <span className="text-muted small d-flex align-items-center gap-1" style={{ fontSize: "0.875rem" }}>
                              Taxa de serviço ({feePercent}%)
                              <i 
                                className="fas fa-info-circle" 
                                style={{ fontSize: "0.75rem", color: "#6c757d", cursor: "help" }}
                                title="Taxa que cobre os custos operacionais da plataforma (processamento de pagamento, segurança e manutenção do sistema)"
                              ></i>
                            </span>
                          </div>
                          <div className="col-5 text-end">
                            <span className="fw-semibold" style={{ 
                              color: "#495057", 
                              fontSize: "0.875rem",
                              whiteSpace: "nowrap",
                              display: "inline-block"
                            }}>
                              {(unitPrice * qty * (feePercent/100)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </span>
                          </div>
                        </div>
                        {/* Feedback Positivo - Cor Verde (Confiança) */}
                        <div className="alert alert-success py-2 px-3 mb-3" style={{ 
                          fontSize: "0.8rem", 
                          borderRadius: "6px",
                          border: "1px solid rgba(40, 167, 69, 0.2)",
                          background: "rgba(40, 167, 69, 0.1)"
                        }}>
                          <i className="fas fa-check-circle me-2"></i>
                          <strong>Preço final já inclui todas as taxas.</strong> Sem surpresas!
                        </div>
                      </>
                    )}
                    
                    {/* Divisor Visual - Hierarquia */}
                    <hr className="my-3" style={{ borderColor: "rgba(255, 122, 0, 0.25)", borderWidth: "1px" }} />
                    
                    {/* Total - Destaque Visual (Hierarquia Máxima) */}
                    <div className="row g-2 align-items-center">
                      <div className="col-7">
                        <span className="fw-bold" style={{ fontSize: "1rem", color: "#212529" }}>
                          Total a pagar:
                        </span>
                      </div>
                      <div className="col-5 text-end">
                        <span className="fw-bold" style={{ 
                          fontSize: "1.5rem", 
                          color: "#ff7a00",
                          textShadow: "0 1px 2px rgba(255, 122, 0, 0.1)",
                          whiteSpace: "nowrap",
                          display: "inline-block"
                        }}>
                          {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                    </div>
                    
                    {/* Badge de Confiança - Cor Laranja (Segurança) */}
                    <div className="mt-3 pt-2" style={{ borderTop: "1px solid rgba(255, 122, 0, 0.1)" }}>
                      <div className="d-flex align-items-center justify-content-center gap-2">
                        <i className="fas fa-shield-alt" style={{ color: "#ff7a00", fontSize: "0.9rem" }}></i>
                        <span className="small text-muted" style={{ fontSize: "0.75rem" }}>
                          Pagamento 100% seguro via Stripe
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Estados de Erro/Sucesso */}
                  {msg && <div className="alert alert-success py-2 mb-3">{msg}</div>}
                  {error && <div className="alert alert-danger py-2 mb-3">{error}</div>}

                  {/* Botão de Compra com Estado Desativado - Princípio das Restrições de Norman */}
                  <button 
                    className={`btn w-100 mb-3 ${isDisabled ? 'btn-disabled' : 'btn-brand'}`}
                    onClick={handleOpenPayment} 
                    disabled={isDisabled}
                    style={{ 
                      height: '50px',
                      fontSize: '1.1rem',
                      fontWeight: '600'
                    }}
                  >
                    {saving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                        Processando...
                      </>
                    ) : isSoldOut ? (
                      <>
                        <i className="fas fa-times me-2"></i>
                        Ingressos Esgotados
                      </>
                    ) : eventData?.active === false ? (
                      <>
                        <i className="fas fa-ban me-2"></i>
                        Evento Inativo
                      </>
                    ) : (
                      <>
                        <i className="fas fa-shopping-cart me-2"></i>
                        Comprar Ingresso
                      </>
                    )}
                  </button>

                  {/* Ícones de Confiança */}
                  <div className="text-center">
                    <div className="d-flex align-items-center justify-content-center gap-3 text-muted">
                      <div className="d-flex align-items-center gap-1">
                        <i className="fas fa-lock"></i>
                        <small>100% Seguro</small>
                      </div>
                      <div className="d-flex align-items-center gap-1">
                        <i className="fas fa-shield-alt"></i>
                        <small>Garantia</small>
                      </div>
                      <div className="d-flex align-items-center gap-1">
                        <i className="fas fa-headset"></i>
                        <small>Suporte</small>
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
      
      {/* Modal de Restrição de Idade */}
      {eventData?.ageRating && (
        <AgeRestrictionModal
          isOpen={showAgeRestrictionModal}
          onClose={() => setShowAgeRestrictionModal(false)}
          rating={eventData.ageRating}
          userAge={userBirthDate ? validateAgeAccess(userBirthDate, eventData.ageRating).userAge : undefined}
          eventName={eventData.eventName}
          reason={eventData.ageRatingReason}
          onBuyForAdult={() => {
            setShowAgeRestrictionModal(false);
            // Permitir compra mesmo sendo menor (com responsabilidade do adulto)
            const queryParams = new URLSearchParams({
              qty: qty.toString(),
            });
            if (selectedTypeId) {
              queryParams.set('ticketType', selectedTypeId);
            }
            router.push(`/evento/${params.id}/checkout?${queryParams.toString()}`);
          }}
        />
      )}
    </div>
  );
}

function AsyncMarker({ lat, lon }: { lat: number; lon: number }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [icon, setIcon] = useState<any>(null);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const L = (await import("leaflet")).default;
        const ic = L.icon({
          iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
          shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
        });
        if (mounted) setIcon(ic);
      } catch {}
    })();
    return () => { mounted = false; };
  }, []);
  if (!icon) return null;
  // Marker is a dynamic component
  return <Marker position={[lat, lon]} icon={icon} />;
}


