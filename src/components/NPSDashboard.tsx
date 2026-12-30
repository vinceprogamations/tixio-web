"use client";

import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { Skeleton } from "@/components/Skeleton";
import { authHeader } from "@/lib/auth-header";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";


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

  const title = <h2 className="tx-section-title mb-3"><Icon name="message-circle" size={20} />O que o público achou</h2>;

  if (loading) {
    return (
      <section className="card border-0" aria-busy="true">
        <div className="card-body p-3 p-md-4">
          {title}
          <Skeleton width={120} height={64} className="mb-3" />
          <Skeleton height={16} />
        </div>
      </section>
    );
  }

  if (!stats || stats.total === 0) {
    return (
      <section className="card border-0">
        <div className="card-body p-3 p-md-4">
          {title}
          <EmptyState icon="message-circle" title="Nenhuma avaliação ainda" text="Quem foi ao evento pode avaliar em Meus ingressos." />
        </div>
      </section>
    );
  }

  const label = stats.nps >= 50 ? "Excelente" : stats.nps >= 0 ? "Bom" : "Precisa melhorar";
  const groups = [
    { label: "Recomendam (9 e 10)", count: stats.promoters, color: "var(--success)" },
    { label: "Neutros (7 e 8)", count: stats.passives, color: "#adb5bd" },
    { label: "Não recomendam (0 a 6)", count: stats.detractors, color: "var(--danger)" },
  ];

  return (
    <section className="card border-0">
      <div className="card-body p-3 p-md-4">
        {title}
        <div className="row g-4 align-items-center">
          <div className="col-md-4">
            <p className="mb-0 d-flex align-items-baseline gap-2">
              <strong className="tx-num" style={{ fontFamily: "Poppins, sans-serif", fontSize: 56, lineHeight: 1 }}>{stats.nps}</strong>
              <span className="fw-semibold">{label}</span>
            </p>
            <p className="text-muted small mb-0 mt-2">
              Nota NPS, de -100 a 100, com {stats.total} {stats.total === 1 ? "avaliação" : "avaliações"}
            </p>
          </div>
          <div className="col-md-8">
            <div className="d-flex gap-1 mb-3" aria-hidden="true" style={{ height: 16 }}>
              {groups.filter((group) => group.count > 0).map((group) => (
                <span key={group.label} style={{ flex: group.count, background: group.color, borderRadius: 4 }} />
              ))}
            </div>
            <ul className="list-unstyled d-flex flex-wrap gap-3 mb-0 small">
              {groups.map((group) => (
                <li key={group.label} className="d-flex align-items-center gap-2">
                  <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 999, background: group.color }} />
                  {group.label}: <strong className="tx-num">{group.count}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <dl className="d-flex flex-wrap gap-4 border-top mt-4 pt-3 mb-0">
          <div><dt className="text-muted small fw-normal">Nota média de recomendação</dt><dd className="mb-0 fw-semibold tx-num">{stats.averageNPS.toFixed(1).replace(".", ",")} de 10</dd></div>
          <div><dt className="text-muted small fw-normal">Estrelas em média</dt><dd className="mb-0 fw-semibold tx-num">{stats.averageRating.toFixed(1).replace(".", ",")} de 5</dd></div>
        </dl>
      </div>
    </section>
  );
}
