"use client";

import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { MetricGrid, type Metric } from "@/components/MetricGrid";
import { Tabs } from "@/components/Tabs";
import { CouponManager } from "@/components/dashboard/CouponManager";
import { PromoterManager } from "@/components/dashboard/PromoterManager";
import { LoadError } from "@/components/LoadError";
import { EventList, type EventPatch, type OrganizerEvent } from "@/components/dashboard/EventList";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import styles from "./dashboard.module.css";
import { authHeader } from "@/lib/auth-header";
import { loginUrl } from "@/utils/redirect";
import { csvCell } from "@/utils/csv";
import { withPromoterSales, type Promoter } from "@/utils/promoters";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { listen } from "@/lib/listen";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, collection, query, where, type Timestamp } from "firebase/firestore";
import dynamic from "next/dynamic";
import { ChartFilters, groupDataByPeriod, periodDates, type PeriodFilter, type GroupingFilter } from "@/components/ChartFilters";
import { ReportsDashboard } from "@/components/ReportsDashboard";
import { useToast } from "@/components/Toast";
import { TruncatedTableCell } from "@/components/TruncatedText";

const SalesByDayChart = dynamic(() => import("@/components/Charts").then(m => m.SalesByDayChart), { ssr: false });
const RevenueByEventChart = dynamic(() => import("@/components/Charts").then(m => m.RevenueByEventChart), { ssr: false });
const LocationChart = dynamic(() => import("@/components/DemographicsCharts").then(m => m.LocationChart), { ssr: false });
const NPSDashboard = dynamic(() => import("@/components/NPSDashboard").then(m => m.NPSDashboard), { ssr: false });

type UserDoc = {
  uid: string;
  email: string;
  type: "person" | "company";
  name?: string;
  photoURL?: string;
};

