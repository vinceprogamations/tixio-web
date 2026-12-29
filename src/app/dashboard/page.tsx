"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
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
const GenderChart = dynamic(() => import("@/components/DemographicsCharts").then(m => m.GenderChart), { ssr: false });
const AgeRangeChart = dynamic(() => import("@/components/DemographicsCharts").then(m => m.AgeRangeChart), { ssr: false });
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
  }>>([]);
  const [promotersData, setPromotersData] = useState<Array<{
    id: string;
    name: string;
    totalSales: number;
    totalCommission: number;
    ticketCount: number;
  }>>([]);
  
  // Dados de demografia
  const [demographics, setDemographics] = useState<{
    gender: { labels: string[]; values: number[] };
    ageRange: { labels: string[]; values: number[] };
    location: { labels: string[]; values: number[] };
  }>({
    gender: { labels: [], values: [] },
    ageRange: { labels: [], values: [] },
    location: { labels: [], values: [] },
  });
  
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
  
  // Taxa de Conversão (mockado por enquanto - precisa de dados de visitantes)
  const estimatedVisitors = totalSold * 10; // Estimativa: 10 visitantes por venda
  const conversionRate = estimatedVisitors > 0 ? (totalTransactions / estimatedVisitors) * 100 : 0;
  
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
        });
        const eventId = t.eventId as string;
        const quantity = Number(t.quantity || 0);
        if (!agg[eventId]) agg[eventId] = { sold: 0, revenue: 0 };
        agg[eventId].sold += quantity;
        
        const ts = t.createdAt?.toDate ? t.createdAt.toDate() : (t.createdAt?.seconds ? new Date(t.createdAt.seconds * 1000) : null);
        if (ts) {
          rawData.push({ date: ts, value: quantity, eventId });
        }
      });
      
      // compute revenue from events list price
      for (const e of events) {
        if (agg[e.id]) {
          agg[e.id].revenue = (agg[e.id].sold || 0) * (e.price || 0);
        }
      }
      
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
                const revenue = ticket.quantity * (event.price || 0);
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

  // Calcular dados demográficos com dados reais dos usuários
  useEffect(() => {
    if (tickets.length === 0) {
      setDemographics({
        gender: { labels: [], values: [] },
        ageRange: { labels: [], values: [] },
        location: { labels: [], values: [] },
      });
      return;
    }

    // Buscar dados reais dos usuários
    const calculateDemographics = async () => {
      // Coletar UIDs únicos dos tickets
      const userIds = [...new Set(tickets.map(t => t.userUid).filter(Boolean))];
      
      // Buscar documentos de usuários
      const userDocs = await Promise.all(
        userIds.map(async (uid) => {
          try {
            const userRef = doc(db, "users", uid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
              return { uid, ...userSnap.data() };
            }
            return null;
          } catch (error) {
            console.error(`Erro ao buscar usuário ${uid}:`, error);
            return null;
          }
        })
      );

      const validUsers = userDocs.filter(Boolean) as Array<{ uid: string; gender?: string; birthdate?: string; city?: string }>;

      // Criar mapa de userUid -> dados do usuário
      const userMap = new Map(validUsers.map(u => [u.uid, u]));

      // Gênero (dados reais)
      const genderCount: Record<string, number> = {};
      tickets.forEach(ticket => {
        const user = userMap.get(ticket.userUid);
        const gender = user?.gender || "Prefiro não dizer";
        const quantity = ticket.quantity || 1;
        genderCount[gender] = (genderCount[gender] || 0) + quantity;
      });

      // Faixa etária (calculada a partir de birthdate)
      const ageRanges: Record<string, number> = {
        "18-25": 0,
        "26-35": 0,
        "36-45": 0,
        "46-55": 0,
        "56+": 0,
      };
      
      const now = new Date();
      tickets.forEach(ticket => {
        const user = userMap.get(ticket.userUid);
        if (user?.birthdate) {
          const birthDate = new Date(user.birthdate);
          const age = now.getFullYear() - birthDate.getFullYear();
          const monthDiff = now.getMonth() - birthDate.getMonth();
          const actualAge = monthDiff < 0 || (monthDiff === 0 && now.getDate() < birthDate.getDate()) ? age - 1 : age;
          
          const quantity = ticket.quantity || 1;
          if (actualAge >= 18 && actualAge <= 25) ageRanges["18-25"] += quantity;
          else if (actualAge >= 26 && actualAge <= 35) ageRanges["26-35"] += quantity;
          else if (actualAge >= 36 && actualAge <= 45) ageRanges["36-45"] += quantity;
          else if (actualAge >= 46 && actualAge <= 55) ageRanges["46-55"] += quantity;
          else if (actualAge >= 56) ageRanges["56+"] += quantity;
        }
      });

      // Localização (dados reais da cidade do usuário)
      const locationCount: Record<string, number> = {};
      tickets.forEach(ticket => {
        const user = userMap.get(ticket.userUid);
        if (user?.city) {
          const city = user.city.trim();
          const quantity = ticket.quantity || 1;
          locationCount[city] = (locationCount[city] || 0) + quantity;
        } else {
          // Fallback: usar localização do evento se usuário não tiver cidade
          const event = events.find(e => e.id === ticket.eventId);
          if (event && event.location) {
            const city = event.location.split(",")[0].trim();
            const quantity = ticket.quantity || 1;
            locationCount[city] = (locationCount[city] || 0) + quantity;
          }
        }
      });

      // Top 5 cidades
      const topLocations = Object.entries(locationCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      setDemographics({
        gender: {
          labels: Object.keys(genderCount).filter(k => genderCount[k] > 0),
          values: Object.keys(genderCount).filter(k => genderCount[k] > 0).map(k => genderCount[k]),
        },
        ageRange: {
          labels: Object.keys(ageRanges).filter(k => ageRanges[k] > 0),
          values: Object.keys(ageRanges).filter(k => ageRanges[k] > 0).map(k => ageRanges[k]),
        },
        location: {
          labels: topLocations.map(([city]) => city),
          values: topLocations.map(([, count]) => count),
        },
      });
    };

    calculateDemographics();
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
          const eventTickets = tickets.filter(t => t.eventId === event.id);
          // Simplificado: distribuir vendas igualmente entre tipos
          const salesForType = Math.floor((sales[event.id]?.sold || 0) / event.ticketTypes.length);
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
      await updateDoc(doc(db, "events", id), patch);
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
      <div className="card shadow-sm border-0 mt-4" style={{ borderTop: "4px solid #ff7a00" }}>
        <div className="card-body p-4">
          {/* Header - Hierarquia Visual + Rotulação Clara */}
          <div className="d-flex justify-content-between align-items-center mb-4" style={{ 
            paddingBottom: "16px",
            borderBottom: "2px solid #f0f0f0"
          }}>
            <div>
              <h5 className="card-title m-0 mb-1" style={{ color: "#212529", fontSize: "1.25rem" }}>
                <i className="fas fa-ticket-alt me-2" style={{ color: "#ff7a00" }}></i>
                Cupons de Desconto
              </h5>
              <small className="text-muted" style={{ fontSize: "0.875rem" }}>
                Gerencie códigos de desconto para impulsionar as vendas
              </small>
            </div>
            <button 
              className="btn btn-warning fw-semibold" 
              onClick={() => setShowForm(!showForm)}
              style={{
                transition: "all 0.2s ease",
                boxShadow: showForm ? "none" : "0 2px 4px rgba(255, 122, 0, 0.2)"
              }}
              onMouseEnter={(e) => {
                if (!showForm) {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow = "0 4px 8px rgba(255, 122, 0, 0.3)";
                }
              }}
              onMouseLeave={(e) => {
                if (!showForm) {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 4px rgba(255, 122, 0, 0.2)";
                }
              }}
            >
              <i className={`fas ${showForm ? "fa-times" : "fa-plus"} me-2`}></i>
              {showForm ? "Cancelar" : "Criar Cupom"}
            </button>
          </div>

          {showForm && (
            <div className="border rounded p-4 mb-4" style={{ 
              background: "linear-gradient(135deg, rgba(255, 122, 0, 0.05) 0%, rgba(255, 193, 7, 0.03) 100%)",
              borderColor: "rgba(255, 122, 0, 0.2)",
              borderWidth: "2px"
            }}>
              {/* Rotulação Clara - Sistema de Rotulação */}
              <div className="mb-3 pb-2" style={{ borderBottom: "1px solid rgba(255, 122, 0, 0.15)" }}>
                <h6 className="mb-0 fw-bold" style={{ color: "#343a40", fontSize: "1rem" }}>
                  <i className="fas fa-ticket-alt me-2" style={{ color: "#ff7a00" }}></i>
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
              <i className="fas fa-ticket-alt fa-4x mb-3" style={{ color: "#adb5bd", opacity: 0.5 }}></i>
              <p className="fw-semibold mb-2" style={{ color: "#6c757d" }}>Nenhum cupom criado ainda.</p>
              <p className="small text-muted mb-0">Crie seu primeiro cupom para começar!</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: "#f8f9fa" }}>
                  <tr>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-barcode me-2" style={{ color: "#ff7a00" }}></i>
                      Código
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-tag me-2" style={{ color: "#ff7a00" }}></i>
                      Tipo
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-percent me-2" style={{ color: "#ff7a00" }}></i>
                      Desconto
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "center" }}>
                      <i className="fas fa-chart-bar me-2" style={{ color: "#ff7a00" }}></i>
                      Usos
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-calendar me-2" style={{ color: "#ff7a00" }}></i>
                      Criado em
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "center", width: 120 }}>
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
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8f9fa";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <td style={{ padding: "14px 12px" }}>
                        <code className="px-2 py-1 rounded fw-bold" style={{ 
                          background: "linear-gradient(135deg, #ffc107 0%, #ff9800 100%)",
                          color: "#fff",
                          fontSize: "0.85rem",
                          boxShadow: "0 1px 3px rgba(255, 193, 7, 0.3)"
                        }}>
                          {coupon.codigo}
                        </code>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <span className="badge" style={{ 
                          background: "linear-gradient(135deg, #17a2b8 0%, #138496 100%)",
                          color: "#fff",
                          fontSize: "0.8rem",
                          padding: "6px 10px",
                          fontWeight: "600",
                          boxShadow: "0 1px 3px rgba(23, 162, 184, 0.3)"
                        }}>
                          {coupon.tipo === "percent" ? "Percentual" : "Valor Fixo"}
                        </span>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <strong style={{ color: "#28a745", fontSize: "0.9rem" }}>
                          {coupon.tipo === "percent" ? (
                            `${coupon.valor}% OFF`
                          ) : (
                            `${coupon.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} OFF`
                          )}
                        </strong>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "center" }}>
                        <span className="badge" style={{ 
                          background: "#6c757d",
                          color: "#fff",
                          fontSize: "0.8rem",
                          padding: "6px 10px",
                          fontWeight: "600"
                        }}>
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
                          title="Remover cupom"
                          style={{
                            transition: "all 0.2s ease",
                            fontSize: "0.8rem"
                          }}
                          onMouseEnter={(e) => {
                            if (!deletingCouponIds[coupon.id]) {
                              e.currentTarget.style.background = "#dc3545";
                              e.currentTarget.style.color = "#fff";
                              e.currentTarget.style.transform = "scale(1.05)";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!deletingCouponIds[coupon.id]) {
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.color = "#dc3545";
                              e.currentTarget.style.transform = "scale(1)";
                            }
                          }}
                        >
                          {deletingCouponIds[coupon.id] ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                              Removendo...
                            </>
                          ) : (
                            <>
                              <i className="fas fa-trash me-1"></i>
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
                const revenue = ticket.quantity * (eventData.price || 0);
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
      <div className="card shadow-sm border-0 mt-4" style={{ borderTop: "4px solid #ff7a00" }}>
        <div className="card-body p-4">
          {/* Header - Hierarquia Visual + Rotulação Clara */}
          <div className="d-flex justify-content-between align-items-center mb-4" style={{ 
            paddingBottom: "16px",
            borderBottom: "2px solid #f0f0f0"
          }}>
            <div>
              <h5 className="card-title m-0 mb-1" style={{ color: "#212529", fontSize: "1.25rem" }}>
                <i className="fas fa-users me-2" style={{ color: "#ff7a00" }}></i>
                Promoters e Afiliados
              </h5>
              <small className="text-muted" style={{ fontSize: "0.875rem" }}>
                Gerencie sua equipe de divulgação e comissões automaticamente
              </small>
            </div>
            <button 
              className="btn btn-warning fw-semibold" 
              onClick={() => setShowForm(!showForm)}
              style={{
                transition: "all 0.2s ease",
                boxShadow: showForm ? "none" : "0 2px 4px rgba(255, 122, 0, 0.2)"
              }}
              onMouseEnter={(e) => {
                if (!showForm) {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow = "0 4px 8px rgba(255, 122, 0, 0.3)";
                }
              }}
              onMouseLeave={(e) => {
                if (!showForm) {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 2px 4px rgba(255, 122, 0, 0.2)";
                }
              }}
            >
              <i className={`fas ${showForm ? "fa-times" : "fa-plus"} me-2`}></i>
              {showForm ? "Cancelar" : "Adicionar Promoter"}
            </button>
          </div>

          {showForm && (
            <div className="border rounded p-4 mb-4" style={{ 
              background: "linear-gradient(135deg, rgba(255, 122, 0, 0.05) 0%, rgba(255, 193, 7, 0.03) 100%)",
              borderColor: "rgba(255, 122, 0, 0.2)",
              borderWidth: "2px"
            }}>
              {/* Rotulação Clara - Sistema de Rotulação */}
              <div className="mb-3 pb-2" style={{ borderBottom: "1px solid rgba(255, 122, 0, 0.15)" }}>
                <h6 className="mb-0 fw-bold" style={{ color: "#343a40", fontSize: "1rem" }}>
                  <i className="fas fa-user-plus me-2" style={{ color: "#ff7a00" }}></i>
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
                          <i className="fas fa-save me-2"></i>
                          Criar Promoter
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="form-text mt-2">
                  <i className="fas fa-info-circle me-1"></i>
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
              <i className="fas fa-users fa-4x mb-3" style={{ color: "#adb5bd", opacity: 0.5 }}></i>
              <p className="fw-semibold mb-2" style={{ color: "#6c757d" }}>Nenhum promoter cadastrado ainda.</p>
              <p className="small text-muted mb-0">Adicione promoters para transformar o &quot;boca a boca&quot; em vendas rastreáveis!</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: "#f8f9fa" }}>
                  <tr>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-user me-2" style={{ color: "#ff7a00" }}></i>
                      Nome
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-envelope me-2" style={{ color: "#ff7a00" }}></i>
                      Email
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-percent me-2" style={{ color: "#ff7a00" }}></i>
                      Comissão
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                      <i className="fas fa-link me-2" style={{ color: "#ff7a00" }}></i>
                      Link Único
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>
                      <i className="fas fa-chart-line me-2" style={{ color: "#ff7a00" }}></i>
                      Vendas
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>
                      <i className="fas fa-money-bill-wave me-2" style={{ color: "#28a745" }}></i>
                      Comissão Total
                    </th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "center" }}>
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
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f8f9fa";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <td style={{ padding: "14px 12px" }}>
                        <strong style={{ color: "#212529", fontSize: "0.9rem" }}>{promoter.name}</strong>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <small style={{ color: "#6c757d", fontSize: "0.85rem" }}>{promoter.email}</small>
                      </td>
                      <td style={{ padding: "14px 12px" }}>
                        <span className="badge" style={{ 
                          background: "linear-gradient(135deg, #17a2b8 0%, #138496 100%)",
                          color: "#fff",
                          fontSize: "0.8rem",
                          padding: "6px 10px",
                          fontWeight: "600",
                          boxShadow: "0 1px 3px rgba(23, 162, 184, 0.3)"
                        }}>
                          {promoter.commissionType === "percent" && `${promoter.commissionValue}%`}
                          {promoter.commissionType === "fixed" && `R$ ${promoter.commissionValue.toFixed(2)}`}
                          {promoter.commissionType === "tickets" && `R$ ${promoter.commissionValue.toFixed(2)}/ingresso`}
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
                            title="Copiar link"
                            style={{
                              transition: "all 0.2s ease"
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = "#ff7a00";
                              e.currentTarget.style.color = "#fff";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.color = "#ff7a00";
                            }}
                          >
                            <i className="fas fa-copy"></i>
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "right" }}>
                        <strong style={{ color: "#495057", fontSize: "0.9rem" }}>
                          {promoter.totalSales.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </strong>
                      </td>
                      <td style={{ padding: "14px 12px", textAlign: "right" }}>
                        <strong style={{ 
                          color: "#28a745", 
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
                          title="Remover promoter"
                          style={{
                            transition: "all 0.2s ease",
                            fontSize: "0.8rem"
                          }}
                          onMouseEnter={(e) => {
                            if (!deletingPromoterIds[promoter.id]) {
                              e.currentTarget.style.background = "#dc3545";
                              e.currentTarget.style.color = "#fff";
                              e.currentTarget.style.transform = "scale(1.05)";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!deletingPromoterIds[promoter.id]) {
                              e.currentTarget.style.background = "transparent";
                              e.currentTarget.style.color = "#dc3545";
                              e.currentTarget.style.transform = "scale(1)";
                            }
                          }}
                        >
                          {deletingPromoterIds[promoter.id] ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-1" role="status"></span>
                              Removendo...
                            </>
                          ) : (
                            <>
                              <i className="fas fa-trash me-1"></i>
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
    return (
      <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px" }}>
        <div className="container-fluid py-4 px-3" style={{ maxWidth: 1400 }}>
          <div className="d-flex align-items-center justify-content-center py-5">
            <div className="d-flex align-items-center gap-2 text-muted">
              <span className="me-2">Carregando</span>
              <span className="spinner-border" role="status" aria-label="Carregando"></span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px" }}>
      <div className="container-fluid py-4 px-3" style={{ maxWidth: 1400 }}>
        {/* Resumo da Empresa */}
        <div className="card shadow-sm border-0 mb-4" style={{ borderTop: "4px solid #ff7a00" }}>
          <div className="card-body p-4">
            <div className="d-flex justify-content-between align-items-center">
              <div className="d-flex align-items-center gap-3">
                <Image
                  src={userDoc?.photoURL || auth.currentUser?.photoURL || "https://via.placeholder.com/72x72.png?text=Logo"}
                  alt="Logo"
                  width={72}
                  height={72}
                  className="rounded"
                  style={{ objectFit: 'cover' }}
                  unoptimized
                />
                <div>
                  <h5 className="m-0">{userDoc?.name || "Sua Empresa"}</h5>
                  <small className="text-muted">Dashboard de Gestão</small>
                </div>
              </div>
              <div className="d-flex gap-2">
                <button
                  className="btn border-0"
                  onClick={() => router.push("/dashboard/checkin")}
                  style={{
                    borderRadius: "16px",
                    padding: "12px 24px",
                    fontWeight: "600",
                    background: "linear-gradient(135deg, #ff7a00 0%, #e96e00 100%)",
                    color: "#fff",
                    border: "none",
                    boxShadow: "0 4px 12px rgba(255, 122, 0, 0.3)",
                    transition: "all 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow = "0 6px 16px rgba(255, 122, 0, 0.4)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(255, 122, 0, 0.3)";
                  }}
                >
                  <i className="fas fa-qrcode me-2"></i>
                  Check-in de Eventos
                </button>
                <button
                  className="btn"
                  onClick={() => router.push("/dashboard/perfil")}
                  style={{
                    borderRadius: "16px",
                    padding: "12px 24px",
                    fontWeight: "600",
                    background: "#fff",
                    color: "#ff7a00",
                    border: "2px solid #ff7a00",
                    transition: "all 0.2s ease"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "#ff7a00";
                    e.currentTarget.style.color = "#fff";
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(255, 122, 0, 0.2)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "#fff";
                    e.currentTarget.style.color = "#ff7a00";
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <i className="fas fa-edit me-2"></i>
                  Editar Perfil
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* NÍVEL SUPERIOR: KPIs Críticos em Tempo Real (Cockpit) */}
        <div className="mb-4">
          <div className="row g-3">
            <div className="col-12 col-md-3">
              <div className="card border-0 shadow-sm" style={{ 
                borderRadius: "20px",
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                padding: "28px",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                e.currentTarget.style.borderColor = "#d1d5db";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                e.currentTarget.style.borderColor = "#e5e7eb";
              }}
              >
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <i className="fas fa-money-bill-wave" style={{ fontSize: "1.5rem", color: "#6b7280" }}></i>
                </div>
                <div className="h3 mb-1 fw-bold" style={{ color: "#1f2937" }}>{netRevenue.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}</div>
                <div className="small" style={{ color: "#6b7280", fontSize: "0.85rem" }}>Vendas Líquidas</div>
                <div className="mt-2 small" style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                  <i className="fas fa-info-circle me-1"></i>
                  Após taxas da plataforma
                </div>
              </div>
            </div>
            <div className="col-12 col-md-3">
              <div className="card border-0 shadow-sm" style={{ 
                borderRadius: "20px",
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                padding: "28px",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                e.currentTarget.style.borderColor = "#d1d5db";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                e.currentTarget.style.borderColor = "#e5e7eb";
              }}
              >
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <i className="fas fa-ticket-alt" style={{ fontSize: "1.5rem", color: "#6b7280" }}></i>
                </div>
                <div className="h3 mb-1 fw-bold" style={{ color: "#1f2937" }}>{totalSold}</div>
                <div className="small" style={{ color: "#6b7280", fontSize: "0.85rem" }}>Ingressos Aprovados</div>
                <div className="mt-2 small" style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                  <i className="fas fa-check-circle me-1"></i>
                  Pagos e confirmados
                </div>
              </div>
            </div>
            <div className="col-12 col-md-3">
              <div className="card border-0 shadow-sm" style={{ 
                borderRadius: "20px",
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                padding: "28px",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                e.currentTarget.style.borderColor = "#d1d5db";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                e.currentTarget.style.borderColor = "#e5e7eb";
              }}
              >
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <i className="fas fa-receipt" style={{ fontSize: "1.5rem", color: "#6b7280" }}></i>
                </div>
                <div className="h3 mb-1 fw-bold" style={{ color: "#1f2937" }}>{averageTicket.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })}</div>
                <div className="small" style={{ color: "#6b7280", fontSize: "0.85rem" }}>Ticket Médio</div>
                <div className="mt-2 small" style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                  <i className="fas fa-chart-line me-1"></i>
                  Por transação
                </div>
              </div>
            </div>
            <div className="col-12 col-md-3">
              <div className="card border-0 shadow-sm" style={{ 
                borderRadius: "20px",
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                padding: "28px",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(0, 0, 0, 0.08)";
                e.currentTarget.style.borderColor = "#d1d5db";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.05)";
                e.currentTarget.style.borderColor = "#e5e7eb";
              }}
              >
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <i className="fas fa-percentage" style={{ fontSize: "1.5rem", color: "#6b7280" }}></i>
                </div>
                <div className="h3 mb-1 fw-bold" style={{ color: "#1f2937" }}>{conversionRate.toFixed(1)}%</div>
                <div className="small" style={{ color: "#6b7280", fontSize: "0.85rem" }}>Taxa de Conversão</div>
                <div className="mt-2 small" style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                  <i className="fas fa-mouse-pointer me-1"></i>
                  Visitantes → Vendas
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Botão para criar evento movido para header; formulário está em /dashboard/novo-evento */}

        {/* Lista de eventos da empresa */}
        <div className="card shadow-sm border-0 mt-4" style={{ borderTop: "4px solid #ff7a00" }}>
          <div className="card-body p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="card-title m-0">Meus Eventos</h5>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-danger" onClick={handleBulkDelete} disabled={Object.values(selectedIds).every(v=>!v)}>
                  Excluir selecionados
                </button>
                <div className="btn-group" role="group" aria-label="Ações em lote">
                  <button type="button" className="btn btn-outline-warning" onClick={()=>handleBulkToggle(true)} disabled={Object.values(selectedIds).every(v=>!v)}>Ativar</button>
                  <button type="button" className="btn btn-outline-secondary" onClick={()=>handleBulkToggle(false)} disabled={Object.values(selectedIds).every(v=>!v)}>Desativar</button>
                </div>
                <div className="btn-group" role="group" aria-label="Filtro de status">
                  <button type="button" className={`btn btn-sm ${statusFilter==='all'?'btn-warning':'btn-outline-warning'}`} onClick={()=>setStatusFilter('all')}>Todos</button>
                  <button type="button" className={`btn btn-sm ${statusFilter==='active'?'btn-warning':'btn-outline-warning'}`} onClick={()=>setStatusFilter('active')}>Ativos</button>
                  <button type="button" className={`btn btn-sm ${statusFilter==='inactive'?'btn-warning':'btn-outline-warning'}`} onClick={()=>setStatusFilter('inactive')}>Inativos</button>
                  <button type="button" className={`btn btn-sm ${statusFilter==='draft'?'btn-warning':'btn-outline-warning'}`} onClick={()=>setStatusFilter('draft')}>
                    <i className="fas fa-file-alt me-1"></i>
                    Rascunhos
                  </button>
                </div>
                <button className="btn btn-warning" onClick={() => router.push("/dashboard/novo-evento")}>
                  Criar evento
                </button>
              </div>
            </div>

            {events.length === 0 ? (
              <div className="text-center py-4">
                <div className="text-muted">
                  <i className="fas fa-calendar-plus fa-3x mb-3"></i>
                  <h5>Nenhum evento ainda</h5>
                  <p>Que tal criar seu primeiro evento?</p>
                  <button className="btn btn-warning" onClick={() => router.push("/dashboard/novo-evento")}>
                    Criar Primeiro Evento
                  </button>
                </div>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: 40 }}>
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={allSelected}
                          onChange={(e) => {
                            const next: Record<string, boolean> = {};
                            if (e.target.checked) {
                              events.forEach(ev => { next[ev.id] = true; });
                            }
                            setSelectedIds(next);
                          }}
                        />
                      </th>
                      <th style={{ minWidth: 100 }}>Categoria</th>
                      <th style={{ minWidth: 200 }}>Nome do Evento</th>
                      <th style={{ minWidth: 150 }}>Local</th>
                      <th style={{ minWidth: 200 }}>Descrição</th>
                      <th style={{ minWidth: 120 }}>Data</th>
                      <th style={{ minWidth: 100 }}>Preço</th>
                      <th style={{ minWidth: 80 }}>Tickets</th>
                      <th style={{ minWidth: 100 }}>Capacidade</th>
                      <th style={{ minWidth: 80 }}>Ativo</th>
                      <th style={{ width: 280 }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td>
                          <input
                            className="form-check-input"
                            type="checkbox"
                            checked={!!selectedIds[ev.id]}
                            onChange={(e) => setSelectedIds(prev => ({ ...prev, [ev.id]: e.target.checked }))}
                          />
                        </td>
                        <td>
                          {editing === ev.id ? (
                            <input className="form-control" defaultValue={ev.category || ""} onBlur={(e) => handleUpdateEvent(ev.id, { category: e.target.value })} />
                          ) : (
                            <TruncatedTableCell text={ev.category || "—"} maxLength={15} />
                          )}
                        </td>
                        <td>
                          {editing === ev.id ? (
                            <input className="form-control" defaultValue={ev.eventName || ""} onBlur={(e) => handleUpdateEvent(ev.id, { eventName: e.target.value })} />
                          ) : (
                            <TruncatedTableCell text={ev.eventName || "—"} maxLength={30} />
                          )}
                        </td>
                        <td>
                          {editing === ev.id ? (
                            <input className="form-control" defaultValue={ev.location} onBlur={(e) => handleUpdateEvent(ev.id, { location: e.target.value })} />
                          ) : (
                            <TruncatedTableCell text={ev.location} maxLength={20} />
                          )}
                        </td>
                        <td style={{ minWidth: 200 }}>
                          {editing === ev.id ? (
                            <input className="form-control" defaultValue={ev.description || ""} onBlur={(e) => handleUpdateEvent(ev.id, { description: e.target.value })} />
                          ) : (
                            <TruncatedTableCell text={ev.description || "—"} maxLength={40} />
                          )}
                        </td>
                        <td>
                          {editing === ev.id ? (
                            <input type="date" className="form-control" defaultValue={ev.date} onBlur={(e) => handleUpdateEvent(ev.id, { date: e.target.value })} />
                          ) : (
                            ev.date
                          )}
                        </td>
                        <td style={{ minWidth: 120 }}>
                          {editing === ev.id ? (
                            <input type="number" step="0.01" className="form-control" defaultValue={String(ev.price)} onBlur={(e) => handleUpdateEvent(ev.id, { price: Number(e.target.value) })} />
                          ) : (
                            ev.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                          )}
                        </td>
                        <td style={{ minWidth: 100 }}>
                          {editing === ev.id ? (
                            <input type="number" className="form-control" defaultValue={String(ev.tickets)} onBlur={(e) => handleUpdateEvent(ev.id, { tickets: Number(e.target.value) })} />
                          ) : (
                            ev.tickets
                          )}
                        </td>
                        <td style={{ minWidth: 100 }}>
                          {editing === ev.id ? (
                            <input type="number" className="form-control" defaultValue={String(ev.capacity || 0)} onBlur={(e) => handleUpdateEvent(ev.id, { capacity: Number(e.target.value) })} />
                          ) : (
                            ev.capacity ?? "—"
                          )}
                        </td>
                        <td>
                          {editing === ev.id ? (
                            <div className="form-check">
                              <input className="form-check-input" type="checkbox" defaultChecked={!!ev.active} onChange={(e) => handleUpdateEvent(ev.id, { active: e.target.checked })} />
                            </div>
                          ) : (
                            ev.draft ? (
                              <span className="badge bg-warning text-dark">
                                <i className="fas fa-file-alt me-1"></i>
                                Rascunho
                              </span>
                            ) : ev.active ? (
                              <span className="badge bg-success">Ativo</span>
                            ) : (
                              <span className="badge bg-secondary">Inativo</span>
                            )
                          )}
                        </td>
                        <td className="d-flex flex-wrap gap-2">
                          {editing === ev.id ? (
                            <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(null)}>Concluir</button>
                          ) : (
                            <button className="btn btn-sm btn-outline-warning" onClick={() => setEditing(ev.id)}>Editar</button>
                          )}
                          <button
                            className="btn btn-sm btn-outline-warning"
                            onClick={() => handleToggleActive(ev.id, ev.active)}
                          >
                            {ev.active ? "Desativar" : "Ativar"}
                          </button>
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => handleDeleteEvent(ev.id)}
                            disabled={!!deletingIds[ev.id]}
                          >
                            {deletingIds[ev.id] ? "Excluindo..." : "Excluir"}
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

        {/* NÍVEL CENTRAL: Análise de Causalidade - Gráfico Principal de Vendas */}
        <div className="card shadow-sm border-0 mb-4" style={{ 
          borderTop: "4px solid #ff7a00",
          borderRadius: "24px",
          overflow: "hidden"
        }}>
          <div className="card-body p-4">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <div>
                <h5 className="card-title m-0 mb-1" style={{ fontSize: "1.5rem", fontWeight: "700", color: "#1d1d1f" }}>
                  <i className="fas fa-chart-line me-2" style={{ color: "#ff7a00" }}></i>
                  Performance de Vendas ao Longo do Tempo
                </h5>
                <p className="text-muted mb-0" style={{ fontSize: "0.9rem" }}>
                  Visualize quando e por que suas vendas aconteceram
                </p>
              </div>
              <button
                className="btn btn-sm"
                style={{
                  borderRadius: "12px",
                  background: "#fff",
                  color: "#ff7a00",
                  border: "2px solid #ff7a00",
                  fontWeight: "600",
                  padding: "8px 16px"
                }}
                onClick={() => {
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
                }}
              >
                <i className="fas fa-download me-2"></i>
                Exportar CSV
              </button>
            </div>
            
            {/* Filtro de Período Global */}
            <div className="mb-4">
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
            </div>
            
            {/* Gráfico Principal */}
            <div className="card border-0" style={{ 
              background: "#f8f9fa",
              borderRadius: "16px",
              padding: "24px"
            }}>
              <div className="mb-3">
                <h6 className="fw-semibold mb-2" style={{ color: "#495057" }}>
                  Vendas Acumuladas
                </h6>
                <small className="text-muted">
                  <i className="fas fa-info-circle me-1"></i>
                  Clique em &quot;Mostrar Ações de Marketing&quot; para ver correlações
                </small>
              </div>
              <SalesByDayChart labels={salesByDayLabels} values={salesByDayValues} />
            </div>
            
            {/* Botão para mostrar ações de marketing (futuro) */}
            <div className="mt-3 text-center">
              <button
                className="btn btn-sm"
                style={{
                  borderRadius: "12px",
                  background: "rgba(255, 122, 0, 0.1)",
                  color: "#ff7a00",
                  border: "1px solid rgba(255, 122, 0, 0.3)",
                  fontWeight: "600"
                }}
                disabled
                title="Em breve: Visualize correlações entre vendas e ações de marketing"
              >
                <i className="fas fa-map-pin me-2"></i>
                Mostrar Ações de Marketing (Em breve)
              </button>
            </div>
          </div>
        </div>
        
        {/* NÍVEL INFERIOR: Mergulho Tático - Demografia, Lotes e Canais */}
        <div className="row g-4 mb-4">
          {/* Demografia */}
          <div className="col-lg-6">
            <div className="card shadow-sm border-0" style={{ 
              borderTop: "4px solid #ff7a00",
              borderRadius: "24px",
              height: "100%"
            }}>
              <div className="card-body p-4">
                <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
                  <i className="fas fa-users me-2" style={{ color: "#ff7a00" }}></i>
                  Demografia do Público
                </h5>
                
                {demographics.gender.labels.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    <i className="fas fa-chart-pie fa-3x mb-3 opacity-25"></i>
                    <p className="small">Sem dados demográficos disponíveis</p>
                  </div>
                ) : (
                  <div className="row g-4">
                    {/* Gênero */}
                    <div className="col-12">
                      <h6 className="fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "#495057" }}>
                        Gênero
                      </h6>
                      <div style={{ height: "200px" }}>
                        <GenderChart 
                          labels={demographics.gender.labels} 
                          values={demographics.gender.values} 
                        />
                      </div>
                    </div>
                    
                    {/* Faixa Etária */}
                    <div className="col-12">
                      <h6 className="fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "#495057" }}>
                        Faixa Etária
                      </h6>
                      <div style={{ height: "200px" }}>
                        <AgeRangeChart 
                          labels={demographics.ageRange.labels} 
                          values={demographics.ageRange.values} 
                        />
                      </div>
                    </div>
                    
                    {/* Localização */}
                    {demographics.location.labels.length > 0 && (
                      <div className="col-12">
                        <h6 className="fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "#495057" }}>
                          Top 5 Cidades
                        </h6>
                        <div style={{ height: "200px" }}>
                          <LocationChart 
                            labels={demographics.location.labels} 
                            values={demographics.location.values} 
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Performance de Lotes */}
          <div className="col-lg-6">
            <div className="card shadow-sm border-0" style={{ 
              borderTop: "4px solid #ff7a00",
              borderRadius: "24px",
              height: "100%"
            }}>
              <div className="card-body p-4">
                <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
                  <i className="fas fa-layer-group me-2" style={{ color: "#ff7a00" }}></i>
                  Performance de Lotes
                </h5>
                
                {lotPerformance.labels.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    <i className="fas fa-chart-bar fa-3x mb-3 opacity-25"></i>
                    <p className="small">Sem dados de lotes disponíveis</p>
                    <p className="small text-muted">Vendas por tipo de ingresso</p>
                  </div>
                ) : (
                  <div style={{ 
                    background: "#f8f9fa",
                    borderRadius: "16px",
                    padding: "24px",
                    height: "500px"
                  }}>
                    <RevenueByEventChart 
                      labels={lotPerformance.labels} 
                      values={lotPerformance.values} 
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {/* NPS e Satisfação */}
        <div className="row g-4 mb-4">
          <div className="col-12">
            <NPSDashboard organizerUid={userDoc?.uid || ""} />
          </div>
        </div>
        
        {/* Canais de Aquisição */}
        <div className="card shadow-sm border-0 mb-4" style={{ 
          borderTop: "4px solid #ff7a00",
          borderRadius: "24px"
        }}>
          <div className="card-body p-4">
            <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
              <i className="fas fa-funnel-dollar me-2" style={{ color: "#ff7a00" }}></i>
              Canais de Aquisição
            </h5>
            
            {/* Ranking de Afiliados/Promoters */}
            <div className="mb-4">
              <h6 className="fw-semibold mb-3" style={{ color: "#495057" }}>
                <i className="fas fa-trophy me-2" style={{ color: "#ff7a00" }}></i>
                Ranking de Promoters/Afiliados
              </h6>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead style={{ background: "#f8f9fa" }}>
                    <tr>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>
                        <i className="fas fa-user me-2" style={{ color: "#ff7a00" }}></i>
                        Promoter
                      </th>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>
                        <i className="fas fa-ticket-alt me-2" style={{ color: "#ff7a00" }}></i>
                        Vendas
                      </th>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>
                        <i className="fas fa-money-bill-wave me-2" style={{ color: "#ff7a00" }}></i>
                        Receita
                      </th>
                      <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>
                        <i className="fas fa-percent me-2" style={{ color: "#ff7a00" }}></i>
                        Comissão
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {promotersData.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-center py-4 text-muted">
                          <i className="fas fa-info-circle me-2"></i>
                          Dados de promoters serão exibidos aqui quando houver vendas rastreadas
                        </td>
                      </tr>
                    ) : (
                      promotersData.map((promoter, index) => (
                        <tr 
                          key={promoter.id}
                          style={{ transition: "background-color 0.2s ease" }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = "#f8f9fa";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = "transparent";
                          }}
                        >
                          <td style={{ padding: "14px 12px" }}>
                            <div className="d-flex align-items-center gap-2">
                              {index === 0 && (
                                <i className="fas fa-trophy" style={{ color: "#ffc107", fontSize: "1.1rem" }} title="Top performer"></i>
                              )}
                              <strong style={{ color: "#212529" }}>{promoter.name}</strong>
                            </div>
                          </td>
                          <td style={{ padding: "14px 12px", textAlign: "right" }}>
                            <span className="badge" style={{
                              background: "linear-gradient(135deg, #28a745 0%, #20c997 100%)",
                              color: "#fff",
                              padding: "6px 10px",
                              borderRadius: "8px",
                              fontWeight: "600"
                            }}>
                              {promoter.ticketCount}
                            </span>
                          </td>
                          <td style={{ padding: "14px 12px", textAlign: "right" }}>
                            <strong style={{ color: "#ff7a00" }}>
                              {promoter.totalSales.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </strong>
                          </td>
                          <td style={{ padding: "14px 12px", textAlign: "right" }}>
                            <strong style={{ color: "#28a745" }}>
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
            
            {/* Receita por Evento */}
            <div>
              <h6 className="fw-semibold mb-3" style={{ color: "#495057" }}>
                <i className="fas fa-chart-bar me-2" style={{ color: "#ff7a00" }}></i>
                Receita por Evento
              </h6>
              <div style={{ 
                background: "#f8f9fa",
                borderRadius: "16px",
                padding: "24px"
              }}>
                <RevenueByEventChart labels={revenueByEventLabels} values={revenueByEventValues} />
              </div>
            </div>
          </div>
        </div>
        
        {/* Tabela Resumo de Eventos */}
        <div className="card shadow-sm border-0 mb-4" style={{ 
          borderTop: "4px solid #ff7a00",
          borderRadius: "24px"
        }}>
          <div className="card-body p-4">
            <h5 className="mb-3 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
              <i className="fas fa-table me-2" style={{ color: "#ff7a00" }}></i>
              Resumo por Evento
            </h5>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ background: "#f8f9fa" }}>
                  <tr>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px" }}>Evento</th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Vendidos</th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Receita</th>
                    <th style={{ fontWeight: "600", color: "#495057", fontSize: "0.875rem", padding: "12px", textAlign: "right" }}>Restantes</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => {
                    const s = sales[e.id] || { sold: 0, revenue: 0 };
                    const remaining = (e.tickets ?? 0);
                    return (
                      <tr key={e.id} style={{ transition: "background-color 0.2s ease" }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = "#f8f9fa";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }}
                      >
                        <td style={{ padding: "14px 12px" }}>
                          <strong style={{ color: "#212529" }}>
                            <TruncatedTableCell text={e.eventName || e.description || e.location || "Evento sem nome"} maxLength={30} />
                          </strong>
                        </td>
                        <td style={{ padding: "14px 12px", textAlign: "right" }}>
                          <span className="badge" style={{
                            background: "linear-gradient(135deg, #28a745 0%, #20c997 100%)",
                            color: "#fff",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            fontWeight: "600"
                          }}>
                            {s.sold}
                          </span>
                        </td>
                        <td style={{ padding: "14px 12px", textAlign: "right" }}>
                          <strong style={{ color: "#ff7a00" }}>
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

        {/* Sistema de Cupons de Desconto */}
        <CouponManagerSection />

        {/* Sistema de Promoters e Afiliados */}
        <PromoterManagerSection />

        {/* Dashboard de Relatórios Avançados - Escalável */}
        <ReportsDashboard
          events={events}
          organizerUid={auth.currentUser?.uid || ""}
        />
      </div>
    </div>
  );
}


