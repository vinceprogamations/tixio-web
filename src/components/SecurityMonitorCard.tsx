"use client";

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

  useEffect(() => {
    if (!organizerUid) return;

    const fetchSecurityStats = async () => {
      try {
        const params = new URLSearchParams({
          hours: '24',
        });
        if (eventId) params.append('eventId', eventId);

        const response = await fetch(`/api/validation-attempts?${params}`, { headers: await authHeader() });
        const data = await response.json();

        if (data.success) {
          setSecurityStats({
            suspiciousAttempts: data.repeatedAttempts.length,
            repeatedAttempts: data.repeatedAttempts,
            totalFailedAttempts: data.totalAttempts,
          });
        }
      } catch (err) {
        console.error('Erro ao buscar estatísticas de segurança:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSecurityStats();
    const interval = setInterval(fetchSecurityStats, 30000); // Atualizar a cada 30s

    return () => clearInterval(interval);
  }, [eventId, organizerUid]);

  if (loading) {
    return (
      <div className="card border-0 shadow-sm" style={{ 
        borderRadius: "24px",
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
      borderRadius: "24px",
      background: "#ffffff",
    }}>
      <div className="card-body p-4">
        <h5 className="mb-4 fw-semibold" style={{ fontSize: "1.2rem", color: "#1d1d1f" }}>
          <i className="fas fa-shield-alt me-2" style={{ color: "#ff7a00" }}></i>
          Monitoramento de Segurança
        </h5>

        {securityStats.totalFailedAttempts === 0 ? (
          <div className="text-center py-3">
            <i className="fas fa-check-circle fa-2x mb-2" style={{ color: "#28a745" }}></i>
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
                  <div className="fw-semibold" style={{ color: "#1f2937" }}>
                    {securityStats.totalFailedAttempts} tentativa{securityStats.totalFailedAttempts !== 1 ? 's' : ''} falha{securityStats.totalFailedAttempts !== 1 ? 's' : ''}
                  </div>
                  <div className="small text-muted">Últimas 24 horas</div>
                </div>
                {securityStats.suspiciousAttempts > 0 && (
                  <div className="badge" style={{
                    background: "#dc3545",
                    color: "#fff",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    fontSize: "0.75rem"
                  }}>
                    <i className="fas fa-exclamation-triangle me-1"></i>
                    {securityStats.suspiciousAttempts} suspeita{securityStats.suspiciousAttempts !== 1 ? 's' : ''}
                  </div>
                )}
              </div>
            </div>

            {securityStats.repeatedAttempts.length > 0 && (
              <div>
                <h6 className="fw-semibold mb-2" style={{ fontSize: "0.9rem", color: "#495057" }}>
                  Tentativas Repetidas
                </h6>
                <div style={{ maxHeight: "200px", overflowY: "auto" }}>
                  {securityStats.repeatedAttempts.map((item, index) => (
                    <div
                      key={index}
                      className="d-flex justify-content-between align-items-center mb-2 p-2 rounded"
                      style={{
                        background: "#f5f5f7",
                        fontSize: "0.85rem"
                      }}
                    >
                      <code style={{ color: "#6b7280", fontSize: "0.8rem" }}>
                        {item.ticketCode.substring(0, 12)}...
                      </code>
                      <span className="badge" style={{
                        background: "#dc3545",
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

