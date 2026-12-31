"use client";

import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import { auth, db } from "@/lib/firebase";
import type { PromoterSales } from "@/utils/promoters";
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from "firebase/firestore";
import { useState } from "react";

/** Cria e remove os promoters do organizador. A lista chega pronta do painel, com as vendas de cada um. */
export function PromoterManager({ promoters }: { promoters: PromoterSales[] }) {
  const { success, warning, error } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [newPromoterName, setNewPromoterName] = useState("");
  const [newPromoterEmail, setNewPromoterEmail] = useState("");
  const [newCommissionType, setNewCommissionType] = useState<"percent" | "fixed" | "tickets">("percent");
  const [newCommissionValue, setNewCommissionValue] = useState("");
  const [savingPromoter, setSavingPromoter] = useState(false);
  const [deletingPromoterIds, setDeletingPromoterIds] = useState<Record<string, boolean>>({});

  async function handleCreatePromoter(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.currentUser) return;

    if (!newPromoterName.trim()) {
      warning("Nome vazio", "Digite um nome para o promoter.");
      return;
    }
    if (!newPromoterEmail.trim() || !newPromoterEmail.includes("@")) {
      warning("Email inválido", "Digite um email válido.");
      return;
    }

    const commissionValue = parseFloat(newCommissionValue);
    if (Number.isNaN(commissionValue) || commissionValue <= 0) {
      warning("Valor inválido", "Digite um valor válido maior que zero.");
      return;
    }
    if (newCommissionType === "percent" && commissionValue > 100) {
      warning("Percentual inválido", "O percentual não pode ser maior que 100%.");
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
      success("Promoter criado", "Promoter criado com sucesso! Compartilhe o link único.");
    } catch (err) {
      console.error(err);
      error("Falha ao criar promoter", "Tente de novo.");
    } finally {
      setSavingPromoter(false);
    }
  }

  async function handleDeletePromoter(promoterId: string) {
    if (!auth.currentUser) return;
    const ok = window.confirm("Tem certeza que deseja excluir este promoter? Esta ação não pode ser desfeita.");
    if (!ok) return;
    try {
      setDeletingPromoterIds(prev => ({ ...prev, [promoterId]: true }));
      await deleteDoc(doc(db, "promoters", promoterId));
      success("Promoter removido", "O promoter foi excluído com sucesso.");
    } catch (err) {
      console.error(err);
      error("Falha ao remover promoter", "Tente de novo.");
    } finally {
      setDeletingPromoterIds(prev => {
        const rest = { ...prev };
        delete rest[promoterId];
        return rest;
      });
    }
  }

  function copyLinkToClipboard(linkCode: string) {
    const baseUrl = window.location.origin;
    const link = `${baseUrl}/evento?ref=${linkCode}`;
    navigator.clipboard.writeText(link).then(() => {
      success("Link copiado", "Link único copiado para a área de transferência!");
    }).catch(() => {
      error("Erro", "Não foi possível copiar o link.");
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
              <h3 className="mb-0 fw-bold" style={{ color: "var(--text-primary)", fontSize: "1rem" }}>
                <Icon name="user-plus" className="me-2" />
                Novo Promoter/Afiliado
              </h3>
              <small className="text-muted" style={{ fontSize: "0.8rem" }}>
                Preencha os dados para criar um novo promoter e gerar seu link único
              </small>
            </div>
            <form onSubmit={handleCreatePromoter}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="promoter-nome">Nome do Promoter *</label>
                  <input
                    id="promoter-nome"
                    type="text"
                    className="form-control"
                    value={newPromoterName}
                    onChange={(e) => setNewPromoterName(e.target.value)}
                    placeholder="Ex: João Silva"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label" htmlFor="promoter-email">Email *</label>
                  <input
                    id="promoter-email"
                    type="email"
                    className="form-control"
                    value={newPromoterEmail}
                    onChange={(e) => setNewPromoterEmail(e.target.value)}
                    placeholder="promoter@email.com"
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label" htmlFor="promoter-tipo">Tipo de Comissão *</label>
                  <select
                    id="promoter-tipo"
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
                  <label className="form-label" htmlFor="promoter-valor">
                    Valor da Comissão *
                    {newCommissionType === "percent" && " (%)"}
                    {(newCommissionType === "fixed" || newCommissionType === "tickets") && " (R$)"}
                  </label>
                  <input
                    id="promoter-valor"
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
                      borderBottom: index < promoters.length - 1 ? "1px solid #f0f0f0" : "1px solid transparent"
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
