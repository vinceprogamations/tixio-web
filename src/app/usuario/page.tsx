"use client";

import { PushNotifications } from "@/components/PushNotifications";

import { useEffect, useMemo, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";

export const dynamic = 'force-dynamic';
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, updateProfile } from "firebase/auth";
import { collection, onSnapshot, query, where, doc, getDoc, updateDoc, getDocs } from "firebase/firestore";
import { TicketDetails } from "@/components/TicketDetails";
import { SkeletonTable } from "@/components/Skeleton";
import { TruncatedTableCell } from "@/components/TruncatedText";
import { AddToCalendar } from "@/components/AddToCalendar";
import { EventReview } from "@/components/EventReview";
import { FeedbackForm } from "@/components/FeedbackForm";
import { ProfileCompletionCard } from "@/components/ProfileCompletionCard";
import { TicketActionsMenu } from "@/components/TicketActionsMenu";
import { useToast } from "@/components/Toast";
import { EventData } from "@/types/event";
import { Timestamp } from "firebase/firestore";

interface TicketRow {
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [selectedTicketForFeedback, setSelectedTicketForFeedback] = useState<TicketRow | null>(null);

  useEffect(() => {
    let unsubAuth: (() => void) | undefined;
    let unsub: (() => void) | undefined;
    let unsubUserDoc: (() => void) | undefined;
    
    // FASE 1: Permitir acesso via email para guests
    const guestEmail = searchParams.get("guestEmail");
    
    unsubAuth = onAuthStateChanged(auth, async (u) => {
      // Se não estiver logado e não tiver guestEmail, redirecionar
      if (!u && !guestEmail) {
        router.replace("/login");
        return;
      }
      
      // Se tiver guestEmail mas não estiver logado, buscar tickets por email
      if (!u && guestEmail) {
        try {
          // Buscar usuário guest por email
          const usersQuery = query(
            collection(db, "users"),
            where("email", "==", guestEmail.toLowerCase().trim())
          );
          const usersSnapshot = await getDocs(usersQuery);
          
          if (!usersSnapshot.empty) {
            const guestUser = usersSnapshot.docs[0];
            const guestUid = guestUser.id;
            
            // Buscar tickets do guest
            const ticketsQuery = query(
              collection(db, "tickets"),
              where("userUid", "==", guestUid)
            );
            unsub = onSnapshot(ticketsQuery, async (snap) => {
              const base = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as TicketRow[];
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
            
            // Carregar dados do guest
            const guestData = guestUser.data();
            setUserDoc({ uid: guestUid, ...guestData, tixioPoints: guestData.tixioPoints || 0 });
            setUserName(guestData.name || "");
            setUserPhotoURL(guestData.photoURL || "");
            setOriginalUserName(guestData.name || "");
            setOriginalUserPhotoURL(guestData.photoURL || "");
            
            // Listener para atualizar userDoc do guest em tempo real (incluindo pontos)
            const guestUserRef = doc(db, "users", guestUid);
            unsubUserDoc = onSnapshot(guestUserRef, (snap) => {
              if (snap.exists()) {
                const updatedData = snap.data();
                setUserDoc({ uid: guestUid, ...updatedData, tixioPoints: updatedData.tixioPoints || 0 });
              }
            });
          } else {
            setLoading(false);
          }
        } catch (err) {
          console.error("Erro ao buscar guest:", err);
          setLoading(false);
        }
        return;
      }
      
      // Se estiver logado, continuar fluxo normal
      if (!u) return;
      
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

  // Função para abrir seletor de foto
  function handlePickPhoto() {
    fileInputRef.current?.click();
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
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Erro ao processar resposta do servidor" }));
        throw new Error(errorData.error || `Erro ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.success) {
        setUserPhotoURL(data.url);
        try { success("Foto enviada", "Foto enviada com sucesso! Clique em 'Salvar' para confirmar."); } catch {}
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
      const eventDate = rawDate ? new Date(rawDate) : null;
      const activeFlag = r.event?.active !== false; // default true se não especificado

      let status: "past" | "soon" | "active" = "active";
      let tooltip = "Evento ativo";

      if (!eventDate) {
        // sem data, manter como ativo por padrão
        status = activeFlag ? "active" : "past";
        tooltip = activeFlag ? "Evento ativo" : "Evento indisponível";
      } else if (eventDate.getTime() < now.getTime()) {
        status = "past";
        tooltip = "Este evento já acabou";
      } else if (eventDate.getTime() - now.getTime() <= soonThresholdMs) {
        status = "soon";
        tooltip = "Este evento está próximo";
      } else {
        status = "active";
        tooltip = "Evento ativo";
      }

      return { ...r, __eventDate: eventDate, __status: status, __tooltip: tooltip } as Row & { __eventDate: Date | null; __status: string; __tooltip: string };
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
    const upcomingEvents = currentRows.filter((r: any) => r.__status === "soon").length;
    const totalSpent = enriched.reduce((sum, r) => {
      const price = r.event?.price || 0;
      return sum + (price * r.quantity);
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
      <div style={{ background: "#fff7ef", minHeight: "calc(100vh - 100px)", paddingTop: "100px", paddingBottom: "40px" }} className="d-flex align-items-center justify-content-center">
        <div className="container" style={{ maxWidth: 1200 }}>
          <div className="card shadow-sm border-0" style={{ borderTop: "4px solid #ff7a00" }}>
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="card-title m-0">Meus ingressos</h5>
              </div>
              <SkeletonTable rows={5} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#fff7ef", paddingTop: "100px", paddingBottom: "40px" }}>
      <div className="container py-4" style={{ maxWidth: 1200 }}>
        
        {/* FASE 3: Profile Completion Card - Para members e guests */}
        {userDoc && (userDoc.status === 'member' || userDoc.status === 'guest') && (
          <div className="fade-in mb-4">
              <PushNotifications userId={userDoc?.uid} />
              <ProfileCompletionCard user={userDoc} />
          </div>
        )}

        {/* Seção de Perfil do Cliente */}
        <div className="fade-in mb-4">
          <div className="card shadow-sm border-0" style={{ borderTop: "4px solid #ff7a00" }}>
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="card-title m-0">Meu Perfil</h5>
                {!isEditingProfile ? (
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setIsEditingProfile(true)}
                  >
                    <i className="fas fa-edit me-1"></i>
                    Editar Perfil
                  </button>
                ) : (
                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => {
                        setIsEditingProfile(false);
                        // Restaurar valores originais
                        setUserName(originalUserName);
                        setUserPhotoURL(originalUserPhotoURL);
                      }}
                      disabled={savingProfile || uploadingPhoto}
                    >
                      Cancelar
                    </button>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={handleSaveProfile}
                      disabled={savingProfile || uploadingPhoto}
                    >
                      {savingProfile ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                          Salvando...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-save me-1"></i>
                          Salvar
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {isEditingProfile ? (
                <div className="row g-3">
                  <div className="col-12 col-md-4">
                    <label className="form-label fw-semibold">Foto de Perfil</label>
                    <div className="position-relative" style={{ width: 120, height: 120 }}>
                      <Image
                        src={userPhotoURL || "https://via.placeholder.com/120x120.png?text=Sem+Foto"}
                        alt="Foto de Perfil"
                        width={120}
                        height={120}
                        className="rounded-circle w-100 h-100"
                        unoptimized
                        style={{ objectFit: 'cover', border: '2px solid #ddd' }}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-dark position-absolute"
                        title="Alterar foto"
                        onClick={handlePickPhoto}
                        disabled={uploadingPhoto}
                        style={{
                          left: 0,
                          top: 0,
                          width: '100%',
                          height: '100%',
                          opacity: 0,
                          transition: 'opacity .2s',
                          borderRadius: '50%',
                        }}
                        onMouseEnter={(ev) => { (ev.currentTarget as HTMLButtonElement).style.opacity = '0.8'; }}
                        onMouseLeave={(ev) => { (ev.currentTarget as HTMLButtonElement).style.opacity = '0'; }}
                      >
                        {uploadingPhoto ? "Enviando..." : "✎ Alterar"}
                      </button>
                      <input 
                        ref={fileInputRef} 
                        type="file" 
                        accept="image/jpeg,image/png,image/webp" 
                        className="d-none" 
                        onChange={handlePhotoFileChange} 
                      />
                      {uploadingPhoto && (
                        <div className="position-absolute top-50 start-50 translate-middle text-white small fw-bold">
                          <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                          Enviando...
                        </div>
                      )}
                    </div>
                    <div className="form-text mt-2">
                      Clique na foto para alterar (máx. 5MB)
                    </div>
                  </div>
                  <div className="col-12 col-md-8">
                    <label className="form-label fw-semibold">Nome Completo</label>
                    <input
                      type="text"
                      className="form-control"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="Digite seu nome completo"
                    />
                    <div className="form-text">
                      Este nome aparecerá no seu perfil
                    </div>
                  </div>
                </div>
              ) : (
                <div className="d-flex align-items-center gap-3">
                  <Image
                    src={userPhotoURL || "https://via.placeholder.com/80x80.png?text=Sem+Foto"}
                    alt="Foto de Perfil"
                    width={80}
                    height={80}
                    className="rounded-circle"
                    unoptimized
                    style={{ objectFit: 'cover', border: '2px solid #ddd' }}
                  />
                  <div>
                    <h6 className="mb-1">{userName || auth.currentUser?.displayName || "Usuário"}</h6>
                    <p className="text-muted small mb-0">{auth.currentUser?.email}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CARD 2: Resumo Rápido (KPIs Agrupados) */}
        <div className="fade-in mb-4">
          <div className="card shadow-sm border-0" style={{ borderTop: "4px solid #ff7a00" }}>
            <div className="card-body p-4">
              <div className="row g-0">
                <div className="col-6 col-md-3 text-center p-3" style={{ borderRight: "1px solid #e5e7eb" }}>
                  <div className="mb-2">
                    <i className="fas fa-ticket-alt fa-2x" style={{ color: "#ff7a00" }}></i>
                  </div>
                  <div className="h4 mb-1 fw-bold" style={{ color: "#212529" }}>{kpis.activeTickets}</div>
                  <div className="small text-muted">Ingressos Ativos</div>
                </div>
                <div className="col-6 col-md-3 text-center p-3" style={{ borderRight: "1px solid #e5e7eb" }}>
                  <div className="mb-2">
                    <i className="fas fa-receipt fa-2x" style={{ color: "#6c757d" }}></i>
                  </div>
                  <div className="h4 mb-1 fw-bold" style={{ color: "#212529" }}>{kpis.totalTickets}</div>
                  <div className="small text-muted">Total de Ingressos</div>
                </div>
                <div className="col-6 col-md-3 text-center p-3" style={{ borderRight: "1px solid #e5e7eb" }}>
                  <div className="mb-2">
                    <i className="fas fa-calendar-check fa-2x" style={{ color: "#28a745" }}></i>
                  </div>
                  <div className="h4 mb-1 fw-bold" style={{ color: "#212529" }}>{kpis.upcomingEvents}</div>
                  <div className="small text-muted">Próximos Eventos</div>
                </div>
                <div className="col-6 col-md-3 text-center p-3">
                  <div className="mb-2">
                    <i className="fas fa-wallet fa-2x" style={{ color: "#17a2b8" }}></i>
                  </div>
                  <div className="h4 mb-1 fw-bold" style={{ color: "#212529" }}>
                    {kpis.totalSpent.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </div>
                  <div className="small text-muted">Total Gasto</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 3: Centro de Comando */}
        <div className="card shadow-sm border-0 fade-in" style={{ borderTop: "4px solid #ff7a00", animationDelay: '0.2s' }}>
          {/* Header: Barra de Ferramentas */}
          <div className="card-header bg-white border-bottom" style={{ padding: "1.25rem 1.5rem" }}>
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3">
              {/* Lado Esquerdo: Título e Ferramentas */}
              <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center gap-3 flex-grow-1">
                <h2 className="h4 mb-0 fw-bold" style={{ color: "#212529" }}>Meus Ingressos</h2>
                <div className="d-flex flex-column flex-md-row gap-2 flex-grow-1" style={{ maxWidth: "600px" }}>
                  <div className="input-group" style={{ flex: "1 1 auto" }}>
                    <span className="input-group-text bg-white border-end-0">
                      <i className="fas fa-search text-muted"></i>
                    </span>
                    <input
                      type="text"
                      className="form-control border-start-0"
                      placeholder="Buscar por evento, local ou código..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      style={{ borderLeft: "none" }}
                    />
                  </div>
                  <select
                    className="form-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    style={{ minWidth: "150px" }}
                  >
                    <option value="all">Todos os status</option>
                    <option value="active">Ativos</option>
                    <option value="soon">Próximos</option>
                    <option value="past">Passados</option>
                  </select>
                </div>
              </div>
              {/* Lado Direito: Botão de Favoritos */}
              <button 
                className="btn btn-outline-primary"
                onClick={() => router.push("/usuario/favoritos")}
                style={{
                  borderRadius: "8px",
                  fontWeight: "600",
                  whiteSpace: "nowrap"
                }}
              >
                <i className="fas fa-heart me-2"></i>
                Meus Favoritos
              </button>
            </div>
          </div>
          
          {/* Corpo: Tabela de Ingressos */}
          <div className="card-body p-0">
            {rows.length === 0 ? (
              <div className="text-center py-5">
                <div className="empty-state">
                  <i className="fas fa-ticket-alt fa-3x text-muted mb-3"></i>
                  <h5 className="fw-bold">Nenhuma compra ainda</h5>
                  <p className="text-muted">Que tal explorar alguns eventos?</p>
                  <button 
                    className="btn btn-brand mt-3"
                    onClick={() => router.push("/evento")}
                  >
                    Ver Eventos
                  </button>
                </div>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead style={{ backgroundColor: "#f8f9fa" }}>
                    <tr>
                      <th style={{ fontWeight: '600', color: '#343A40', padding: "1rem 1.5rem" }}>Status</th>
                      <th style={{ fontWeight: '600', color: '#343A40', padding: "1rem 1.5rem" }}>Evento</th>
                      <th style={{ fontWeight: '600', color: '#343A40', padding: "1rem 1.5rem" }}>Local</th>
                      <th style={{ fontWeight: '600', color: '#343A40', padding: "1rem 1.5rem" }}>Data</th>
                      <th style={{ fontWeight: '600', color: '#343A40', padding: "1rem 1.5rem" }}>Quantidade</th>
                      <th style={{ fontWeight: '600', color: '#343A40', padding: "1rem 1.5rem", textAlign: "center" }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTickets.map((r: any) => (
                      <tr key={r.id} className="ticket-row">
                        <td style={{ padding: "1rem 1.5rem" }}>
                          {r.__status === "active" && (
                            <span className="badge badge-status-active" title={r.__tooltip}>
                              Ativo
                            </span>
                          )}
                          {r.__status === "soon" && (
                            <span className="badge badge-status-upcoming" title={r.__tooltip}>
                              Próximo
                            </span>
                          )}
                          {r.__status === "past" && (
                            <span className="badge badge-status-ended" title={r.__tooltip}>
                              Encerrado
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "1rem 1.5rem" }}>
                          <div className="fw-600" style={{ color: '#343A40' }}>
                            <TruncatedTableCell text={r.event?.eventName || r.event?.organizerName || r.eventId} maxLength={30} />
                          </div>
                        </td>
                        <td style={{ padding: "1rem 1.5rem" }}>
                          <TruncatedTableCell text={r.event?.location || "—"} maxLength={25} />
                        </td>
                        <td style={{ padding: "1rem 1.5rem" }}>
                          {r.event?.date ? new Date(r.event.date).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric"
                          }) : "—"}
                        </td>
                        <td style={{ padding: "1rem 1.5rem" }}>
                          <span className="fw-600">{r.quantity}</span>
                        </td>
                        <td style={{ padding: "1rem 1.5rem", textAlign: "center" }}>
                          <TicketActionsMenu
                            ticket={r}
                            onViewDetails={(ticket) => setSelectedTicket(ticket)}
                            onReview={(ticket) => setSelectedTicket({ ...ticket, __action: 'review' })}
                            onFeedback={(ticket) => {
                              setSelectedTicketForFeedback(ticket);
                              setShowFeedbackForm(true);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        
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
                eventId={selectedTicketForFeedback.eventId}
                ticketId={selectedTicketForFeedback.id}
                userUid={auth.currentUser.uid}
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
    <Suspense fallback={<div>Carregando...</div>}>
      <UserDashboardContent />
    </Suspense>
  );
}

