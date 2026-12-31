"use client";

import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { MetricGrid } from "@/components/MetricGrid";
import { Skeleton } from "@/components/Skeleton";
import { formatEventDate, isEventUpcoming } from "@/utils/dateUtils";
import { useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useOrganizer } from "@/hooks/useAccount";
import { listen } from "@/lib/listen";
import { LoadError } from "@/components/LoadError";
import { db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { collection, query, where, getDocsFromServer, type DocumentData } from "firebase/firestore";
import { useToast } from "@/components/Toast";
import { offlineStorage, type PendingValidation } from "@/utils/offlineStorage";
import { SecurityMonitorCard } from "@/components/SecurityMonitorCard";
import { ValidationFeedback } from "@/components/ValidationFeedback";

const QRCodeScanner = dynamic(() => import("@/components/QRCodeScanner").then((m) => m.QRCodeScanner), { ssr: false });

/** O evento de hoje ou o próximo vem primeiro; os encerrados ficam no fim. */
const byDoorOrder = (a: { date: string }, b: { date: string }) =>
  Number(isEventUpcoming(b.date)) - Number(isEventUpcoming(a.date))
  || (isEventUpcoming(a.date) ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));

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
  const { status, user } = useOrganizer();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [countFailed, setCountFailed] = useState(false);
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
    if (!user) return;
    getDocsFromServer(query(collection(db, "events"), where("organizerUid", "==", user.uid)))
      .then((snap) => {
        const list = snap.docs
          .filter((d) => d.data().draft !== true)
          .map((d) => ({ id: d.id, eventName: d.data().eventName || "Sem nome", date: d.data().date || "" }))
          .sort(byDoorOrder);
        setEvents(list);
        setSelectedEventId((current) => current ?? list[0]?.id ?? null);
        setLoading(false);
      })
      .catch((error) => {
        console.error("Erro ao carregar eventos:", error);
        setFailed(true);
      });
  }, [user]);

  // Carregar estatísticas e check-ins recentes
  useEffect(() => {
    if (!selectedEventId || !user) return;

    const ticketsQuery = query(
      collection(db, "tickets"),
      where("organizerUid", "==", user.uid),
      where("eventId", "==", selectedEventId)
    );

    // Um pedido pode ter vários ingressos: a portaria conta pessoas
    const people = (list: DocumentData[]) => list.reduce((sum, t) => sum + Number(t.quantity || 1), 0);
    const unsub = listen(ticketsQuery, (docs) => {
      const tickets = docs.map(d => d.data());
      const total = people(tickets);
      const checkedIn = people(tickets.filter(t => t.checkedIn || t.status === 'validado'));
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
      setCountFailed(false);
    }, () => setCountFailed(true));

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
        setFeedbackMessage("Entrada liberada");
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
          errorMessage = "Ingresso já usado";
          const checkedInAt = data.checkedInAt 
            ? new Date(data.checkedInAt.seconds * 1000).toLocaleString('pt-BR')
            : 'Horário não disponível';
          errorDetails = `Este ingresso foi validado em ${checkedInAt}`;
        } else if (data.code === 'NOT_FOUND') {
          errorMessage = "Ingresso inválido";
          errorDetails = "Não achamos esse código. Confira se foi digitado por inteiro.";
        } else if (data.code === 'WRONG_EVENT') {
          errorMessage = "Ingresso de outro evento";
          errorDetails = "Este ingresso é de outro evento.";
        }

        setFeedbackStatus('error');
        setFeedbackMessage(errorMessage);
        setFeedbackDetails(errorDetails);
        setShowFeedback(true);
        
        // Também mostrar toast
        toastError(errorMessage, errorDetails);
        inputRef.current?.focus();
      }
    } catch (err) {
      // Sem internet (ou com Wi-Fi que não chega à internet: fetch falha com TypeError), guarda para enviar depois
      if (!isOnline || !navigator.onLine || err instanceof TypeError) {
        if (pendingValidations.some(p => p.ticketCode === codeOrId.trim() && p.eventId === selectedEventId)) {
          inputRef.current?.focus();
          setFeedbackStatus('error');
          setFeedbackMessage("Ingresso já lido");
          setFeedbackDetails("Este código já foi lido sem internet e está na fila de envio.");
          setShowFeedback(true);
          return;
        }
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

  if (failed || status === "failed") {
    return <div className="tx-page"><div className="container"><LoadError page title="Não conseguimos carregar o check-in" /></div></div>;
  }

  if (loading) {
    return (
      <div className="tx-page">
        <div className="container" style={{ maxWidth: 1100 }} aria-busy="true">
          <span role="status" className="visually-hidden">Carregando o check-in</span>
          <Skeleton width={240} height={36} className="mb-4" />
          <div className="row g-4">
            <div className="col-lg-7"><Skeleton height={340} style={{ borderRadius: 16 }} /></div>
            <div className="col-lg-5"><Skeleton height={340} style={{ borderRadius: 16 }} /></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tx-page checkin-page">
      <div className="container" style={{ maxWidth: 1100 }}>
        <BackLink href="/dashboard">Voltar ao painel</BackLink>
        <h1 className="tx-page-title mb-4">Check-in</h1>

        {!isOnline && (
          <div className="alert alert-warning" role="status">
            <Icon name="wifi-off" className="me-2" />
            <strong>Sem internet.</strong> As validações ficam salvas aqui e são enviadas quando a conexão voltar.
            {pendingValidations.length > 0 && (
              <span className="ms-1">({pendingValidations.length} pendente{pendingValidations.length !== 1 ? "s" : ""})</span>
            )}
          </div>
        )}

        {events.length === 0 ? (
          <div className="card border-0">
            <EmptyState icon="calendar-plus" title="Nenhum evento para fazer check-in" text="Crie um evento e venda ingressos para validar a entrada por aqui.">
              <button type="button" className="btn btn-brand" onClick={() => router.push("/dashboard/novo-evento")}>Criar evento</button>
            </EmptyState>
          </div>
        ) : (
          <>
            {countFailed && isOnline && <div className="alert alert-warning" role="status">A contagem não carregou. A validação dos ingressos continua funcionando.</div>}
            <MetricGrid
              metrics={[
                { icon: "ticket", label: "Vendidos", value: countFailed ? "—" : String(stats.total) },
                { icon: "circle-check", label: "Validados", value: countFailed ? "—" : String(stats.checkedIn) },
                { icon: "clock", label: "Faltam", value: countFailed ? "—" : String(stats.pending) },
              ]}
            />
            <div className="row g-4">
              <div className="col-lg-7">
                <div className="card border-0 mb-4">
                  <div className="card-body p-3 p-md-4">
                    <label className="form-label fw-semibold" htmlFor="checkin-event">Evento</label>
                    <select
                      id="checkin-event"
                      className="form-select mb-4"
                      value={selectedEventId || ""}
                      onChange={(e) => setSelectedEventId(e.target.value)}
                    >
                      {events.map((event) => (
                        <option key={event.id} value={event.id}>{event.eventName} ({formatEventDate(event.date)})</option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="btn btn-brand btn-lg w-100"
                      onClick={() => setShowScanner(true)}
                      disabled={validating || !selectedEventId}
                    >
                      <Icon name="scan-line" size={20} className="me-2" />
                      Escanear QR Code
                    </button>

                    <form onSubmit={handleSubmit} className="border-top mt-4 pt-4">
                      <label className="form-label fw-semibold" htmlFor="ticket-code">Ou digite o código do ingresso</label>
                      <input
                        ref={inputRef}
                        id="ticket-code"
                        type="text"
                        className="form-control mb-3"
                        value={ticketCode}
                        onChange={(e) => setTicketCode(e.target.value.trim())}
                        aria-describedby="ticket-code-help"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        disabled={!selectedEventId}
                        style={{ minHeight: 52, fontFamily: "ui-monospace, Consolas, monospace" }}
                      />
                      <button type="submit" className="btn btn-secondary btn-lg w-100" disabled={!ticketCode || validating || !selectedEventId}>
                        {validating ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Validando...</> : "Validar ingresso"}
                      </button>
                      <p id="ticket-code-help" className="form-text mb-0">O código fica logo abaixo do QR Code, no ingresso do participante.</p>
                    </form>
                  </div>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="card border-0 mb-4">
                  <div className="card-body p-3 p-md-4">
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
                      <h2 className="tx-section-title"><Icon name="clock" size={20} />Últimas entradas</h2>
                      <button
                        className="btn btn-link btn-sm"
                        onClick={() => router.push(`/dashboard/checkin/historico${selectedEventId ? `?eventId=${selectedEventId}` : ""}`)}
                      >
                        Ver histórico
                      </button>
                    </div>
                    {recentCheckIns.length === 0 ? (
                      <EmptyState icon="scan-line" title="Ninguém entrou ainda" text="Cada ingresso validado aparece aqui." />
                    ) : (
                      <ul className="list-unstyled mb-0" style={{ maxHeight: 400, overflowY: "auto" }}>
                        {recentCheckIns.map((checkIn, index) => (
                          <li key={index} className="d-flex justify-content-between align-items-center gap-3 py-2 border-bottom">
                            <span>
                              <span className="d-block fw-semibold">{checkIn.buyerName}</span>
                              <span className="text-muted small tx-num">
                                {checkIn.checkedInAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                              </span>
                            </span>
                            <span className="badge badge-status-active">{checkIn.quantity} {checkIn.quantity === 1 ? "entrada" : "entradas"}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <SecurityMonitorCard eventId={selectedEventId} organizerUid={user?.uid} />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Scanner de QR Code */}
      {showScanner && (
        <QRCodeScanner
          onScanSuccess={(decodedText) => {
            // O QR Code leva o código do ingresso, não o ID do documento
            setShowScanner(false);
            validateTicket(decodedText.trim());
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

