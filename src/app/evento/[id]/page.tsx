"use client";

import { ApproxPrice } from "@/components/ApproxPrice";
import { Icon, iconTone, type IconName } from "@/components/Icon";
import { TrustBadges } from "@/components/TrustBadges";
import { formatEventDate } from "@/utils/dateUtils";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { OrganizerAvatar } from "@/components/OrganizerAvatar";
import { EmptyState } from "@/components/EmptyState";
import { Skeleton } from "@/components/Skeleton";
import { categoryIcon } from "@/constants";
import type { EventData } from "@/types/event";
import styles from "./evento.module.css";

function Fact({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <div>
      <span data-tone={iconTone(icon)} aria-hidden="true"><Icon name={icon} size={22} /></span>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const MapContainer = dynamic(() => import("react-leaflet").then(m => m.MapContainer), { ssr: false }) as any;
const TileLayer = dynamic(() => import("react-leaflet").then(m => m.TileLayer), { ssr: false }) as any;
const Marker = dynamic(() => import("react-leaflet").then(m => m.Marker), { ssr: false });

export default function EventDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventData, setEventData] = useState<EventData | null>(null);
  const [qty, setQty] = useState(1);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [shortAddress, setShortAddress] = useState<string>("");
  const [userBirthDate, setUserBirthDate] = useState<string | null>(null);
  const [showAgeRestrictionModal, setShowAgeRestrictionModal] = useState(false);
  const { error: toastError } = useToast();
  const boxRef = useRef<HTMLElement>(null);
  const [boxVisible, setBoxVisible] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      // Visitantes também veem o evento; a data de nascimento só existe para quem tem conta
      if (u) try {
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
      
      const snap = await getDoc(doc(db, "events", params.id)).catch((err) => {
        console.error("Erro ao carregar evento:", err);
        return null;
      });
      if (!snap) {
        setError("offline");
        setLoading(false);
        return;
      }
      if (!snap.exists()) {
        setError("Evento não encontrado");
        setLoading(false);
        return;
      }
      const payload = { id: snap.id, ...snap.data() } as EventData;
      setEventData(payload);
      setLoading(false);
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
  const isDisabled = isSoldOut || eventData?.active === false;

  // A barra de compra do celular some quando a caixa de compra está na tela
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(([entry]) => setBoxVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(box);
    return () => observer.disconnect();
  }, [loading]);

  if (loading) {
    return (
      <div aria-busy="true">
        <p role="status" className="visually-hidden">Carregando evento</p>
        <Skeleton height="clamp(320px, 48vh, 420px)" rounded={false} />
        <div className={`container ${styles.layout}`}>
          <div className="d-grid gap-4">
            <Skeleton height={220} style={{ borderRadius: 16 }} />
            <Skeleton height={140} style={{ borderRadius: 16 }} />
          </div>
          <div className={styles.aside}><Skeleton height={420} style={{ borderRadius: 16 }} /></div>
        </div>
      </div>
    );
  }

  if (!eventData) {
    const offline = error === "offline";
    return (
      <div className="tx-page">
        <EmptyState
          icon={offline ? "circle-alert" : "calendar-x"}
          title={offline ? "Não conseguimos carregar o evento" : "Evento não encontrado"}
          text={offline ? "Verifique sua conexão e tente de novo." : "Ele pode ter sido encerrado ou o link está incompleto."}
        >
          {offline
            ? <button className="btn btn-brand" onClick={() => window.location.reload()}>Tentar de novo</button>
            : <Link href="/evento" className="btn btn-brand">Ver todos os eventos</Link>}
        </EmptyState>
      </div>
    );
  }

  const name = eventData.eventName || eventData.organizerName || "Evento";
  const place = shortAddress || eventData.location;
  const date = formatEventDate(eventData.date, { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const activeType = selectedTypeId ?? ticketTypes[0]?.id;
  const buyLabel = isSoldOut ? "Ingressos esgotados" : eventData.active === false ? "Vendas encerradas" : "Comprar ingresso";

  return (
    <div className="event-details-page">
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

      <header className={styles.hero}>
        {eventData.imageUrl && <Image src={eventData.imageUrl} alt="" fill priority sizes="100vw" className={styles.photo} />}
        <div className={styles.shade} />
        <div className={styles.actions}>
          <FavoriteButton eventId={params.id} eventName={name} />
          <ShareButton event={{ id: params.id, eventName: name, description: eventData.description, imageUrl: eventData.imageUrl }} />
        </div>
        <div className={`container ${styles.heroContent}`}>
          {eventData.category && (
            <span className="badge badge-status-upcoming d-inline-flex align-items-center gap-2">
              <Icon name={categoryIcon(eventData.category)} size={16} />
              {eventData.category}
            </span>
          )}
          <h1 className={styles.title}>{name}</h1>
          <ul className={styles.meta}>
            <li><Icon name="calendar-days" size={20} />{date}</li>
            <li><Icon name="map-pin" size={20} />{place}</li>
            {!isSoldOut && <li><Icon name="ticket" size={20} />{availableTickets} {availableTickets === 1 ? "ingresso disponível" : "ingressos disponíveis"}</li>}
          </ul>
        </div>
      </header>

      <div className={`container ${styles.layout}`}>
        <div style={{ minWidth: 0 }}>
          <section className={`card ${styles.section}`}>
            <h2>Sobre o evento</h2>
            <p className={styles.text}>{eventData.description || "O organizador ainda não escreveu a descrição deste evento."}</p>
            <dl className={styles.facts}>
              <Fact icon="calendar-days" label="Data">{date}</Fact>
              <Fact icon="map-pin" label="Local">{place}</Fact>
              <Fact icon="ticket" label="Ingressos disponíveis">{isSoldOut ? "Esgotado" : availableTickets}</Fact>
              <Fact icon="tag" label="Categoria">{eventData.category || "Não especificada"}</Fact>
            </dl>
            {eventData.ageRating && (
              <div className="mt-4">
                <AgeRatingBadge rating={eventData.ageRating} position="detail" reason={eventData.ageRatingReason} />
              </div>
            )}
            <div className="mt-4">
              <AddToCalendar
                eventName={name}
                date={eventData.date || ""}
                location={eventData.location || ""}
                description={eventData.description}
              />
            </div>
          </section>

          {eventData.organizerName && eventData.organizerUid && (
            <section className={`card ${styles.section}`}>
              <h2>Quem organiza</h2>
              <div className={styles.organizer}>
                <OrganizerAvatar organizerUid={eventData.organizerUid} name={eventData.organizerName} size={56} />
                <div style={{ minWidth: 0 }}>
                  <strong className="d-block">{eventData.organizerName}</strong>
                  <OrganizerRating organizerUid={eventData.organizerUid} />
                </div>
                <Link href={`/organizador/${eventData.organizerUid}`} className="btn btn-secondary ms-auto flex-shrink-0">Ver perfil</Link>
              </div>
            </section>
          )}

          {eventData.latitude && eventData.longitude && (
            <section className={`card ${styles.section}`}>
              <h2>Como chegar</h2>
              <p className="d-flex align-items-center gap-2 mb-3"><Icon name="map-pin" size={20} />{place}</p>
              <MapContainer
                center={[Number(eventData.latitude), Number(eventData.longitude)] as [number, number]}
                zoom={13}
                style={{ height: 300, width: "100%", borderRadius: 12, zIndex: 0 }}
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
            </section>
          )}
        </div>

        <aside className={styles.aside}>
          <section ref={boxRef} id="comprar" className={`card ${styles.box}`} aria-labelledby="comprar-titulo">
            <h2 id="comprar-titulo">Garanta seu ingresso</h2>

            {ticketTypes.length > 0 && (
              <fieldset className={styles.types} disabled={eventData.active === false}>
                <legend className="visually-hidden">Tipo de ingresso</legend>
                {ticketTypes.map((type) => (
                  <label key={type.id} className={styles.type}>
                    <input
                      type="radio"
                      name="ticketType"
                      value={type.id}
                      checked={activeType === type.id}
                      onChange={() => {
                        setSelectedTypeId(type.id);
                        setQty(1);
                      }}
                    />
                    <span>{type.label}</span>
                    <strong>{brl(type.price)}</strong>
                  </label>
                ))}
              </fieldset>
            )}

            <div className={styles.qty}>
              <div>
                <span id="qtd" className="fw-semibold d-block">Quantidade</span>
                <small className="text-muted">
                  {isSoldOut ? "Esgotado" : `${availableTickets} ${availableTickets === 1 ? "disponível" : "disponíveis"}`}
                </small>
              </div>
              <div className={styles.stepper} role="group" aria-labelledby="qtd">
                <button type="button" className="btn btn-secondary" onClick={() => setQty(Math.max(1, qty - 1))} disabled={isDisabled || qty <= 1} aria-label="Tirar um ingresso">
                  <Icon name="minus" size={16} />
                </button>
                <output aria-live="polite">{qty}</output>
                <button type="button" className="btn btn-secondary" onClick={() => setQty(Math.min(availableTickets, qty + 1))} disabled={isDisabled || qty >= availableTickets} aria-label="Pôr mais um ingresso">
                  <Icon name="plus" size={16} />
                </button>
              </div>
            </div>

            <dl className={styles.lines}>
              <div><dt>{qty} {qty === 1 ? "ingresso" : "ingressos"}</dt><dd>{brl(unitPrice * qty)}</dd></div>
              {feePercent > 0 && <div><dt>Taxa de serviço ({feePercent}%)</dt><dd>{brl(total - unitPrice * qty)}</dd></div>}
              <div className={styles.total}><dt>Total a pagar</dt><dd>{brl(total)}<ApproxPrice value={total} /></dd></div>
            </dl>

            {feePercent > 0 && <p className="tx-allin"><Icon name="circle-check" size={20} /><span><strong>Preço final já inclui todas as taxas.</strong> Sem surpresas!</span></p>}

            {error && <p className="alert alert-danger py-2" role="alert">{error}</p>}

            <button type="button" className="btn btn-brand btn-lg w-100" onClick={handleOpenPayment} disabled={isDisabled}>{buyLabel}</button>
            <p className={styles.note}><Icon name="lock" size={16} />Pagamento 100% seguro via Stripe</p>
            <TrustBadges />
            <p className="text-center mb-0"><Link href="/meia-entrada" className="btn btn-link">Quem tem direito à meia-entrada</Link></p>
          </section>
        </aside>
      </div>

      {!boxVisible && !isDisabled && (
        <div className={`${styles.buyBar} tx-buybar`}>
          <p>{brl(total)}<small>{qty} {qty === 1 ? "ingresso" : "ingressos"}{feePercent > 0 ? ", com taxas" : ""}</small></p>
          <button type="button" className="btn btn-brand" onClick={() => boxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Comprar</button>
        </div>
      )}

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