export default function DashboardPage() {
  const router = useRouter();
  const { success, warning, error: toastError } = useToast();
  const [failures, setFailures] = useState<Record<string, boolean>>({}); // cada lista responde pela própria falha
  const loadFailed = Object.values(failures).some(Boolean);
  const [loading, setLoading] = useState(true);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [events, setEvents] = useState<Array<OrganizerEvent & { _createdAtMs: number }>>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "draft">("all");
  const filteredEvents = events.filter(e => {
    if (statusFilter === "active") return !!e.active && !e.draft;
    if (statusFilter === "inactive") return !e.active && !e.draft;
    if (statusFilter === "draft") return !!e.draft;
    return true;
  });
  // Só vale o que está à vista: um evento escondido pelo filtro não pode ser excluído junto
  const selected = filteredEvents.filter((e) => selectedIds[e.id]).map((e) => e.id);
  const allSelected = filteredEvents.length > 0 && filteredEvents.every(e => !!selectedIds[e.id]);
  const [tickets, setTickets] = useState<Array<{
    id: string;
    eventId: string;
    quantity: number;
    createdAt?: Timestamp;
    checkedIn?: boolean;
    promoterLinkCode?: string | null;
    ticketTypeId?: string | null;
    price?: number;
  }>>([]);
  const [promoters, setPromoters] = useState<Array<Promoter & { createdAtMs: number }>>([]);
  const promoterSales = useMemo(() => withPromoterSales(promoters, tickets), [promoters, tickets]);
  const promotersData = useMemo(() => [...promoterSales].sort((a, b) => b.totalSales - a.totalSales), [promoterSales]);

  // Vendidos e receita por evento. O preço do ingresso é o que foi pago ao organizador, já com o desconto
  const sales = useMemo(() => {
    const byEvent: Record<string, { sold: number; revenue: number }> = {};
    for (const ticket of tickets) {
      const total = (byEvent[ticket.eventId] ??= { sold: 0, revenue: 0 });
      total.sold += ticket.quantity;
      total.revenue += Number(ticket.price ?? ticket.quantity * (events.find((e) => e.id === ticket.eventId)?.price || 0));
    }
    return byEvent;
  }, [tickets, events]);
  
  // Vendas por local
  const [salesByLocation, setSalesByLocation] = useState<{ labels: string[]; values: number[] }>({ labels: [], values: [] });
  
  // Dados de performance de lotes
  const [lotPerformance, setLotPerformance] = useState<{
    labels: string[];
    values: number[];
  }>({ labels: [], values: [] });
  
  // KPIs Críticos (Nível Superior - Cockpit)
  const totalSold = Object.values(sales).reduce((acc, v) => acc + (v.sold || 0), 0);
  const totalRevenue = Object.values(sales).reduce((acc, v) => acc + (v.revenue || 0), 0);
  
  // Ticket Médio
  const totalTransactions = tickets.length;
  const averageTicket = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
  
  // Parte dos ingressos vendidos que já passou pela entrada
  const checkedInQuantity = tickets.reduce((acc, t) => acc + (t.checkedIn ? t.quantity : 0), 0);
  const checkInRate = totalSold > 0 ? (checkedInQuantity / totalSold) * 100 : 0;
  
  // Series para gráficos
  const [salesByDayLabels, setSalesByDayLabels] = useState<string[]>([]);
  const [salesByDayValues, setSalesByDayValues] = useState<number[]>([]);
  const [revenueByEventLabels, setRevenueByEventLabels] = useState<string[]>([]);
  const [revenueByEventValues, setRevenueByEventValues] = useState<number[]>([]);
  
  // Filtros para gráficos
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("30days");
  const [groupingFilter, setGroupingFilter] = useState<GroupingFilter>("daily");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  
  useEffect(() => {
    let active = true;
    let subscriptions: Array<() => void> = [];
    const stop = () => {
      subscriptions.forEach((unsubscribe) => unsubscribe());
      subscriptions = [];
    };

    const unsub = onAuthStateChanged(auth, async (user) => {
      stop();
      if (!user) {
        router.replace(loginUrl());
        return;
      }
      const mark = (name: string, failed: boolean) => setFailures((all) => (!!all[name] === failed ? all : { ...all, [name]: failed }));
      const data = await getDoc(doc(db, "users", user.uid)).then((snap) => (snap.data() as UserDoc | undefined) ?? null).catch((error) => {
        console.error("Erro ao carregar a conta:", error);
        if (active) mark("account", true);
      });
      if (!active || data === undefined || auth.currentUser?.uid !== user.uid) return;
      if (data?.type !== "company") {
        warning("Acesso restrito", "Apenas empresas podem acessar o painel.");
        router.replace("/usuario");
        return;
      }
      setUserDoc(data);

      const watch = (name: string, onDocs: Parameters<typeof listen>[1]) =>
        listen(query(collection(db, name), where("organizerUid", "==", user.uid)), (docs) => {
          onDocs(docs);
          mark(name, false);
        }, () => mark(name, true));
      subscriptions = [
        watch("events", (docs) => {
          const rows = docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              eventName: v.eventName ?? "",
              location: v.location ?? "",
              date: v.date ?? "",
              price: Number(v.price ?? 0),
              tickets: Number(v.tickets ?? 0),
              category: v.category ?? "",
              description: v.description ?? "",
              capacity: Number(v.capacity ?? 0),
              imageUrl: v.imageUrl ?? "",
              active: typeof v.active === "boolean" ? v.active : true,
              draft: v.draft === true,
              ticketTypes: Array.isArray(v.ticketTypes) ? v.ticketTypes : [],
              _createdAtMs: v.createdAt?.toMillis?.() ?? 0,
            };
          });
          rows.sort((a, b) => b._createdAtMs - a._createdAtMs);
          setEvents(rows);
          setLoading(false);
        }),
        watch("tickets", (docs) => {
          setTickets(docs.map((d) => {
            const t = d.data();
            return {
              id: d.id,
              eventId: t.eventId || "",
              quantity: Number(t.quantity || 0),
              createdAt: t.createdAt,
              checkedIn: t.checkedIn,
              promoterLinkCode: t.promoterLinkCode || null,
              ticketTypeId: t.ticketTypeId || null,
              price: t.price,
            };
          }));
        }),
        watch("promoters", (docs) => {
          const rows = docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              name: v.name ?? "",
              email: v.email ?? "",
              commissionType: v.commissionType ?? "percent",
              commissionValue: Number(v.commissionValue ?? 0),
              linkCode: v.linkCode || d.id,
              createdAtMs: v.createdAt?.toMillis?.() ?? 0,
            };
          });
          setPromoters(rows.sort((a, b) => b.createdAtMs - a.createdAtMs));
        }),
      ];
    });
    return () => {
      active = false;
      stop();
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- o toast só avisa; não deve refazer as assinaturas
  }, [router]);

  // Vendas por local do evento
  useEffect(() => {
    if (tickets.length === 0) {
      setSalesByLocation({ labels: [], values: [] });
      return;
    }

    const byLocation: Record<string, number> = {};
    tickets.forEach((ticket) => {
      const place = events.find((e) => e.id === ticket.eventId)?.location?.split(",")[0].trim();
      if (place) byLocation[place] = (byLocation[place] || 0) + (ticket.quantity || 1);
    });
    const top = Object.entries(byLocation).sort((a, b) => b[1] - a[1]).slice(0, 5);
    setSalesByLocation({ labels: top.map(([place]) => place), values: top.map(([, count]) => count) });
  }, [tickets, events]);

  // Calcular performance de lotes
  useEffect(() => {
    if (events.length === 0) {
      setLotPerformance({ labels: [], values: [] });
      return;
    }

    const lotSales: Record<string, number> = {};
    
    events.forEach((event) => {
      if (event.ticketTypes.length > 0) {
        // Se tem tipos de ingresso, calcular por tipo
        event.ticketTypes.forEach((ticketType) => {
          const typeLabel = ticketType.label || "Padrão";
          const salesForType = tickets
            .filter(t => t.eventId === event.id && (t.ticketTypeId || event.ticketTypes[0].id) === ticketType.id)
            .reduce((acc, t) => acc + t.quantity, 0);
          lotSales[`${event.eventName || "Evento"} - ${typeLabel}`] = (lotSales[`${event.eventName || "Evento"} - ${typeLabel}`] || 0) + salesForType;
        });
      } else {
        // Sem tipos, usar o evento como lote
        const eventName = event.eventName || event.description || "Evento";
        lotSales[eventName] = sales[event.id]?.sold || 0;
      }
    });

    // Ordenar por vendas
    const sortedLots = Object.entries(lotSales)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10); // Top 10

    setLotPerformance({
      labels: sortedLots.map(([label]) => label.length > 30 ? label.substring(0, 30) + "..." : label),
      values: sortedLots.map(([, count]) => count),
    });
  }, [events, tickets, sales]);

  // Processa dados baseado nos filtros
  useEffect(() => {
    const { start, end } = periodDates(periodFilter, customStartDate, customEndDate);
    const filteredData = tickets.flatMap(({ createdAt, quantity }) => {
      const date = createdAt?.toDate?.();
      return date && date >= start && date <= end ? [{ date, value: quantity }] : [];
    });

    // Agrupa dados
    const groupedData = groupDataByPeriod(filteredData, groupingFilter);
    
    // Atualiza gráfico de vendas por dia
    setSalesByDayLabels(groupedData.map(d => d.label));
    setSalesByDayValues(groupedData.map(d => d.value));
    
    // Atualiza gráfico de receita por evento
    const evLabels: string[] = [];
    const evValues: number[] = [];
    for (const e of events) {
      const s = sales[e.id] || { sold: 0, revenue: 0 };
      evLabels.push(e.eventName || e.description || e.location || "Evento");
      evValues.push(s.revenue || 0);
    }
    setRevenueByEventLabels(evLabels);
    setRevenueByEventValues(evValues);
  }, [tickets, periodFilter, groupingFilter, customStartDate, customEndDate, sales, events]);

  /** Chama a rota do evento e mostra o motivo quando ela recusa. */
  async function requestEvent(id: string, method: "PATCH" | "DELETE", body?: EventPatch) {
    try {
      const response = await fetch(`/api/events/${id}/`, {
        method,
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: body && JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      return response.ok ? null : String(result.error || "Tente de novo em instantes.");
    } catch {
      return "Verifique sua conexão e tente de novo.";
    }
  }

  async function handleUpdateEvent(id: string, patch: EventPatch) {
    const before = events.find((event) => event.id === id);
    const problem = await requestEvent(id, "PATCH", patch);
    if (problem) {
      toastError("Não foi possível salvar", problem);
      return false;
    }
    success(patch.publish ? "Evento publicado" : "Alteração salva");
    // Quem já comprou recebe um e-mail quando a data ou o local mudam
    if (before && !before.draft && ((patch.date && patch.date !== before.date) || (patch.location && patch.location !== before.location))) {
      await fetch(`/api/events/${id}/notify-change/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ date: before.date, location: before.location }),
      }).catch((error) => console.error("Aviso de mudança não enviado:", error));
    }
    return true;
  }

  async function handleDeleteEvents(ids: string[]) {
    const question = ids.length === 1 ? "Excluir este evento?" : `Excluir ${ids.length} eventos?`;
    if (ids.length === 0 || !window.confirm(`${question} Esta ação não pode ser desfeita.`)) return;
    setDeletingIds((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, true])) }));
    const problems = await Promise.all(ids.map((id) => requestEvent(id, "DELETE")));
    const failed = problems.filter((problem) => problem !== null);
    setDeletingIds((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !ids.includes(id))));
    setSelectedIds((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !ids.includes(id) || problems[ids.indexOf(id)] !== null)));
    if (failed.length > 0) toastError(ids.length === 1 ? "Evento não excluído" : `${failed.length} de ${ids.length} eventos não foram excluídos`, failed[0]);
    else success(ids.length === 1 ? "Evento excluído" : `${ids.length} eventos excluídos`);
  }

  async function handleBulkToggle(active: boolean) {
    // O rascunho é publicado na própria linha, que confere o que falta preencher
    const ids = selected.filter((id) => !events.find((event) => event.id === id)?.draft);
    if (ids.length === 0) {
      warning("Rascunhos não mudam por aqui", "Use Publicar em cada rascunho.");
      return;
    }
    const failed = (await Promise.all(ids.map((id) => requestEvent(id, "PATCH", { active })))).filter((problem) => problem !== null);
    if (failed.length > 0) toastError(`${failed.length} de ${ids.length} eventos não mudaram`, failed[0]);
    else success(active ? "Eventos ativados" : "Eventos desativados");
  }

  if (loadFailed) {
    return <div className="tx-page"><div className="container"><LoadError page title="Não conseguimos carregar o painel" /></div></div>;
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  const companyName = userDoc?.name || "Sua empresa";
  const hasSelection = selected.length > 0;
  const hasSales = tickets.length > 0;
  const brl = (value: number) =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  const metrics: Metric[] = [
    { icon: "banknote", label: "Vendas líquidas", value: brl(totalRevenue), hint: "Com descontos, sem a taxa do comprador" },
    { icon: "ticket", label: "Ingressos vendidos", value: String(totalSold), hint: "Pagos e confirmados" },
    { icon: "receipt-text", label: "Ticket médio", value: brl(averageTicket), hint: "Por compra" },
    { icon: "scan-line", label: "Check-in", value: `${checkInRate.toFixed(1).replace(".", ",")}%`, hint: `${checkedInQuantity} de ${totalSold} ingressos` },
  ];

  const statusOptions = [
    { id: "all", label: "Todos" },
    { id: "active", label: "Ativos" },
    { id: "inactive", label: "Inativos" },
    { id: "draft", label: "Rascunhos" },
  ] as const;

  function exportSalesCsv() {
    const lines = [
      ["Evento", "Vendidos", "Receita (BRL)"],
      ...events.map((e) => [e.eventName || e.description || e.location, sales[e.id]?.sold ?? 0, (sales[e.id]?.revenue ?? 0).toFixed(2)]),
    ].map((row) => row.map(csvCell).join(","));
    const csvContent = "\uFEFF" + lines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "relatorio_vendas.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const salesChart = hasSales && salesByDayValues.length > 0 ? (
    <SalesByDayChart labels={salesByDayLabels} values={salesByDayValues} />
  ) : (
    <EmptyState icon="trending-up" title="Sem vendas neste período" text="Quando um ingresso for vendido, a linha aparece aqui." />
  );

  const overview = (
    <>
      <MetricGrid metrics={metrics} />

      <section className="card border-0 mb-4" aria-labelledby="meus-eventos">
        <div className="card-body p-3 p-md-4">
          <div className={styles.listHeader}>
            <h2 id="meus-eventos" className="tx-section-title"><Icon name="calendar-days" size={20} />Meus eventos</h2>
            <button className="btn btn-brand" onClick={() => router.push("/dashboard/novo-evento")}>
              <Icon name="plus" size={16} className="me-2" />
              Criar evento
            </button>
          </div>

          {events.length === 0 ? (
            <EmptyState icon="calendar-plus" title="Nenhum evento ainda" text="Crie o primeiro para começar a vender ingressos." />
          ) : (
            <>
              <div className={styles.toolbar}>
                <div className="chip-group" role="group" aria-label="Filtrar por status">
                  {statusOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`chip ${statusFilter === option.id ? "active" : ""}`}
                      aria-pressed={statusFilter === option.id}
                      onClick={() => setStatusFilter(option.id)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <label className={styles.selectAll}>
                  <input
                    className="form-check-input m-0"
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => setSelectedIds(e.target.checked ? Object.fromEntries(filteredEvents.map((ev) => [ev.id, true])) : {})}
                  />
                  Selecionar todos
                </label>
              </div>
              {hasSelection && (
                <div className={styles.bulk} role="group" aria-label="Ações para os eventos selecionados">
                  <strong>{selected.length} selecionado(s)</strong>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleBulkToggle(true)}>Ativar</button>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleBulkToggle(false)}>Desativar</button>
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteEvents(selected)}>
                    <Icon name="trash-2" size={16} className="me-2" />
                    Excluir
                  </button>
                </div>
              )}
              <EventList
                events={filteredEvents}
                sales={sales}
                selectedIds={selectedIds}
                editingId={editing}
                deletingIds={deletingIds}
                onSelect={(id, checked) => setSelectedIds((prev) => ({ ...prev, [id]: checked }))}
                onEdit={setEditing}
                onUpdate={handleUpdateEvent}
                onDelete={(id) => handleDeleteEvents([id])}
                onShowAll={() => setStatusFilter("all")}
              />
            </>
          )}
        </div>
      </section>
    </>
  );

  const salesTab = (
    <>
      <section className="card border-0 mb-4">
        <div className="card-body p-3 p-md-4">
          <div className={styles.listHeader}>
            <h2 className="tx-section-title"><Icon name="trending-up" size={20} />Vendas ao longo do tempo</h2>
            <button type="button" className="btn btn-secondary" onClick={exportSalesCsv}>
              <Icon name="download" size={16} className="me-2" />
              Exportar CSV
            </button>
          </div>
          <ChartFilters
            period={periodFilter}
            onPeriodChange={setPeriodFilter}
            grouping={groupingFilter}
            onGroupingChange={setGroupingFilter}
            customStartDate={customStartDate}
            customEndDate={customEndDate}
            onCustomDateChange={(start, end) => {
              setCustomStartDate(start);
              setCustomEndDate(end);
            }}
            showGrouping={true}
          />
          <div className={styles.chart}>{salesChart}</div>
        </div>
      </section>

      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <section className="card border-0 h-100">
            <div className="card-body p-3 p-md-4">
              <h2 className="tx-section-title mb-3"><Icon name="banknote" size={20} />Receita por evento</h2>
              <div className={styles.chart}>
                {hasSales ? <RevenueByEventChart labels={revenueByEventLabels} values={revenueByEventValues} /> : <EmptyState icon="banknote" title="Sem receita ainda" />}
              </div>
            </div>
          </section>
        </div>
        <div className="col-lg-6">
          <section className="card border-0 h-100">
            <div className="card-body p-3 p-md-4">
              <h2 className="tx-section-title mb-3"><Icon name="layers" size={20} />Ingressos por lote</h2>
              <div className={styles.chart}>
                {lotPerformance.labels.length > 0 ? <RevenueByEventChart unit="tickets" labels={lotPerformance.labels} values={lotPerformance.values} /> : <EmptyState icon="layers" title="Sem vendas por lote ainda" />}
              </div>
            </div>
          </section>
        </div>
      </div>

        {/* Tabela Resumo de Eventos */}
        <div className="card shadow-sm border-0 mb-4" style={{ 
          borderRadius: "16px"
        }}>
          <div className="card-body p-4">
            <h5 className="mb-3 fw-semibold" style={{ fontSize: "1.2rem", color: "var(--text-primary)" }}>
              <Icon name="table" className="me-2" />
              Resumo por evento
            </h5>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: "#f8f9fa" }}>
                  <tr>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Evento</th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Vendidos</th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Receita</th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Restantes</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => {
                    const s = sales[e.id] || { sold: 0, revenue: 0 };
                    const remaining = (e.tickets ?? 0);
                    return (
                      <tr key={e.id} style={{ transition: "background-color 0.2s ease" }}
                      >
                        <td style={{ padding: "14px 12px" }}>
                          <strong style={{ color: "var(--text-primary)" }}>
                            <TruncatedTableCell text={e.eventName || e.description || e.location || "Evento sem nome"} maxLength={30} />
                          </strong>
                        </td>
                        <td style={{ padding: "14px 12px", textAlign: "right" }}>
                          <span className="tx-num">
                            {s.sold}
                          </span>
                        </td>
                        <td style={{ padding: "14px 12px", textAlign: "right" }}>
                          <strong style={{ color: "var(--brand-text)" }}>
                            {s.revenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </strong>
                        </td>
                        <td style={{ padding: "14px 12px", textAlign: "right" }}>
                          <span className="text-muted">{remaining}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
    </>
  );

  const audience = (
    <>
      <section className="card border-0 mb-4">
        <div className="card-body p-3 p-md-4">
          <h2 className="tx-section-title mb-3"><Icon name="map-pin" size={20} />Vendas por local</h2>
          <div className={styles.chartShort}>
            {salesByLocation.labels.length > 0 ? <LocationChart labels={salesByLocation.labels} values={salesByLocation.values} /> : <EmptyState icon="map-pin" title="Sem vendas ainda" />}
          </div>
        </div>
      </section>
      <NPSDashboard organizerUid={userDoc?.uid || ""} />
    </>
  );

  const promotions = (
    <>
      <CouponManager />
      <PromoterManager promoters={promoterSales} />
      <section className="card border-0 mt-4">
        <div className="card-body p-3 p-md-4">
          <h2 className="tx-section-title mb-3"><Icon name="trophy" size={20} />Ranking de promoters</h2>
          <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead style={{ background: "#f8f9fa" }}>
                    <tr>
                      <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Promoter
                      </th>
                      <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Vendas
                      </th>
                      <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Receita
                      </th>
                      <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Comissão
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {promotersData.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-4 text-muted">
                          <Icon name="info" className="me-2" />
                          Dados de promoters serão exibidos aqui quando houver vendas rastreadas
                        </td>
                      </tr>
                    ) : (
                      promotersData.map((promoter, index) => (
                        <tr 
                          key={promoter.id}
                          style={{ transition: "background-color 0.2s ease" }}
                        >
                          <td style={{ padding: "14px 12px" }}>
                            <div className="d-flex align-items-center gap-2">
                              {index === 0 && (
                                <Icon name="trophy" size={18} aria-label="Quem mais vendeu" />
                              )}
                              <strong style={{ color: "var(--text-primary)" }}>{promoter.name}</strong>
                            </div>
                          </td>
                          <td style={{ padding: "14px 12px", textAlign: "right" }}>
                            <span className="tx-num">
                              {promoter.ticketCount}
                            </span>
                          </td>
                          <td style={{ padding: "14px 12px", textAlign: "right" }}>
                            <strong style={{ color: "var(--brand-text)" }}>
                              {promoter.totalSales.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </strong>
                          </td>
                          <td style={{ padding: "14px 12px", textAlign: "right" }}>
                            <strong style={{ color: "var(--success)" }}>
                              {promoter.totalCommission.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </strong>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
        </div>
      </section>
    </>
  );

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }}>
        <header className={styles.header}>
          <Avatar src={userDoc?.photoURL || auth.currentUser?.photoURL} name={companyName} size={64} />
          <div className={styles.headerText}>
            <h1 className="tx-page-title">{companyName}</h1>
            <p className="text-muted mb-0">Painel do organizador</p>
          </div>
          <div className={styles.headerActions}>
            <button className="btn btn-secondary" onClick={() => router.push("/dashboard/perfil")}>
              <Icon name="building-2" size={16} className="me-2" />
              Perfil
            </button>
            <button className="btn btn-secondary" onClick={() => router.push("/dashboard/checkin")}>
              <Icon name="scan-line" size={16} className="me-2" />
              Fazer check-in
            </button>
          </div>
        </header>

        <Tabs
          label="Seções do painel"
          items={[
            { id: "overview", label: "Visão geral", icon: "layout-dashboard", content: overview },
            { id: "sales", label: "Vendas", icon: "receipt-text", content: salesTab },
            { id: "audience", label: "Público", icon: "users", content: audience },
            { id: "promotions", label: "Cupons e promoters", icon: "ticket-percent", content: promotions },
            {
              id: "reports",
              label: "Relatórios",
              icon: "file-text",
              content: <ReportsDashboard events={events} organizerUid={auth.currentUser?.uid || ""} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
