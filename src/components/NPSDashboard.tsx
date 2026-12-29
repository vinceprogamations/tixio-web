"use client";

import { authHeader } from "@/lib/auth-header";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const Bar = dynamic(() => import("react-chartjs-2").then(m => m.Bar), { ssr: false });

interface NPSStats {
  total: number;
  averageNPS: number;
  averageRating: number;
  promoters: number;
  detractors: number;
  passives: number;
  nps: number;
}

export function NPSDashboard({ organizerUid }: { organizerUid: string }) {
  const [stats, setStats] = useState<NPSStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!organizerUid) return;

    const fetchStats = async () => {
      try {
        const response = await fetch('/api/get-feedback', { headers: await authHeader() });
        const data = await response.json();

        if (data.success && data.stats) {
          setStats(data.stats);
        }
      } catch (err) {
        console.error('Erro ao buscar estatísticas NPS:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 60000); // Atualizar a cada minuto

    return () => clearInterval(interval);
  }, [organizerUid]);

  if (loading) {
    return (
      <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
        <div className="card-body p-4">
          <div className="text-center py-4">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Carregando...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!stats || stats.total === 0) {
    return (
      <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
        <div className="card-body p-4">
          <h5 className="mb-3 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
            <i className="fas fa-chart-line me-2" style={{ color: "#ff7a00" }}></i>
            NPS (Net Promoter Score)
          </h5>
          <div className="text-center py-5 text-muted">
            <i className="fas fa-star fa-3x mb-3 opacity-25"></i>
            <p className="small">Sem feedback disponível ainda</p>
          </div>
        </div>
      </div>
    );
  }

  // Determinar cor do NPS
  const npsColor = stats.nps >= 50 ? "#28a745" : stats.nps >= 0 ? "#ffc107" : "#dc3545";
  const npsLabel = stats.nps >= 50 ? "Excelente" : stats.nps >= 0 ? "Bom" : "Precisa Melhorar";

  // Gráfico de distribuição NPS
  const npsDistribution = {
    labels: ["Detratores (0-6)", "Passivos (7-8)", "Promotores (9-10)"],
    datasets: [
      {
        label: "Participantes",
        data: [stats.detractors, stats.passives, stats.promoters],
        backgroundColor: ["#dc3545", "#ffc107", "#28a745"],
        borderColor: ["#c82333", "#e0a800", "#218838"],
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const total = stats.total;
            const percentage = total > 0 ? ((context.parsed.y / total) * 100).toFixed(1) : 0;
            return `${context.parsed.y} participantes (${percentage}%)`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          stepSize: 1,
        },
      },
    },
  };

  return (
    <div className="card border-0 shadow-sm" style={{ borderRadius: "24px" }}>
      <div className="card-body p-4">
        <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
          <i className="fas fa-chart-line me-2" style={{ color: "#ff7a00" }}></i>
          NPS (Net Promoter Score)
        </h5>

        {/* Score Principal */}
        <div className="text-center mb-4 p-4 rounded" style={{
          background: `linear-gradient(135deg, ${npsColor}15 0%, ${npsColor}05 100%)`,
          border: `2px solid ${npsColor}40`,
        }}>
          <div className="h1 mb-2 fw-bold" style={{ color: npsColor, fontSize: "3.5rem" }}>
            {stats.nps}
          </div>
          <div className="fw-semibold mb-1" style={{ color: "#495057", fontSize: "1.1rem" }}>
            {npsLabel}
          </div>
          <div className="small text-muted">
            {stats.total} avaliação{stats.total !== 1 ? 'ões' : ''} recebida{stats.total !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Métricas */}
        <div className="row g-3 mb-4">
          <div className="col-4">
            <div className="text-center p-3 rounded" style={{ background: "#f8f9fa" }}>
              <div className="h4 mb-1 fw-bold" style={{ color: "#28a745" }}>
                {stats.promoters}
              </div>
              <div className="small text-muted">Promotores</div>
            </div>
          </div>
          <div className="col-4">
            <div className="text-center p-3 rounded" style={{ background: "#f8f9fa" }}>
              <div className="h4 mb-1 fw-bold" style={{ color: "#ffc107" }}>
                {stats.passives}
              </div>
              <div className="small text-muted">Passivos</div>
            </div>
          </div>
          <div className="col-4">
            <div className="text-center p-3 rounded" style={{ background: "#f8f9fa" }}>
              <div className="h4 mb-1 fw-bold" style={{ color: "#dc3545" }}>
                {stats.detractors}
              </div>
              <div className="small text-muted">Detratores</div>
            </div>
          </div>
        </div>

        {/* Gráfico de Distribuição */}
        <div className="mb-3">
          <h6 className="fw-semibold mb-3" style={{ fontSize: "0.95rem", color: "#495057" }}>
            Distribuição NPS
          </h6>
          <div style={{ height: "200px" }}>
            <Bar data={npsDistribution} options={chartOptions} />
          </div>
        </div>

        {/* Médias */}
        <div className="row g-3 mt-3">
          <div className="col-6">
            <div className="p-3 rounded" style={{ background: "#f8f9fa" }}>
              <div className="small text-muted mb-1">NPS Médio</div>
              <div className="h5 mb-0 fw-bold" style={{ color: "#495057" }}>
                {stats.averageNPS.toFixed(1)}/10
              </div>
            </div>
          </div>
          <div className="col-6">
            <div className="p-3 rounded" style={{ background: "#f8f9fa" }}>
              <div className="small text-muted mb-1">Avaliação Média</div>
              <div className="h5 mb-0 fw-bold" style={{ color: "#495057" }}>
                {stats.averageRating.toFixed(1)}/5
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

