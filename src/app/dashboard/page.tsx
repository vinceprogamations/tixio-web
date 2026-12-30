"use client";

import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { MetricGrid, type Metric } from "@/components/MetricGrid";
import { Tabs } from "@/components/Tabs";
import { EventList } from "@/components/dashboard/EventList";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import styles from "./dashboard.module.css";
import { authHeader } from "@/lib/auth-header";
import { formatEventDate } from "@/utils/dateUtils";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, getDocs, collection, onSnapshot, query, where, deleteDoc, addDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import dynamic from "next/dynamic";
import { ChartFilters, groupDataByPeriod, type PeriodFilter, type GroupingFilter } from "@/components/ChartFilters";
import { AttendeeListReport, FinancialReport } from "@/components/AdvancedReports";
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
  const { warning } = useToast();
  const [loading, setLoading] = useState(true);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [events, setEvents] = useState<Array<{
    id: string;
    eventName?: string;
    location: string;
    date: string;
    price: number;
    tickets: number;
    category?: string;
    description?: string;
    capacity?: number;
    imageUrl?: string;
    active?: boolean;
    draft?: boolean;
    _createdAtMs?: number;
  }>>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const allSelected = events.length > 0 && events.every(e => !!selectedIds[e.id]);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "draft">("all");
  const filteredEvents = events.filter(e => {
    if (statusFilter === "active") return !!e.active && !e.draft;
    if (statusFilter === "inactive") return !e.active && !e.draft;
    if (statusFilter === "draft") return !!e.draft;
    return true;
  });
  const [sales, setSales] = useState<Record<string, { sold: number; revenue: number }>>({});
  const [tickets, setTickets] = useState<Array<{
    id: string;
    eventId: string;
    userUid: string;
    organizerUid: string;
    quantity: number;
    code: string;
    paymentIntentId: string;
    status: string;
    createdAt?: unknown;
    buyerName?: string | null;
    buyerEmail?: string | null;
    checkedIn?: boolean;
    checkedInAt?: unknown;
    checkedInBy?: string;
    promoterLinkCode?: string | null;
    ticketTypeId?: string | null;
    price?: number;
  }>>([]);
  const [promotersData, setPromotersData] = useState<Array<{
    id: string;
    name: string;
    totalSales: number;
    totalCommission: number;
    ticketCount: number;
  }>>([]);
  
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
  
  // Calcular Vendas Líquidas (descontando taxas da plataforma - assumindo 5% por padrão)
  const platformFeePercent = 5; // Taxa da plataforma
  const netRevenue = totalRevenue * (1 - platformFeePercent / 100);
  
  // Ticket Médio
  const totalTransactions = tickets.length;
  const averageTicket = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
  
  // Parte dos ingressos vendidos que já passou pela entrada
  const checkedInQuantity = tickets.reduce((acc, t) => acc + (t.checkedIn ? t.quantity : 0), 0);
  const checkInRate = totalSold > 0 ? (checkedInQuantity / totalSold) * 100 : 0;
  
  const activeEvents = events.filter((e) => e.active).length;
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
  
  // Dados brutos para processamento
  const [rawSalesData, setRawSalesData] = useState<Array<{ date: Date; value: number; eventId: string }>>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        router.replace("/login");
        return;
      }
      const data = snap.data() as UserDoc;
      if (!data || data.type !== "company") {
        try { warning("Acesso restrito", "Apenas empresas podem acessar o Dashboard."); } catch {}
        router.replace("/usuario");
        return;
      }
      setUserDoc(data);
      setLoading(false);

      // Subscribe aos eventos desta empresa
      const q = query(
        collection(db, "events"),
        where("organizerUid", "==", user.uid)
      );
      const unsubEvents = onSnapshot(q, (snap) => {
        const rows = snap.docs.map((d) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const v = d.data() as any;
          return {
            id: d.id,
            eventName: v.eventName ?? "",
            location: v.location ?? "",
            date: v.date ?? "",
            price: typeof v.price === "number" ? v.price : Number(v.price ?? 0),
            tickets: typeof v.tickets === "number" ? v.tickets : Number(v.tickets ?? 0),
            category: v.category ?? "",
            description: v.description ?? "",
            capacity: typeof v.capacity === "number" ? v.capacity : Number(v.capacity ?? 0),
            imageUrl: v.imageUrl ?? "",
            active: typeof v.active === "boolean" ? v.active : true,
            draft: v.draft === true,
            _createdAtMs: v.createdAt?.toMillis ? v.createdAt.toMillis() : 0,
          };
        });
        rows.sort((a, b) => (b._createdAtMs || 0) - (a._createdAtMs || 0));
        setEvents(rows);
      });
      return () => unsubEvents();
    });
    return () => unsub();
  }, [router]);

  // Assina vendas por evento (tickets) e agrega por evento
  useEffect(() => {
    if (!auth.currentUser || !userDoc) return;
    const q = query(collection(db, "tickets"), where("organizerUid", "==", auth.currentUser.uid));
    const unsub = onSnapshot(q, (snap) => {
      const agg: Record<string, { sold: number; revenue: number }> = {};
      const rawData: Array<{ date: Date; value: number; eventId: string }> = [];
      interface TicketSnapshot {
        eventId: string;
        quantity: number;
        createdAt?: { toDate?: () => Date; seconds?: number };
        status?: string;
        code?: string;
        userUid?: string;
        organizerUid?: string;
        paymentIntentId?: string;
        buyerName?: string | null;
        buyerEmail?: string | null;
        checkedIn?: boolean;
        checkedInAt?: unknown;
        checkedInBy?: string;
        promoterLinkCode?: string | null;
        ticketTypeId?: string | null;
        price?: number;
      }

      const ticketsList: Array<{
        id: string;
        eventId: string;
        userUid: string;
        organizerUid: string;
        quantity: number;
        code: string;
        paymentIntentId: string;
        status: string;
        createdAt?: unknown;
        buyerName?: string | null;
        buyerEmail?: string | null;
        checkedIn?: boolean;
        checkedInAt?: unknown;
        checkedInBy?: string;
        promoterLinkCode?: string | null;
        ticketTypeId?: string | null;
        price?: number;
      }> = [];
      
      snap.forEach((d) => {
        const t = d.data() as TicketSnapshot;
        ticketsList.push({ 
          id: d.id,
          eventId: t.eventId || '',
          userUid: t.userUid || '',
          organizerUid: t.organizerUid || '',
          quantity: Number(t.quantity || 0),
          code: t.code || '',
          paymentIntentId: t.paymentIntentId || '',
          status: t.status || 'pending',
          createdAt: t.createdAt,
          buyerName: t.buyerName || null,
          buyerEmail: t.buyerEmail || null,
          checkedIn: t.checkedIn,
          checkedInAt: t.checkedInAt,
          checkedInBy: t.checkedInBy,
          promoterLinkCode: t.promoterLinkCode || null,
          ticketTypeId: t.ticketTypeId || null,
          price: t.price,
        });
        const eventId = t.eventId as string;
        const quantity = Number(t.quantity || 0);
        if (!agg[eventId]) agg[eventId] = { sold: 0, revenue: 0 };
        agg[eventId].sold += quantity;
        const listPrice = events.find((e) => e.id === eventId)?.price || 0;
        agg[eventId].revenue += Number(t.price ?? quantity * listPrice);
        
        const ts = t.createdAt?.toDate ? t.createdAt.toDate() : (t.createdAt?.seconds ? new Date(t.createdAt.seconds * 1000) : null);
        if (ts) {
          rawData.push({ date: ts, value: quantity, eventId });
        }
      });
      
      setSales(agg);
      setRawSalesData(rawData);
      setTickets(ticketsList);
    });
    return () => unsub();
  }, [userDoc, events]);

  // Calcular ranking de promoters separadamente
  useEffect(() => {
    if (!auth.currentUser || !userDoc || tickets.length === 0 || events.length === 0) {
      setPromotersData([]);
      return;
    }
    
    const calculatePromotersRanking = async () => {
      const promotersQuery = query(
        collection(db, "promoters"),
        where("organizerUid", "==", auth.currentUser!.uid)
      );
      
      try {
        const promotersSnap = await getDocs(promotersQuery);
        const promotersRanking = await Promise.all(
          promotersSnap.docs.map(async (promoterDoc) => {
            const promoterData = promoterDoc.data();
            const linkCode = promoterData.linkCode || promoterDoc.id;
            
            // Buscar vendas deste promoter
            const promoterTickets = tickets.filter(t => t.promoterLinkCode === linkCode);
            let totalSales = 0;
            let ticketCount = 0;
            
            for (const ticket of promoterTickets) {
              const event = events.find(e => e.id === ticket.eventId);
              if (event) {
                const revenue = ticket.price ?? ticket.quantity * (event.price || 0);
                totalSales += revenue;
                ticketCount += ticket.quantity;
              }
            }
            
            // Calcular comissão
            let totalCommission = 0;
            if (promoterData.commissionType === "percent") {
              totalCommission = totalSales * (promoterData.commissionValue / 100);
            } else if (promoterData.commissionType === "fixed") {
              totalCommission = promoterData.commissionValue * ticketCount;
            } else if (promoterData.commissionType === "tickets") {
              totalCommission = promoterData.commissionValue * ticketCount;
            }
            
            return {
              id: promoterDoc.id,
              name: promoterData.name || "",
              totalSales,
              totalCommission,
              ticketCount,
            };
          })
        );
        
        // Ordenar por vendas (maior primeiro)
        promotersRanking.sort((a, b) => b.totalSales - a.totalSales);
        setPromotersData(promotersRanking);
      } catch (err) {
        console.error('Erro ao calcular ranking de promoters:', err);
      }
    };
    
    calculatePromotersRanking();
  }, [tickets, events, userDoc]);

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
    
    events.forEach((event: any) => {
      if (event.ticketTypes && event.ticketTypes.length > 0) {
        // Se tem tipos de ingresso, calcular por tipo
        event.ticketTypes.forEach((ticketType: any) => {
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
    if (rawSalesData.length === 0) return;
    
    const calculateDates = (period: PeriodFilter, customStart?: string, customEnd?: string) => {
      const now = new Date();
      switch (period) {
        case "7days": {
          const start = new Date(now);
          start.setDate(start.getDate() - 7);
          return { start, end: now };
        }
        case "30days": {
          const start = new Date(now);
          start.setDate(start.getDate() - 30);
          return { start, end: now };
        }
        case "thismonth": {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          return { start, end: now };
        }
        case "lastmonth": {
          const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const end = new Date(now.getFullYear(), now.getMonth(), 0);
          return { start, end };
        }
        case "custom": {
          const start = customStart ? new Date(customStart) : new Date();
          const end = customEnd ? new Date(customEnd) : new Date();
          return { start, end };
        }
        default:
          return { start: new Date(), end: new Date() };
      }
    };
    
    const { start, end } = calculateDates(periodFilter, customStartDate, customEndDate);
    
    // Filtra dados pelo período
    const filteredData = rawSalesData.filter(({ date }) => date >= start && date <= end);
    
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
  }, [rawSalesData, periodFilter, groupingFilter, customStartDate, customEndDate, sales, events]);

  async function handleUpdateEvent(
    id: string,
    patch: Partial<{ eventName: string; location: string; date: string; price: number; tickets: number; category: string; description: string; capacity: number; imageUrl: string; active: boolean }>
  ) {
    if (!auth.currentUser || !userDoc) return;
    try {
      const before = events.find((event) => event.id === id);
      await updateDoc(doc(db, "events", id), patch);
      // Quem já comprou recebe um e-mail quando a data ou o local mudam
      if (before && ((patch.date && patch.date !== before.date) || (patch.location && patch.location !== before.location))) {
        await fetch(`/api/events/${id}/notify-change/`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await authHeader()) },
          body: JSON.stringify({ date: before.date, location: before.location }),
        });
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleDeleteEvent(id: string) {
    if (!auth.currentUser || !userDoc) return;
    const ok = window.confirm("Tem certeza que deseja excluir este evento? Esta ação não pode ser desfeita.");
    if (!ok) return;
    try {
      setDeletingIds(prev => ({ ...prev, [id]: true }));
      await deleteDoc(doc(db, "events", id));
    } catch (e) {
      console.error(e);
    } finally {
      setDeletingIds(prev => {
        const { [id]: _, ...rest } = prev;
        return rest;
      });
    }
  }

  async function handleToggleActive(id: string, current: boolean | undefined) {
    if (!auth.currentUser || !userDoc) return;
    try {
      await updateDoc(doc(db, "events", id), { active: !current });
    } catch (e) {
      console.error(e);
    }
  }

  // Duplicate feature removed per request

  async function handleBulkDelete() {
    if (!auth.currentUser || !userDoc) return;
    const ids = Object.entries(selectedIds).filter(([, v]) => !!v).map(([k]) => k);
    if (ids.length === 0) return;
    const ok = window.confirm(`Excluir ${ids.length} evento(s)? Esta ação não pode ser desfeita.`);
    if (!ok) return;
    try {
      const loadingState: Record<string, boolean> = {};
      ids.forEach(id => { loadingState[id] = true; });
      setDeletingIds(prev => ({ ...prev, ...loadingState }));
      await Promise.all(ids.map(id => deleteDoc(doc(db, "events", id))));
      setSelectedIds({});
    } catch (e) {
      console.error(e);
    } finally {
      setDeletingIds({});
    }
  }

  async function handleBulkToggle(active: boolean) {
    if (!auth.currentUser || !userDoc) return;
    const ids = Object.entries(selectedIds).filter(([, v]) => !!v).map(([k]) => k);
    if (ids.length === 0) return;
    try {
      await Promise.all(ids.map(id => updateDoc(doc(db, "events", id), { active })));
    } catch (e) {
      console.error(e);
    }
  }

  // Bulk duplicate removed per request

  // criação de evento foi movida para /dashboard/novo-evento

  // Componente de Gerenciamento de Cupons (inline)
  function CouponManagerSection() {
    const [coupons, setCoupons] = useState<Array<{
      id: string;
      codigo: string;
      tipo: "percent" | "fixed";
      valor: number;
      usos?: number;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      createdAt?: any;
    }>>([]);
    const [showForm, setShowForm] = useState(false);
    const [newCouponCode, setNewCouponCode] = useState("");
    const [newCouponType, setNewCouponType] = useState<"percent" | "fixed">("percent");
    const [newCouponValue, setNewCouponValue] = useState("");
    const [savingCoupon, setSavingCoupon] = useState(false);
    const [deletingCouponIds, setDeletingCouponIds] = useState<Record<string, boolean>>({});

    useEffect(() => {
      if (!auth.currentUser || !userDoc) return;
      const q = query(
        collection(db, "cupons"),
        where("organizerUid", "==", auth.currentUser.uid)
      );
      const unsub = onSnapshot(q, (snap) => {
        const rows = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            codigo: v.codigo ?? "",
            tipo: v.tipo ?? "percent",
            valor: typeof v.valor === "number" ? v.valor : Number(v.valor ?? 0),
            usos: typeof v.usos === "number" ? v.usos : 0,
            createdAt: v.createdAt,
          };
        });
        rows.sort((a, b) => {
          const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return bTime - aTime;
        });
        setCoupons(rows);
      });
      return () => unsub();
    }, [userDoc]);

    async function handleCreateCoupon(e: React.FormEvent) {
      e.preventDefault();
      if (!auth.currentUser || !userDoc) return;
      if (!newCouponCode.trim()) {
        try { warning("Código vazio", "Digite um código para o cupom."); } catch {}
        return;
      }
      const valor = parseFloat(newCouponValue);
      if (Number.isNaN(valor) || valor <= 0) {
        try { warning("Valor inválido", "Digite um valor válido maior que zero."); } catch {}
        return;
      }
      if (newCouponType === "percent" && valor > 100) {
        try { warning("Percentual inválido", "O desconto percentual não pode ser maior que 100%."); } catch {}
        return;
      }

      setSavingCoupon(true);
      try {
        await addDoc(collection(db, "cupons"), {
          organizerUid: auth.currentUser.uid,
          codigo: newCouponCode.trim().toUpperCase(),
          tipo: newCouponType,
          valor: valor,
          usos: 0,
          createdAt: serverTimestamp(),
        });
        setNewCouponCode("");
        setNewCouponValue("");
        setNewCouponType("percent");
        setShowForm(false);
        try { warning("Cupom criado", "Cupom de desconto criado com sucesso!"); } catch {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        console.error(err);
        try { warning("Erro", err?.message ?? "Falha ao criar cupom"); } catch {}
      } finally {
        setSavingCoupon(false);
      }
    }

    async function handleDeleteCoupon(couponId: string) {
      if (!auth.currentUser || !userDoc) return;
      const ok = window.confirm("Tem certeza que deseja excluir este cupom? Esta ação não pode ser desfeita.");
      if (!ok) return;
      try {
        setDeletingCouponIds(prev => ({ ...prev, [couponId]: true }));
        await deleteDoc(doc(db, "cupons", couponId));
        try { warning("Cupom removido", "O cupom foi excluído com sucesso."); } catch {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        console.error(err);
        try { warning("Erro", err?.message ?? "Falha ao remover cupom"); } catch {}
      } finally {
        setDeletingCouponIds(prev => {
          const { [couponId]: _, ...rest } = prev;
          return rest;
        });
      }
    }

    return (
      <div className="card shadow-sm border-0 mt-4" >
        <div className="card-body p-4">
          {/* Header - Hierarquia Visual + Rotulação Clara */}
          <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-4" style={{ 
            paddingBottom: "16px",
            borderBottom: "2px solid #f0f0f0"
          }}>
            <div>
              <h2 className="tx-section-title mb-1">
                <Icon name="ticket" size={20} />
                Cupons de desconto
              </h2>
              <small className="text-muted" style={{ fontSize: "0.875rem" }}>
                Códigos que dão desconto na compra
              </small>
            </div>
            <button 
              className="btn btn-brand text-nowrap" 
              onClick={() => setShowForm(!showForm)}>
              <Icon name={showForm ? "x" : "plus"} className="me-2" />
              {showForm ? "Cancelar" : "Criar cupom"}
            </button>
          </div>

          {showForm && (
            <div className="border rounded p-4 mb-4" style={{ 
              background: "var(--brand-soft)",
              borderColor: "rgba(255, 122, 0, 0.2)",
              borderWidth: "2px"
            }}>
              {/* Rotulação Clara - Sistema de Rotulação */}
              <div className="mb-3 pb-2" style={{ borderBottom: "1px solid rgba(255, 122, 0, 0.15)" }}>
                <h6 className="mb-0 fw-bold" style={{ color: "var(--text-primary)", fontSize: "1rem" }}>
                  <Icon name="ticket" size={20} />
                  Novo Cupom de Desconto
                </h6>
                <small className="text-muted" style={{ fontSize: "0.8rem" }}>
                  Crie códigos promocionais para atrair mais clientes
                </small>
              </div>
              <form onSubmit={handleCreateCoupon}>
                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="form-label">Código *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newCouponCode}
                      onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                      placeholder="Ex: INFLUENCER10"
                      required
                      maxLength={20}
                    />
                    <div className="form-text">Código que o cliente usará no checkout</div>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Tipo *</label>
                    <select
                      className="form-select"
                      value={newCouponType}
                      onChange={(e) => setNewCouponType(e.target.value as "percent" | "fixed")}
                      required
                    >
                      <option value="percent">Percentual (%)</option>
                      <option value="fixed">Valor Fixo (R$)</option>
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Valor *</label>
                    <div className="input-group">
                      {newCouponType === "percent" ? (
                        <input
                          type="number"
                          step="0.01"
                          className="form-control"
                          value={newCouponValue}
                          onChange={(e) => setNewCouponValue(e.target.value)}
                          placeholder="10"
                          min="0"
                          max="100"
                          required
                        />
                      ) : (
                        <>
                          <span className="input-group-text">R$</span>
                          <input
                            type="number"
                            step="0.01"
                            className="form-control"
                            value={newCouponValue}
                            onChange={(e) => setNewCouponValue(e.target.value)}
                            placeholder="20.00"
                            min="0"
                            required
                          />
                        </>
                      )}
                    </div>
                  </div>
                  <div className="col-md-2 d-flex align-items-end">
                    <button 
                      type="submit" 
                      className="btn btn-warning w-100"
                      disabled={savingCoupon}
                    >
                      {savingCoupon ? "Salvando..." : "Criar"}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {coupons.length === 0 ? (
            <div className="text-center py-5" style={{ 
              background: "#f8f9fa",
              borderRadius: "8px",
              border: "2px dashed #dee2e6"
            }}>
              <Icon name="ticket" size={48} className="mb-3" style={{ color: "#adb5bd", opacity: 0.5 }} />
              <p className="fw-semibold mb-2" style={{ color: "var(--text-secondary)" }}>Nenhum cupom criado ainda.</p>
              <p className="small text-muted mb-0">Crie seu primeiro cupom para começar!</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: "#f8f9fa" }}>
                  <tr>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Código
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Tipo
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Desconto
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "center" }}>Usos
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Criado em
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "center", width: 120 }}>
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((coupon, index) => (
                    <tr 
                      key={coupon.id}
                      style={{ 
                        transition: "background-color 0.2s ease",
                        borderBottom: index < coupons.length - 1 ? "1px solid #f0f0f0" : "none"
                      }}
                    >
                      <td style={{ padding: "14px 12px" }}>
                        <code className="fw-bold" style={{ color: "var(--brand-text)", fontSize: 15 }}>
                          {coupon.codigo}
                        </code>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <span className="badge bg-secondary">
                          {coupon.tipo === "percent" ? "Percentual" : "Valor fixo"}
                        </span>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <strong style={{ color: "var(--success)", fontSize: "0.9rem" }}>
                          {coupon.tipo === "percent" ? (
                            `${coupon.valor}% OFF`
                          ) : (
                            `${coupon.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} OFF`
                          )}
                        </strong>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "center" }}>
                        <span className="badge bg-secondary">
                          {coupon.usos || 0} uso{coupon.usos !== 1 ? "s" : ""}
                        </span>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <small className="text-muted" style={{ fontSize: "0.85rem" }}>
                          {coupon.createdAt?.toDate 
                            ? coupon.createdAt.toDate().toLocaleDateString("pt-BR")
                            : "—"}
                        </small>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "center" }}>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleDeleteCoupon(coupon.id)}
                          disabled={!!deletingCouponIds[coupon.id]}
                          title="Remover cupom">
                          {deletingCouponIds[coupon.id] ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                              Removendo...
                            </>
                          ) : (
                            <>
                              <Icon name="trash-2" className="me-1" />
                              Remover
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Componente de Gerenciamento de Promoters/Afiliados (inline)
  function PromoterManagerSection() {
    const [promoters, setPromoters] = useState<Array<{
      id: string;
      name: string;
      email: string;
      commissionType: "percent" | "fixed" | "tickets";
      commissionValue: number;
      linkCode: string;
      totalSales: number;
      totalCommission: number;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      createdAt?: any;
    }>>([]);
    const [showForm, setShowForm] = useState(false);
    const [newPromoterName, setNewPromoterName] = useState("");
    const [newPromoterEmail, setNewPromoterEmail] = useState("");
    const [newCommissionType, setNewCommissionType] = useState<"percent" | "fixed" | "tickets">("percent");
    const [newCommissionValue, setNewCommissionValue] = useState("");
    const [savingPromoter, setSavingPromoter] = useState(false);
    const [deletingPromoterIds, setDeletingPromoterIds] = useState<Record<string, boolean>>({});

    // Carregar promoters e calcular vendas/comissões
    useEffect(() => {
      if (!auth.currentUser || !userDoc) return;
      
      const q = query(
        collection(db, "promoters"),
        where("organizerUid", "==", auth.currentUser.uid)
      );
      
      const calculateSales = async (promotersList: Array<{
        id: string;
        name: string;
        email: string;
        commissionType: "percent" | "fixed" | "tickets";
        commissionValue: number;
        linkCode: string;
        totalSales: number;
        totalCommission: number;
        createdAt?: any;
      }>) => {
        const updatedPromoters = await Promise.all(
          promotersList.map(async (promoter) => {
            // Buscar vendas deste promoter
            if (!auth.currentUser) return { ...promoter, sales: 0, commission: 0 };
            const salesQuery = query(
              collection(db, "tickets"),
              where("organizerUid", "==", auth.currentUser.uid),
              where("promoterLinkCode", "==", promoter.linkCode)
            );
            const salesSnap = await getDocs(salesQuery);
            
            let totalSales = 0;
            let totalCommission = 0;
            
            for (const ticketDoc of salesSnap.docs) {
              const ticket = ticketDoc.data();
              const eventDoc = await getDoc(doc(db, "events", ticket.eventId));
              const eventData = eventDoc.data();
              
              if (eventData) {
                const revenue = ticket.price ?? ticket.quantity * (eventData.price || 0);
                totalSales += revenue;
                
                // Calcular comissão
                if (promoter.commissionType === "percent") {
                  totalCommission += revenue * (promoter.commissionValue / 100);
                } else if (promoter.commissionType === "fixed") {
                  totalCommission += promoter.commissionValue * ticket.quantity;
                } else if (promoter.commissionType === "tickets") {
                  totalCommission += promoter.commissionValue * ticket.quantity;
                }
              }
            }
            
            return { ...promoter, totalSales, totalCommission };
          })
        );
        
        setPromoters(updatedPromoters);
      };
      
      const unsub = onSnapshot(q, async (snap) => {
        const promotersList = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: d.id,
            name: v.name ?? "",
            email: v.email ?? "",
            commissionType: (v.commissionType ?? "percent") as "percent" | "fixed" | "tickets",
            commissionValue: typeof v.commissionValue === "number" ? v.commissionValue : Number(v.commissionValue ?? 0),
            linkCode: v.linkCode || d.id,
            totalSales: 0,
            totalCommission: 0,
            createdAt: v.createdAt,
          };
        });
        
        promotersList.sort((a, b) => {
          const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return bTime - aTime;
        });
        
        // Calcular vendas e comissões
        await calculateSales(promotersList);
      });
      
      return () => unsub();
    }, [userDoc]);

    async function handleCreatePromoter(e: React.FormEvent) {
      e.preventDefault();
      if (!auth.currentUser || !userDoc) return;
      
      if (!newPromoterName.trim()) {
        try { warning("Nome vazio", "Digite um nome para o promoter."); } catch {}
        return;
      }
      if (!newPromoterEmail.trim() || !newPromoterEmail.includes("@")) {
        try { warning("Email inválido", "Digite um email válido."); } catch {}
        return;
      }
      
      const commissionValue = parseFloat(newCommissionValue);
      if (Number.isNaN(commissionValue) || commissionValue <= 0) {
        try { warning("Valor inválido", "Digite um valor válido maior que zero."); } catch {}
        return;
      }
      if (newCommissionType === "percent" && commissionValue > 100) {
        try { warning("Percentual inválido", "O percentual não pode ser maior que 100%."); } catch {}
        return;
      }

      setSavingPromoter(true);
      try {
        // Gerar código único para o link
        const linkCode = `promo_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        
        await addDoc(collection(db, "promoters"), {
          organizerUid: auth.currentUser.uid,
          name: newPromoterName.trim(),
          email: newPromoterEmail.trim().toLowerCase(),
          commissionType: newCommissionType,
          commissionValue: commissionValue,
          linkCode,
          createdAt: serverTimestamp(),
        });
        
        setNewPromoterName("");
        setNewPromoterEmail("");
        setNewCommissionValue("");
        setNewCommissionType("percent");
        setShowForm(false);
        try { warning("Promoter criado", "Promoter criado com sucesso! Compartilhe o link único."); } catch {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        console.error(err);
        try { warning("Erro", err?.message ?? "Falha ao criar promoter"); } catch {}
      } finally {
        setSavingPromoter(false);
      }
    }

    async function handleDeletePromoter(promoterId: string) {
      if (!auth.currentUser || !userDoc) return;
      const ok = window.confirm("Tem certeza que deseja excluir este promoter? Esta ação não pode ser desfeita.");
      if (!ok) return;
      try {
        setDeletingPromoterIds(prev => ({ ...prev, [promoterId]: true }));
        await deleteDoc(doc(db, "promoters", promoterId));
        try { warning("Promoter removido", "O promoter foi excluído com sucesso."); } catch {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        console.error(err);
        try { warning("Erro", err?.message ?? "Falha ao remover promoter"); } catch {}
      } finally {
        setDeletingPromoterIds(prev => {
          const { [promoterId]: _, ...rest } = prev;
          return rest;
        });
      }
    }

    function copyLinkToClipboard(linkCode: string) {
      const baseUrl = window.location.origin;
      const link = `${baseUrl}/evento?ref=${linkCode}`;
      navigator.clipboard.writeText(link).then(() => {
        try { warning("Link copiado", "Link único copiado para a área de transferência!"); } catch {}
      }).catch(() => {
        try { warning("Erro", "Não foi possível copiar o link."); } catch {}
      });
    }

    return (
      <div className="card shadow-sm border-0 mt-4" >
        <div className="card-body p-4">
          {/* Header - Hierarquia Visual + Rotulação Clara */}
          <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-4" style={{ 
            paddingBottom: "16px",
            borderBottom: "2px solid #f0f0f0"
          }}>
            <div>
              <h2 className="tx-section-title mb-1">
                <Icon name="users" size={20} />
                Promoters
              </h2>
              <small className="text-muted" style={{ fontSize: "0.875rem" }}>
                Cada pessoa tem um link próprio, e a comissão é calculada por ele
              </small>
            </div>
            <button 
              className="btn btn-brand text-nowrap" 
              onClick={() => setShowForm(!showForm)}>
              <Icon name={showForm ? "x" : "plus"} className="me-2" />
              {showForm ? "Cancelar" : "Adicionar promoter"}
            </button>
          </div>

          {showForm && (
            <div className="border rounded p-4 mb-4" style={{ 
              background: "var(--brand-soft)",
              borderColor: "rgba(255, 122, 0, 0.2)",
              borderWidth: "2px"
            }}>
              {/* Rotulação Clara - Sistema de Rotulação */}
              <div className="mb-3 pb-2" style={{ borderBottom: "1px solid rgba(255, 122, 0, 0.15)" }}>
                <h6 className="mb-0 fw-bold" style={{ color: "var(--text-primary)", fontSize: "1rem" }}>
                  <Icon name="user-plus" className="me-2" />
                  Novo Promoter/Afiliado
                </h6>
                <small className="text-muted" style={{ fontSize: "0.8rem" }}>
                  Preencha os dados para criar um novo promoter e gerar seu link único
                </small>
              </div>
              <form onSubmit={handleCreatePromoter}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Nome do Promoter *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={newPromoterName}
                      onChange={(e) => setNewPromoterName(e.target.value)}
                      placeholder="Ex: João Silva"
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Email *</label>
                    <input
                      type="email"
                      className="form-control"
                      value={newPromoterEmail}
                      onChange={(e) => setNewPromoterEmail(e.target.value)}
                      placeholder="promoter@email.com"
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Tipo de Comissão *</label>
                    <select
                      className="form-select"
                      value={newCommissionType}
                      onChange={(e) => setNewCommissionType(e.target.value as "percent" | "fixed" | "tickets")}
                      required
                    >
                      <option value="percent">Percentual (%)</option>
                      <option value="fixed">Valor Fixo (R$)</option>
                      <option value="tickets">Por Ingresso (R$)</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">
                      Valor da Comissão * 
                      {newCommissionType === "percent" && " (%)"}
                      {(newCommissionType === "fixed" || newCommissionType === "tickets") && " (R$)"}
                    </label>
                    <input
                      type="number"
                      className="form-control"
                      value={newCommissionValue}
                      onChange={(e) => setNewCommissionValue(e.target.value)}
                      placeholder={newCommissionType === "percent" ? "Ex: 10" : "Ex: 5.00"}
                      step={newCommissionType === "percent" ? "1" : "0.01"}
                      min="0"
                      required
                    />
                  </div>
                  <div className="col-md-4 d-flex align-items-end">
                    <button
                      type="submit"
                      className="btn btn-warning w-100"
                      disabled={savingPromoter}
                    >
                      {savingPromoter ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                          Criando...
                        </>
                      ) : (
                        <>
                          <Icon name="save" className="me-2" />
                          Criar Promoter
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="form-text mt-2">
                  <Icon name="info" className="me-1" />
                  Um link único será gerado automaticamente para este promoter rastrear suas vendas.
                </div>
              </form>
            </div>
          )}

          {promoters.length === 0 ? (
            <div className="text-center py-5" style={{ 
              background: "#f8f9fa",
              borderRadius: "8px",
              border: "2px dashed #dee2e6"
            }}>
              <Icon name="users" size={48} className="mb-3" style={{ color: "#adb5bd", opacity: 0.5 }} />
              <p className="fw-semibold mb-2" style={{ color: "var(--text-secondary)" }}>Nenhum promoter cadastrado ainda.</p>
              <p className="small text-muted mb-0">Adicione promoters para transformar o &quot;boca a boca&quot; em vendas rastreáveis!</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: "#f8f9fa" }}>
                  <tr>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Nome
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Email
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Comissão
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px" }}>Link Único
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Vendas
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Comissão Total
                    </th>
                    <th style={{ fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem", padding: "12px", textAlign: "center" }}>
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {promoters.map((promoter, index) => (
                    <tr 
                      key={promoter.id}
                      style={{ 
                        transition: "background-color 0.2s ease",
                        borderBottom: index < promoters.length - 1 ? "1px solid #f0f0f0" : "none"
                      }}
                    >
                      <td style={{ padding: "14px 12px" }}>
                        <strong style={{ color: "var(--text-primary)", fontSize: "0.9rem" }}>{promoter.name}</strong>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <small style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>{promoter.email}</small>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <span className="badge bg-secondary">
                          {promoter.commissionType === "percent" && `${promoter.commissionValue}%`}
                          {promoter.commissionType === "fixed" && `R$ ${promoter.commissionValue.toFixed(2).replace(".", ",")}`}
                          {promoter.commissionType === "tickets" && `R$ ${promoter.commissionValue.toFixed(2).replace(".", ",")}/ingresso`}
                        </span>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <div className="input-group input-group-sm" style={{ maxWidth: 320 }}>
                          <input
                            type="text"
                            className="form-control"
                            value={`${window.location.origin}/evento?ref=${promoter.linkCode}`}
                            readOnly
                            style={{ 
                              fontSize: "0.75rem",
                              background: "#fff",
                              borderColor: "#ced4da"
                            }}
                          />
                          <button
                            className="btn btn-outline-warning"
                            type="button"
                            onClick={() => copyLinkToClipboard(promoter.linkCode)}
                            title="Copiar link">
                            <Icon name="copy" />
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "right" }}>
                        <strong style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                          {promoter.totalSales.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </strong>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "right" }}>
                        <strong style={{ 
                          color: "var(--success)", 
                          fontSize: "0.95rem",
                          fontWeight: "700"
                        }}>
                          {promoter.totalCommission.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </strong>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "center" }}>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleDeletePromoter(promoter.id)}
                          disabled={!!deletingPromoterIds[promoter.id]}
                          title="Remover promoter">
                          {deletingPromoterIds[promoter.id] ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                              Removendo...
                            </>
                          ) : (
                            <>
                              <Icon name="trash-2" className="me-1" />
                              Remover
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  const companyName = userDoc?.name || "Sua empresa";
  const hasSelection = Object.values(selectedIds).some(Boolean);
  const hasSales = tickets.length > 0;
  const brl = (value: number) =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  const metrics: Metric[] = [
    { icon: "banknote", label: "Vendas líquidas", value: brl(netRevenue), hint: "Após taxas da plataforma" },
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
    const headers = ["Evento", "Vendidos", "Receita (BRL)"];
    const lines = [headers.join(",")];
    for (const e of events) {
      const s = sales[e.id] || { sold: 0, revenue: 0 };
      const eventName = (e.eventName || e.description || e.location || "").replace(/"/g, '""');
      const sold = String(s.sold);
      const revenue = String(s.revenue);
      const eventNameEscaped = eventName.includes(",") || eventName.includes('"') || eventName.includes("\n") 
        ? `"${eventName}"` : eventName;
      lines.push([eventNameEscaped, sold, revenue].join(","));
    }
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
                    onChange={(e) => setSelectedIds(e.target.checked ? Object.fromEntries(events.map((ev) => [ev.id, true])) : {})}
                  />
                  Selecionar todos
                </label>
              </div>
              {hasSelection && (
                <div className={styles.bulk} role="group" aria-label="Ações para os eventos selecionados">
                  <strong>{Object.values(selectedIds).filter(Boolean).length} selecionado(s)</strong>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleBulkToggle(true)}>Ativar</button>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleBulkToggle(false)}>Desativar</button>
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={handleBulkDelete}>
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
                onToggleActive={handleToggleActive}
                onDelete={handleDeleteEvent}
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
      <CouponManagerSection />
      <PromoterManagerSection />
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
