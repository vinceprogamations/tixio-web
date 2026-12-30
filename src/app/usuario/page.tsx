"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { parseEventDate, isEventUpcoming, formatEventDate } from "@/utils/dateUtils";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PushNotifications } from "@/components/PushNotifications";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export const dynamic = 'force-dynamic';
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { onAuthStateChanged, updateProfile } from "firebase/auth";
import { collection, onSnapshot, query, where, doc, getDoc, updateDoc, getDocs } from "firebase/firestore";
import { TicketDetails } from "@/components/TicketDetails";
import { Skeleton, SkeletonRows } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import { MetricGrid } from "@/components/MetricGrid";
import { TicketList } from "@/components/TicketList";
import { EventReview } from "@/components/EventReview";
import { FeedbackForm } from "@/components/FeedbackForm";
import { ProfileCompletionCard } from "@/components/ProfileCompletionCard";
import { useToast } from "@/components/Toast";
import { EventData } from "@/types/event";
import { Timestamp } from "firebase/firestore";

interface TicketRow {
  price?: number;
  id: string;
  eventId: string;
  quantity: number;
  createdAt?: Timestamp | Date | string;
  event?: EventData | null;
  code?: string;
  userUid?: string;
  buyerName?: string;
  buyerEmail?: string;
}

interface UserDocData {
  uid: string;
  type?: "person" | "company";
  name?: string;
  photoURL?: string;
  email?: string;
  status?: string;
  tixioPoints?: number;
}

function UserDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [filteredRows, setFilteredRows] = useState<TicketRow[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<TicketRow | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [currentDateIso, setCurrentDateIso] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "soon" | "past">("all");
  
  // Estados para perfil
  const [userDoc, setUserDoc] = useState<UserDocData | null>(null);
  const [userName, setUserName] = useState("");
  const [userPhotoURL, setUserPhotoURL] = useState("");
  const [originalUserName, setOriginalUserName] = useState("");
  const [originalUserPhotoURL, setOriginalUserPhotoURL] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [selectedTicketForFeedback, setSelectedTicketForFeedback] = useState<TicketRow | null>(null);

  useEffect(() => {
    let unsubAuth: (() => void) | undefined;
    let unsub: (() => void) | undefined;
    let unsubUserDoc: (() => void) | undefined;
    
    unsubAuth = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.replace("/login");
        return;
      }
      
      // Verificar se é empresa e redirecionar para dashboard
      try {
        const userRef = doc(db, "users", u.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          if (userData.type === "company") {
            router.replace("/dashboard");
            return;
          }
          // Carregar dados do perfil do cliente
          const name = userData.name || u.displayName || "";
          const photoURL = userData.photoURL || u.photoURL || "";
          // Incluir tixioPoints se existir
          setUserDoc({ uid: u.uid, ...userData, tixioPoints: userData.tixioPoints || 0 });
          setUserName(name);
          setUserPhotoURL(photoURL);
          setOriginalUserName(name);
          setOriginalUserPhotoURL(photoURL);
          
          // Listener para atualizar userDoc em tempo real (incluindo pontos)
          unsubUserDoc = onSnapshot(userRef, (snap) => {
            if (snap.exists()) {
              const updatedData = snap.data();
              setUserDoc({ uid: u.uid, ...updatedData, tixioPoints: updatedData.tixioPoints || 0 });
            }
          });
        } else {
          // Se não existe documento, criar estrutura básica
          const name = u.displayName || "";
          const photoURL = u.photoURL || "";
          setUserDoc({ uid: u.uid, type: "person" });
          setUserName(name);
          setUserPhotoURL(photoURL);
          setOriginalUserName(name);
          setOriginalUserPhotoURL(photoURL);
        }
      } catch (err) {
        console.error("Erro ao verificar tipo de usuário:", err);
      }
      
      // Se for cliente (person), continuar carregando ingressos
      const q = query(collection(db, "tickets"), where("userUid", "==", u.uid));
      unsub = onSnapshot(q, async (snap) => {
        const base = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as TicketRow[];
        // hydrate event data
        const withEvents = await Promise.all(
          base.map(async (r) => {
            try {
              const esnap = await getDoc(doc(db, "events", r.eventId));
              return { ...r, event: esnap.exists() ? (esnap.data() as EventData) : null };
            } catch {
              return r;
            }
          })
        );
        setRows(withEvents);
        setLoading(false);
      });
    });
    // Obter data atual via API
    (async () => {
      try {
        const response = await fetch("/api/today", { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          if (data?.iso) {
            setCurrentDateIso(data.iso);
          }
        }
      } catch (err) {
        console.error("Erro ao obter data atual:", err);
      }
    })();

    return () => {
      unsub && unsub();
      unsubAuth && unsubAuth();
      unsubUserDoc && unsubUserDoc();
    };
  }, [router, searchParams]);

  // Função para salvar alterações do perfil
  async function handleSaveProfile() {
    if (!userDoc || !auth.currentUser) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, "users", userDoc.uid), {
        name: userName || "",
        photoURL: userPhotoURL || "",
      });
      await updateProfile(auth.currentUser, {
        displayName: userName || undefined,
        photoURL: userPhotoURL || undefined,
      });
      // Atualizar valores originais após salvar
      setOriginalUserName(userName);
      setOriginalUserPhotoURL(userPhotoURL);
      setIsEditingProfile(false);
      try { success("Perfil atualizado", "As alterações foram salvas com sucesso!"); } catch {}
    } catch (err) {
      console.error("Erro ao salvar perfil:", err);
      const errorMessage = err instanceof Error ? err.message : "Falha ao salvar alterações";
      try { toastError("Erro ao salvar", errorMessage); } catch {}
    } finally {
      setSavingProfile(false);
    }
  }

  // Função para fazer upload da foto
  async function handlePhotoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;
    
    // Validação básica
    if (file.size > 5 * 1024 * 1024) {
      try { toastError("Arquivo muito grande", "O arquivo deve ter no máximo 5MB."); } catch {}
      return;
    }
    
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      try { toastError("Tipo inválido", "Apenas imagens JPG, PNG ou WEBP são permitidas."); } catch {}
      return;
    }

    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: await authHeader(),
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Erro ao processar resposta do servidor" }));
        throw new Error(errorData.error || `Erro ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.success) {
        setUserPhotoURL(data.url);
        await updateDoc(doc(db, "users", auth.currentUser.uid), { photoURL: data.url });
        await updateProfile(auth.currentUser, { photoURL: data.url });
        setOriginalUserPhotoURL(data.url);
        try { success("Foto atualizada", "Sua foto nova já está valendo."); } catch {}
      } else {
        throw new Error(data.error || "Falha no upload");
      }
    } catch (err: any) {
      const errorMsg = err?.message ?? "Falha ao enviar imagem";
      console.error("Erro no upload:", err);
      try { toastError("Erro no upload", errorMsg); } catch {}
    } finally {
      setUploadingPhoto(false);
      if (e.target) e.target.value = "";
    }
  }

  // Enriquecer linhas com data do evento e status calculado
  const enriched = useMemo(() => {
    const now = currentDateIso ? new Date(currentDateIso) : new Date();
    const soonThresholdMs = 1000 * 60 * 60 * 24 * 3; // 3 dias

    return rows.map((r) => {
      const rawDate = r.event?.date as string | undefined;
      const eventDate = parseEventDate(rawDate);
      const activeFlag = r.event?.active !== false; // default true se não especificado

      let status: "past" | "soon" | "active" = "active";
      let tooltip = "Evento ativo";

      if (!eventDate) {
        // sem data, manter como ativo por padrão
        status = activeFlag ? "active" : "past";
        tooltip = activeFlag ? "Evento ativo" : "Evento indisponível";
      } else if (!isEventUpcoming(rawDate)) {
        status = "past";
        tooltip = "Este evento já acabou";
      } else if (eventDate.getTime() - now.getTime() <= soonThresholdMs) {
        status = "soon";
        tooltip = "Este evento está próximo";
      } else {
        status = "active";
        tooltip = "Evento ativo";
      }

      return { ...r, __eventDate: eventDate, __status: status, __tooltip: tooltip } as TicketRow & { __eventDate: Date | null; __status: string; __tooltip: string };
    });
  }, [rows, currentDateIso]);

  // Filtrar tickets por busca e status
  const filteredTickets = useMemo(() => {
    let filtered = enriched;

    // Filtrar por status
    if (statusFilter !== "all") {
      filtered = filtered.filter((ticket: any) => ticket.__status === statusFilter);
    }

    // Filtrar por termo de busca
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((ticket: any) => {
        const eventName = ticket.event?.eventName || ticket.event?.organizerName || "";
        const location = ticket.event?.location || "";
        const code = ticket.code || "";
        
        return (
          eventName.toLowerCase().includes(term) ||
          location.toLowerCase().includes(term) ||
          code.toLowerCase().includes(term)
        );
      });
    }

    return filtered;
  }, [enriched, searchTerm, statusFilter]);

  // Separar em atuais (ativos/próximos com data futura) e passados
  const { currentRows, pastRows } = useMemo(() => {
    const ticketsToUse = filteredTickets;
    const current = ticketsToUse.filter((r: any) => r.__status === "active" || r.__status === "soon");
    const past = ticketsToUse.filter((r: any) => r.__status === "past");

    const byDateAsc = (a: any, b: any) => {
      const da = a.__eventDate ? a.__eventDate.getTime() : Number.POSITIVE_INFINITY;
      const db = b.__eventDate ? b.__eventDate.getTime() : Number.POSITIVE_INFINITY;
      return da - db;
    };

    current.sort(byDateAsc);
    past.sort((a, b) => {
      const da = a.__eventDate ? a.__eventDate.getTime() : 0;
      const db = b.__eventDate ? b.__eventDate.getTime() : 0;
      return db - da; // recentes primeiro no histórico
    });

    return { currentRows: current, pastRows: past };
  }, [enriched, filteredRows]);

  // Calcular KPIs
  const kpis = useMemo(() => {
    const activeTickets = currentRows.length;
    const totalTickets = enriched.length;
    const upcomingEvents = new Set(currentRows.filter((r: any) => r.__eventDate).map((r) => r.eventId)).size;
    const totalSpent = enriched.reduce((sum, r) => {
      // price do ingresso é o total pago; o preço do evento só serve para ingressos antigos
      return sum + (r.price ?? (r.event?.price || 0) * r.quantity);
    }, 0);

    return {
      activeTickets,
      totalTickets,
      upcomingEvents,
      totalSpent
    };
  }, [enriched, currentRows]);

  if (loading) {
    return (
      <div className="tx-page">
        <div className="container" style={{ maxWidth: 1200 }} aria-busy="true">
          <span role="status" className="visually-hidden">Carregando seus ingressos</span>
          <div className="d-flex align-items-center gap-3 mb-4">
            <Skeleton width={64} height={64} style={{ borderRadius: "50%" }} />
            <div>
              <Skeleton width={200} height={28} className="mb-2" />
              <Skeleton width={160} height={16} />
            </div>
          </div>
          <div className="card border-0"><div className="card-body p-3 p-md-4"><SkeletonRows /></div></div>
        </div>
      </div>
    );
  }

  const displayName = userName || auth.currentUser?.displayName || "Usuário";

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <header className="d-flex flex-wrap align-items-center gap-3 mb-4">
          <PhotoPicker src={userPhotoURL} name={displayName} size={72} shape="circle" label={userPhotoURL ? "Trocar foto" : "Adicionar foto"} uploading={uploadingPhoto} onChange={handlePhotoFileChange} />
          <div className="me-auto" style={{ minWidth: 0 }}>
            <h1 className="tx-page-title">{displayName}</h1>
            <p className="text-muted mb-0 text-break">{auth.currentUser?.email}</p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-secondary" onClick={() => router.push("/usuario/favoritos")}>
              <Icon name="heart" size={16} className="me-2" />
              Favoritos
            </button>
            {!isEditingProfile && (
              <button className="btn btn-secondary" onClick={() => setIsEditingProfile(true)}>
                <Icon name="pencil" size={16} className="me-2" />
                Editar perfil
              </button>
            )}
            {userDoc?.uid && (
              <Link className="btn btn-secondary" href={`/perfil/${userDoc.uid}`}>
                <Icon name="eye" size={16} className="me-2" />
                Ver perfil público
              </Link>
            )}
          </div>
        </header>

        {isEditingProfile && (
          <section className="card border-0 mb-4" aria-label="Editar perfil">
            <div className="card-body p-3 p-md-4">
              <label className="form-label fw-semibold" htmlFor="user-name">Nome completo</label>
              <input
                id="user-name"
                type="text"
                className="form-control mb-3"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                autoComplete="name"
              />
              <div className="d-flex justify-content-end gap-2">
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setIsEditingProfile(false);
                    setUserName(originalUserName);
                    setUserPhotoURL(originalUserPhotoURL);
                  }}
                  disabled={savingProfile || uploadingPhoto}
                >
                  Cancelar
                </button>
                <button className="btn btn-brand" onClick={handleSaveProfile} disabled={savingProfile || uploadingPhoto}>
                  {savingProfile ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Salvando...</> : "Salvar"}
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="card border-0 mb-4" aria-labelledby="meus-ingressos">
          <div className="card-body p-3 p-md-4">
            <h2 id="meus-ingressos" className="tx-section-title mb-3"><Icon name="ticket" size={20} />Meus ingressos</h2>
            {rows.length === 0 ? (
              <EmptyState icon="ticket" title="Nenhum ingresso ainda" text="Quando você comprar, o ingresso com QR Code fica aqui.">
                <button className="btn btn-brand" onClick={() => router.push("/evento")}>Ver eventos</button>
              </EmptyState>
            ) : (
              <>
                <div className="row g-2 mb-3">
                  <div className="col-md-8 position-relative">
                    <Icon name="search" size={18} className="position-absolute text-muted" style={{ top: 13, left: 20 }} />
                    <input
                      type="search"
                      className="form-control"
                      style={{ paddingLeft: 40 }}
                      placeholder="Buscar por evento, local ou código"
                      aria-label="Buscar nos meus ingressos"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4">
                    <select
                      className="form-select"
                      aria-label="Filtrar por status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                    >
                      <option value="all">Todos os status</option>
                      <option value="active">Ativos</option>
                      <option value="soon">Próximos</option>
                      <option value="past">Encerrados</option>
                    </select>
                  </div>
                </div>
                {filteredTickets.length === 0 ? (
                  <EmptyState icon="search" title="Nenhum ingresso encontrado" text="Tente outro nome ou limpe os filtros.">
                    <button className="btn btn-secondary" onClick={() => { setSearchTerm(""); setStatusFilter("all"); }}>Limpar filtros</button>
                  </EmptyState>
                ) : (
                  <TicketList
                    tickets={[...currentRows, ...pastRows, ...filteredTickets.filter((t: any) => !t.__status)]}
                    onViewDetails={(ticket) => setSelectedTicket(ticket)}
                    onReview={(ticket) => setSelectedTicket({ ...ticket, __action: "review" })}
                    onFeedback={(ticket) => {
                      setSelectedTicketForFeedback(ticket);
                      setShowFeedbackForm(true);
                    }}
                  />
                )}
              </>
            )}
          </div>
        </section>

        {rows.length > 0 && (
          <MetricGrid
            metrics={[
              { icon: "ticket", label: "Ingressos ativos", value: String(kpis.activeTickets) },
              { icon: "receipt-text", label: "Compras", value: String(kpis.totalTickets) },
              { icon: "calendar-check", label: "Próximos eventos", value: String(kpis.upcomingEvents) },
              { icon: "wallet", label: "Total gasto", value: kpis.totalSpent.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) },
            ]}
          />
        )}

        {userDoc && (userDoc.status === "member" || userDoc.status === "guest") && (
          <>
            <PushNotifications />
            <ProfileCompletionCard user={userDoc} />
          </>
        )}

        {/* Modal de detalhes do ingresso */}
        {selectedTicket && !(selectedTicket as any).__action && (
          <TicketDetails 
            ticket={selectedTicket} 
            onClose={() => setSelectedTicket(null)} 
          />
        )}

        {/* Modal de avaliação */}
        {selectedTicket && (selectedTicket as any).__action === 'review' && selectedTicket.event && (
          <EventReview
            eventId={selectedTicket.eventId}
            eventName={selectedTicket.event?.eventName || selectedTicket.event?.organizerName || "Evento"}
            organizerUid={selectedTicket.event?.organizerUid || ""}
            onClose={() => setSelectedTicket(null)}
            onSuccess={() => setSelectedTicket(null)}
          />
        )}
        
        {showFeedbackForm && selectedTicketForFeedback && auth.currentUser && (
          <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
            <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: "600px" }}>
              <FeedbackForm
                ticketId={selectedTicketForFeedback.id}
                eventName={selectedTicketForFeedback.event?.eventName || "Evento"}
                onClose={() => {
                  setShowFeedbackForm(false);
                  setSelectedTicketForFeedback(null);
                }}
                onSuccess={() => {
                  setShowFeedbackForm(false);
                  setSelectedTicketForFeedback(null);
                }}
              />
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default function UserDashboardPage() {
  return (
    <Suspense fallback={<div className="tx-page" aria-busy="true" />}>
      <UserDashboardContent />
    </Suspense>
  );
}

