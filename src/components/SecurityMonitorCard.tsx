"use client";

import { Icon } from "@/components/Icon";
import { authHeader } from "@/lib/auth-header";
import { useEffect, useState } from "react";

interface SecurityStats {
  suspiciousAttempts: number;
  repeatedAttempts: Array<{ ticketCode: string; attempts: number }>;
  totalFailedAttempts: number;
}

export function SecurityMonitorCard({ eventId, organizerUid }: { eventId: string | null; organizerUid: string | undefined }) {
  const [securityStats, setSecurityStats] = useState<SecurityStats>({
    suspiciousAttempts: 0,
    repeatedAttempts: [],
    totalFailedAttempts: 0,
  });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!organizerUid) return;
    let current = true;

    const fetchSecurityStats = async () => {
      try {
        const params = new URLSearchParams({
          hours: '24',
        });
        if (eventId) params.append('eventId', eventId);

        const response = await fetch(`/api/validation-attempts?${params}`, { headers: await authHeader() });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!current) return;
        setFailed(false);

        if (data.success) {
          setSecurityStats({
            suspiciousAttempts: data.repeatedAttempts.length,
            repeatedAttempts: data.repeatedAttempts,
            totalFailedAttempts: data.totalAttempts,
          });
        }
      } catch (err) {
        console.error('Erro ao buscar estatísticas de segurança:', err);
        if (current) setFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchSecurityStats();
    const interval = setInterval(fetchSecurityStats, 30000); // Atualizar a cada 30s

    return () => {
      current = false;
      clearInterval(interval);
    };
  }, [eventId, organizerUid]);

  if (loading) {
    return (
      <div className="card border-0 shadow-sm" style={{ 
        borderRadius: "16px",
        background: "#ffffff",
      }}>
        <div className="card-body p-4">
          <div className="text-center py-3">
            <div className="spinner-border spinner-border-sm text-muted" role="status">
              <span className="visually-hidden">Carregando...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card border-0 shadow-sm" style={{ 
      borderRadius: "16px",
      background: "#ffffff",
    }}>
      <div className="card-body p-4">
        <h2 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "var(--text-primary)" }}>
          <Icon name="shield-check" className="me-2" />
          Tentativas com falha
        </h2>

        {failed ? (
          <p className="small text-muted text-center mb-0 py-3" role="status">Não conseguimos carregar as tentativas. Tentaremos de novo em 30 segundos.</p>
        ) : securityStats.totalFailedAttempts === 0 ? (
          <div className="text-center py-3">
            <Icon name="circle-check" size={28} className="mb-2" style={{ color: "var(--success)" }} />
            <p className="small text-muted mb-0">Nenhuma tentativa suspeita nas últimas 24h</p>
          </div>
        ) : (
          <div>
            <div className="mb-3 p-3 rounded" style={{ 
              background: securityStats.suspiciousAttempts > 0 ? "#fee2e2" : "#f0f9ff",
              border: `1px solid ${securityStats.suspiciousAttempts > 0 ? "#fecaca" : "#bfdbfe"}`,
            }}>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div className="fw-semibold" style={{ color: "var(--text-primary)" }}>
                    {securityStats.totalFailedAttempts} tentativa{securityStats.totalFailedAttempts !== 1 ? 's' : ''} falha{securityStats.totalFailedAttempts !== 1 ? 's' : ''}
                  </div>
                  <div className="small text-muted">Últimas 24 horas</div>
                </div>
                {securityStats.suspiciousAttempts > 0 && (
                  <div className="badge" style={{
                    background: "var(--danger)",
                    color: "#fff",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    fontSize: "0.75rem"
                  }}>
                    <Icon name="triangle-alert" className="me-1" />
                    {securityStats.suspiciousAttempts} suspeita{securityStats.suspiciousAttempts !== 1 ? 's' : ''}
                  </div>
                )}
              </div>
            </div>

            {securityStats.repeatedAttempts.length > 0 && (
              <div>
                <h3 className="fw-semibold mb-2" style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                  Códigos repetidos
                </h3>
                <div style={{ maxHeight: "200px", overflowY: "auto" }} role="region" aria-label="Códigos repetidos" tabIndex={0}>
                  {securityStats.repeatedAttempts.map((item, index) => (
                    <div
                      key={index}
                      className="d-flex justify-content-between align-items-center mb-2 p-2 rounded"
                      style={{
                        background: "#f5f5f7",
                        fontSize: "0.85rem"
                      }}
                    >
                      <code style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                        {item.ticketCode.substring(0, 12)}...
                      </code>
                      <span className="badge" style={{
                        background: "var(--danger)",
                        color: "#fff",
                        fontSize: "0.75rem",
                        padding: "4px 8px"
                      }}>
                        {item.attempts}x
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

