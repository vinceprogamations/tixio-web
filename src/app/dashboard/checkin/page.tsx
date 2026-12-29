"use client";

import { formatEventDate } from "@/utils/dateUtils";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { onAuthStateChanged } from "firebase/auth";
import { collection, query, where, getDocs, onSnapshot, doc, getDoc } from "firebase/firestore";
import { useToast } from "@/components/Toast";
import { offlineStorage, type PendingValidation } from "@/utils/offlineStorage";
import { SecurityMonitorCard } from "@/components/SecurityMonitorCard";
import { QRCodeScanner } from "@/components/QRCodeScanner";
import { ValidationFeedback } from "@/components/ValidationFeedback";

interface CheckInStats {
  total: number;
  checkedIn: number;
  pending: number;
  percentage: number;
}

interface RecentCheckIn {
  ticketCode: string;
  buyerName: string;
  checkedInAt: Date;
  quantity: number;
}

export default function CheckInPage() {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [events, setEvents] = useState<Array<{ id: string; eventName: string; date: string }>>([]);
  const [ticketCode, setTicketCode] = useState("");
  const [validating, setValidating] = useState(false);
  const [stats, setStats] = useState<CheckInStats>({ total: 0, checkedIn: 0, pending: 0, percentage: 0 });
  const [recentCheckIns, setRecentCheckIns] = useState<RecentCheckIn[]>([]);
  const [isOnline, setIsOnline] = useState(typeof window !== 'undefined' ? navigator.onLine : true);
  const [pendingValidations, setPendingValidations] = useState<PendingValidation[]>([]);
  const [syncRetry, setSyncRetry] = useState(0);
  const syncingRef = useRef(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState<"success" | "error">("success");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackDetails, setFeedbackDetails] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Inicializar IndexedDB e carregar validações pendentes
  useEffect(() => {
    const loadPendingValidations = async () => {
      try {
        await offlineStorage.init();
        const pending = await offlineStorage.getPendingValidations();
        setPendingValidations(pending);
      } catch (err) {
        console.error('Erro ao carregar validações pendentes:', err);
      }
    };
    loadPendingValidations();
  }, []);

  // Monitorar status online/offline
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Carregar eventos do organizador
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        
        const eventsQuery = query(
          collection(db, "events"),
          where("organizerUid", "==", currentUser.uid)
        );
        
        const eventsSnap = await getDocs(eventsQuery);
        const eventsList = eventsSnap.docs.map(d => ({
          id: d.id,
          eventName: d.data().eventName || "Sem nome",
          date: d.data().date || "",
        }));
        
        setEvents(eventsList);
        
        // Selecionar primeiro evento automaticamente
        if (eventsList.length > 0 && !selectedEventId) {
          setSelectedEventId(eventsList[0].id);
        }
        
        setLoading(false);
      } else {
        router.push("/login");
      }
    });

    return () => unsub();
  }, [router, selectedEventId]);

  // Carregar estatísticas e check-ins recentes
  useEffect(() => {
    if (!selectedEventId || !user) return;

    const ticketsQuery = query(
      collection(db, "tickets"),
      where("organizerUid", "==", user.uid),
      where("eventId", "==", selectedEventId)
    );

    const unsub = onSnapshot(ticketsQuery, (snap) => {
      const tickets = snap.docs.map(d => d.data());
      const total = tickets.length;
      const checkedIn = tickets.filter(t => t.checkedIn || t.status === 'validado').length;
      const pending = total - checkedIn;
      const percentage = total > 0 ? Math.round((checkedIn / total) * 100) : 0;

      setStats({ total, checkedIn, pending, percentage });

      // Últimos 10 check-ins
      const recent = tickets
        .filter(t => t.checkedIn || t.status === 'validado')
        .sort((a, b) => {
          const aTime = a.checkedInAt?.toMillis ? a.checkedInAt.toMillis() : 0;
          const bTime = b.checkedInAt?.toMillis ? b.checkedInAt.toMillis() : 0;
          return bTime - aTime;
        })
        .slice(0, 10)
        .map(t => ({
          ticketCode: t.code,
          buyerName: t.buyerName || "Não informado",
          checkedInAt: t.checkedInAt?.toDate ? t.checkedInAt.toDate() : new Date(),
          quantity: t.quantity || 1,
        }));

      setRecentCheckIns(recent);
    });

    return () => unsub();
  }, [selectedEventId, user]);

  // Enviar as leituras salvas sem internet, cada uma com o evento em que foi feita
  useEffect(() => {
    const mine = pendingValidations.filter(p => p.organizerUid === user?.uid);
    if (!isOnline || mine.length === 0 || syncingRef.current) return;

    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const syncPending = async () => {
      syncingRef.current = true;
      const done: string[] = [];
      let approved = 0;
      try {
        for (const pending of mine) {
          const response = await requestValidation(pending.ticketCode, pending.eventId, pending.isTicketId);
          // Só sai da fila com resposta definitiva; login, limite e erro do servidor tentam de novo
          if (!response.ok && ![400, 403, 404, 409].includes(response.status)) break;
          await offlineStorage.removePendingValidation(pending.id);
          done.push(pending.id);
          if (response.ok) approved++;
        }
      } catch (err) {
        console.error('Erro ao sincronizar validações:', err);
      } finally {
        syncingRef.current = false;
      }

      if (approved > 0) success("Check-ins sincronizados", `${approved} leitura(s) confirmada(s).`);
      const refused = done.length - approved;
      if (refused > 0) toastError("Leituras recusadas", `${refused} ingresso(s) inválido(s) ou já utilizado(s).`);
      if (done.length < mine.length) retryTimer = setTimeout(() => setSyncRetry(n => n + 1), 60_000);
      if (done.length > 0) setPendingValidations(prev => prev.filter(p => !done.includes(p.id)));
    };
    syncPending();

    return () => clearTimeout(retryTimer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, user, pendingValidations, syncRetry]);

  const requestValidation = async (code: string, eventId: string, isTicketId = false) =>
    fetch('/api/validate-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: JSON.stringify({ eventId, ...(isTicketId ? { ticketId: code } : { ticketCode: code }) }),
    });

  const validateTicket = async (codeOrId: string, isTicketId = false) => {
    if (!codeOrId.trim() || !selectedEventId || !user || validating) return;

    setValidating(true);
    setTicketCode("");
    setShowScanner(false); // Fechar scanner se estiver aberto

    try {
      const response = await requestValidation(codeOrId.trim(), selectedEventId, isTicketId);

      const data = await response.json();

      if (response.ok && data.status === 'success') {
        // Haptic feedback de sucesso
        const { hapticSuccess } = await import('@/utils/haptic').catch(() => ({ hapticSuccess: () => {} }));
        hapticSuccess();
        
        // SUCESSO - Mostrar feedback visual
        const buyerInfo = data.ticket.buyerName 
          ? `${data.ticket.buyerName}${data.ticket.buyerEmail ? ` (${data.ticket.buyerEmail})` : ''}`
          : 'Não informado';
        const ticketInfo = `${data.ticket.quantity}x ${data.ticket.ticketType || 'Ingresso'}`;
        
        setFeedbackStatus('success');
        setFeedbackMessage(`✅ Check-in Aprovado!`);
        setFeedbackDetails(`Nome: ${buyerInfo}\nTipo: ${ticketInfo}`);
        setShowFeedback(true);
        
        // Também mostrar toast (opcional)
        success("Check-in realizado!", `${data.ticket.quantity} ingresso(s) validado(s) com sucesso.`);
        inputRef.current?.focus();
      } else {
        // Haptic feedback de erro
        const { hapticError } = await import('@/utils/haptic').catch(() => ({ hapticError: () => {} }));
        hapticError();
        
        // ERRO - Mostrar feedback visual
        let errorMessage = "Erro na validação";
        let errorDetails = data.error || "Erro desconhecido";

        if (data.code === 'ALREADY_CHECKED_IN') {
          errorMessage = "BILHETE JÁ UTILIZADO ❌";
          const checkedInAt = data.checkedInAt 
            ? new Date(data.checkedInAt.seconds * 1000).toLocaleString('pt-BR')
            : 'Horário não disponível';
          errorDetails = `Este bilhete foi validado em ${checkedInAt}`;
        } else if (data.code === 'NOT_FOUND') {
          errorMessage = "BILHETE INVÁLIDO ❌";
          errorDetails = "O QR Code não foi encontrado na base de dados.";
        } else if (data.code === 'WRONG_EVENT') {
          errorMessage = "BILHETE DE OUTRO EVENTO ❌";
          errorDetails = "Este bilhete não pertence a este evento.";
        }

        setFeedbackStatus('error');
        setFeedbackMessage(errorMessage);
        setFeedbackDetails(errorDetails);
        setShowFeedback(true);
        
        // Também mostrar toast
        toastError(errorMessage.replace('❌', '').trim(), errorDetails);
        inputRef.current?.focus();
      }
    } catch (err: any) {
      // Se estiver offline, salvar no IndexedDB para sincronizar depois
      if (!isOnline || !navigator.onLine) {
        try {
          const reading = {
            ticketCode: codeOrId.trim(),
            organizerUid: user.uid,
            eventId: selectedEventId!,
            isTicketId,
            timestamp: Date.now(),
          };
          const id = await offlineStorage.savePendingValidation(reading);
          setPendingValidations(prev => [...prev, { ...reading, id }]);
          success("Check-in salvo offline", "Será sincronizado quando a conexão voltar.");
        } catch (storageErr) {
          console.error('Erro ao salvar offline:', storageErr);
          toastError("Erro ao salvar offline", "Não foi possível salvar a validação.");
        }
      } else {
        toastError("Erro de conexão", "Verifique sua internet e tente novamente.");
      }
      inputRef.current?.focus();
    } finally {
      setValidating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Quando digitado manualmente, sempre tratar como ticketCode (não ticketId)
    const code = ticketCode.trim();
    if (code) {
      validateTicket(code);
    }
  };

  const selectedEvent = events.find(e => e.id === selectedEventId);

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#f5f5f7" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Carregando...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100 checkin-page" style={{ background: "#f5f5f7", padding: "clamp(16px, 4vw, 24px)" }}>
      <div className="container-fluid" style={{ maxWidth: "1200px" }}>
        {/* Header - Design Apple com cores da marca */}
        <div className="mb-4">
          <h1 className="mb-2" style={{ 
            fontSize: "clamp(1.5rem, 6vw, 2.5rem)", 
            fontWeight: "700", 
            color: "#ff7a00",
            letterSpacing: "-0.02em"
          }}>
            Check-in de Eventos
          </h1>
          <p className="text-muted" style={{ fontSize: "clamp(0.875rem, 3vw, 1.1rem)" }}>
            Valide ingressos rapidamente com leitura de QR Code ou código manual
          </p>
        </div>

        {/* Status Online/Offline */}
        {!isOnline && (
          <div className="alert alert-warning mb-4" style={{ 
            borderRadius: "16px",
            border: "none",
            background: "rgba(255, 193, 7, 0.1)",
            padding: "16px 20px"
          }}>
            <i className="fas fa-wifi-slash me-2"></i>
            <strong>Modo Offline:</strong> As validações serão salvas localmente e sincronizadas quando a conexão voltar.
            {pendingValidations.length > 0 && (
              <span className="ms-2">({pendingValidations.length} pendente{pendingValidations.length !== 1 ? 's' : ''})</span>
            )}
          </div>
        )}

        <div className="row g-4">
          {/* Coluna Esquerda - Scanner/Input */}
          <div className="col-12 col-lg-7">
            {/* Card de Validação - Design Apple */}
            <div className="card border-0 shadow-sm mb-4" style={{ 
              borderRadius: "24px",
              background: "#ffffff",
              overflow: "hidden"
            }}>
              <div className="card-body p-4">
                {/* Seletor de Evento */}
                <div className="mb-4">
                  <label className="form-label fw-semibold mb-2" style={{ fontSize: "0.95rem", color: "#1d1d1f" }}>
                    Evento
                  </label>
                  <select
                    className="form-select"
                    value={selectedEventId || ""}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    style={{
                      borderRadius: "12px",
                      border: "1px solid #d2d2d7",
                      padding: "12px 16px",
                      fontSize: "1rem"
                    }}
                  >
                    {events.map(event => (
                      <option key={event.id} value={event.id}>
                        {event.eventName} - {formatEventDate(event.date)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Input de Código - Design Apple */}
                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold mb-2" style={{ fontSize: "0.95rem", color: "#1d1d1f" }}>
                      Código do Ingresso
                    </label>
                    {/* Botão de Scanner */}
                    <div className="mb-3">
                      <button
                        type="button"
                        className="btn w-100"
                        onClick={() => setShowScanner(true)}
                        disabled={validating || !selectedEventId}
                        style={{
                          padding: "16px",
                          fontSize: "1rem",
                          fontWeight: "600",
                          borderRadius: "16px",
                          background: "linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)",
                          color: "#fff",
                          border: "none",
                          boxShadow: "0 4px 12px rgba(255, 122, 0, 0.3)",
                          transition: "all 0.2s ease",
                          minHeight: "44px", // Touch target mínimo
                        }}
                        onMouseEnter={(e) => {
                          if (!e.currentTarget.disabled) {
                            e.currentTarget.style.transform = "translateY(-2px)";
                            e.currentTarget.style.boxShadow = "0 6px 16px rgba(255, 122, 0, 0.4)";
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = "translateY(0)";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(255, 122, 0, 0.3)";
                        }}
                      >
                        <i className="fas fa-qrcode me-2"></i>
                        Escanear QR Code
                      </button>
                    </div>

                    <div className="text-center mb-3">
                      <span className="text-muted small">ou</span>
                    </div>

                    <div className="input-group" style={{ 
                      borderRadius: "16px",
                      overflow: "hidden",
                      border: "2px solid #d2d2d7",
                      transition: "all 0.2s ease"
                    }}>
                      <input
                        ref={inputRef}
                        type="text"
                        className="form-control border-0"
                        value={ticketCode}
                        onChange={(e) => {
                          // Preservar o formato original (UUIDs são case-sensitive)
                          // Mas normalizar para minúsculas para facilitar a digitação
                          const value = e.target.value.trim();
                          setTicketCode(value);
                        }}
                        placeholder="Digite o código do ingresso (ex: c83f17fe-226c-4265-8bca-1c9f8a8c4b9a)"
                        disabled={validating || !selectedEventId}
                        autoFocus
                        style={{
                          padding: "16px 20px",
                          fontSize: "16px", // Mínimo 16px para evitar zoom no iOS
                          background: "#f5f5f7",
                          fontFamily: "monospace" // Melhor para códigos UUID
                        }}
                      />
                      <button
                        type="submit"
                        className="btn border-0"
                        disabled={!ticketCode.trim() || validating || !selectedEventId}
                        style={{
                          padding: "16px 32px",
                          fontSize: "1rem",
                          fontWeight: "600",
                          borderRadius: "0",
                          background: validating ? "#86868b" : "linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)",
                          color: "#fff",
                          transition: "all 0.2s ease",
                          boxShadow: validating ? "none" : "0 4px 12px rgba(255, 122, 0, 0.3)"
                        }}
                        onMouseEnter={(e) => {
                          if (!e.currentTarget.disabled) {
                            e.currentTarget.style.transform = "scale(1.02)";
                            e.currentTarget.style.boxShadow = "0 6px 16px rgba(255, 122, 0, 0.4)";
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = "scale(1)";
                          e.currentTarget.style.boxShadow = "0 4px 12px rgba(255, 122, 0, 0.3)";
                        }}
                      >
                        {validating ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                            Validando...
                          </>
                        ) : (
                          <>
                            <i className="fas fa-check-circle me-2"></i>
                            Validar
                          </>
                        )}
                      </button>
                    </div>
                    <small className="text-muted mt-2 d-block" style={{ fontSize: "0.85rem" }}>
                      <i className="fas fa-info-circle me-1"></i>
                      Digite o código do ingresso (UUID) ou escaneie o QR Code. Pressione Enter ou clique em Validar.
                    </small>
                  </div>
                </form>
              </div>
            </div>

            {/* Estatísticas - Design Apple com cores da marca */}
            <div className="row g-3">
              <div className="col-4">
                <div className="card border-0 shadow-sm" style={{ 
                  borderRadius: "20px",
                  background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                  color: "#fff",
                  padding: "24px",
                  transition: "all 0.2s ease"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-4px)";
                  e.currentTarget.style.boxShadow = "0 8px 20px rgba(255, 122, 0, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(255, 122, 0, 0.2)";
                }}
                >
                  <div className="text-center">
                    <div style={{ fontSize: "2.5rem", fontWeight: "700", marginBottom: "8px" }}>
                      {stats.total}
                    </div>
                    <div style={{ fontSize: "0.9rem", opacity: 0.95 }}>
                      Total
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-4">
                <div className="card border-0 shadow-sm" style={{ 
                  borderRadius: "20px",
                  background: "linear-gradient(135deg, #28a745 0%, #20c997 100%)",
                  color: "#fff",
                  padding: "24px",
                  transition: "all 0.2s ease"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-4px)";
                  e.currentTarget.style.boxShadow = "0 8px 20px rgba(40, 167, 69, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(40, 167, 69, 0.2)";
                }}
                >
                  <div className="text-center">
                    <div style={{ fontSize: "2.5rem", fontWeight: "700", marginBottom: "8px" }}>
                      {stats.checkedIn}
                    </div>
                    <div style={{ fontSize: "0.9rem", opacity: 0.95 }}>
                      Validados
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-4">
                <div className="card border-0 shadow-sm" style={{ 
                  borderRadius: "20px",
                  background: "linear-gradient(135deg, #ffc107 0%, #ff9800 100%)",
                  color: "#fff",
                  padding: "24px",
                  transition: "all 0.2s ease"
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-4px)";
                  e.currentTarget.style.boxShadow = "0 8px 20px rgba(255, 193, 7, 0.3)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(255, 193, 7, 0.2)";
                }}
                >
                  <div className="text-center">
                    <div style={{ fontSize: "2.5rem", fontWeight: "700", marginBottom: "8px" }}>
                      {stats.pending}
                    </div>
                    <div style={{ fontSize: "0.9rem", opacity: 0.95 }}>
                      Pendentes
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Coluna Direita - Check-ins Recentes e Segurança */}
          <div className="col-lg-5">
            <div className="card border-0 shadow-sm mb-4" style={{ 
              borderRadius: "24px",
              background: "#ffffff",
            }}>
              <div className="card-body p-4">
                <div className="d-flex justify-content-between align-items-center mb-4">
                  <h5 className="mb-0 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
                    <i className="fas fa-clock me-2" style={{ color: "#ff7a00" }}></i>
                    Check-ins Recentes
                  </h5>
                  <button
                    className="btn btn-sm"
                    onClick={() => router.push(`/dashboard/checkin/historico${selectedEventId ? `?eventId=${selectedEventId}` : ''}`)}
                    style={{
                      borderRadius: "12px",
                      background: "#fff",
                      color: "#ff7a00",
                      border: "1px solid #ff7a00",
                      fontWeight: "600",
                      padding: "6px 12px",
                      fontSize: "0.85rem"
                    }}
                  >
                    <i className="fas fa-history me-1"></i>
                    Ver Histórico
                  </button>
                </div>
                
                {recentCheckIns.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    <i className="fas fa-ticket-alt fa-3x mb-3 opacity-25"></i>
                    <p>Nenhum check-in realizado ainda</p>
                  </div>
                ) : (
                  <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                    {recentCheckIns.map((checkIn, index) => (
                      <div
                        key={index}
                        className="d-flex justify-content-between align-items-center mb-3 p-3"
                        style={{
                          borderRadius: "16px",
                          background: index % 2 === 0 ? "#f5f5f7" : "transparent",
                          transition: "all 0.2s ease"
                        }}
                      >
                        <div>
                          <div className="fw-semibold" style={{ fontSize: "0.95rem", color: "#1d1d1f" }}>
                            {checkIn.buyerName}
                          </div>
                          <div className="text-muted small">
                            {checkIn.checkedInAt.toLocaleTimeString("pt-BR", { 
                              hour: "2-digit", 
                              minute: "2-digit" 
                            })}
                          </div>
                        </div>
                        <div className="text-end">
                          <div className="badge" style={{
                            background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                            color: "#fff",
                            padding: "8px 12px",
                            borderRadius: "12px",
                            fontSize: "0.85rem",
                            fontWeight: "600",
                            boxShadow: "0 2px 6px rgba(255, 122, 0, 0.3)"
                          }}>
                            {checkIn.quantity}x
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Card de Segurança */}
            <SecurityMonitorCard eventId={selectedEventId} organizerUid={user?.uid} />
          </div>
        </div>
      </div>

      {/* Scanner de QR Code */}
      {showScanner && (
        <QRCodeScanner
          onScanSuccess={async (decodedText) => {
            // O QR Code contém o ticket.code (UUID), não o ID do documento
            // Por padrão, tratamos como código (ticketCode), não como ticketId
            const trimmed = decodedText.trim();
            
            // Fechar scanner imediatamente
            setShowScanner(false);
            
            // Pequeno delay para garantir que o scanner foi fechado
            setTimeout(() => {
              // Sempre usar como código (o QR Code usa ticket.code)
              validateTicket(trimmed);
            }, 200);
          }}
          onScanError={(error) => {
            console.error('Erro ao escanear:', error);
          }}
          onClose={() => {
            setShowScanner(false);
          }}
        />
      )}

      {/* Feedback Visual */}
      {showFeedback && (
        <ValidationFeedback
          status={feedbackStatus}
          message={feedbackMessage}
          details={feedbackDetails}
          onClose={() => setShowFeedback(false)}
          autoClose={feedbackStatus === 'success' ? 3000 : 5000}
        />
      )}
    </div>
  );
}

