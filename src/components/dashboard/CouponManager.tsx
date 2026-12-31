"use client";

import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import { LoadError } from "@/components/LoadError";
import { auth, db } from "@/lib/firebase";
import { listen } from "@/lib/listen";
import { addDoc, collection, deleteDoc, doc, query, serverTimestamp, where, type Timestamp } from "firebase/firestore";
import { useEffect, useState } from "react";

/** Cria e remove os cupons de desconto do organizador. */
export function CouponManager() {
  const { success, warning, error } = useToast();
  const [coupons, setCoupons] = useState<Array<{
    id: string;
    codigo: string;
    tipo: "percent" | "fixed";
    valor: number;
    usos?: number;
    createdAt?: Timestamp;
  }>>([]);
  const [failed, setFailed] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponType, setNewCouponType] = useState<"percent" | "fixed">("percent");
  const [newCouponValue, setNewCouponValue] = useState("");
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [deletingCouponIds, setDeletingCouponIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, "cupons"),
      where("organizerUid", "==", auth.currentUser.uid)
    );
    const unsub = listen(q, (docs) => {
      const rows = docs.map((d) => {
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
      setFailed(false);
    }, () => setFailed(true));
    return () => unsub();
  }, []);

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.currentUser) return;
    if (!newCouponCode.trim()) {
      warning("Código vazio", "Digite um código para o cupom.");
      return;
    }
    const valor = parseFloat(newCouponValue);
    if (Number.isNaN(valor) || valor <= 0) {
      warning("Valor inválido", "Digite um valor válido maior que zero.");
      return;
    }
    if (newCouponType === "percent" && valor > 100) {
      warning("Percentual inválido", "O desconto percentual não pode ser maior que 100%.");
      return;
    }

    if (coupons.some((coupon) => coupon.codigo === newCouponCode.trim().toUpperCase())) {
      warning("Código repetido", "Você já tem um cupom com este código. Escolha outro.");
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
      success("Cupom criado", "Cupom de desconto criado com sucesso!");
    } catch (err) {
      console.error(err);
      error("Falha ao criar cupom", "Tente de novo.");
    } finally {
      setSavingCoupon(false);
    }
  }

  async function handleDeleteCoupon(couponId: string) {
    if (!auth.currentUser) return;
    const ok = window.confirm("Tem certeza que deseja excluir este cupom? Esta ação não pode ser desfeita.");
    if (!ok) return;
    try {
      setDeletingCouponIds(prev => ({ ...prev, [couponId]: true }));
      await deleteDoc(doc(db, "cupons", couponId));
      success("Cupom removido", "O cupom foi excluído com sucesso.");
    } catch (err) {
      console.error(err);
      error("Falha ao remover cupom", "Tente de novo.");
    } finally {
      setDeletingCouponIds(prev => {
        const rest = { ...prev };
        delete rest[couponId];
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
              <h3 className="mb-0 fw-bold" style={{ color: "var(--text-primary)", fontSize: "1rem" }}>
                <Icon name="ticket" size={20} className="me-2" />
                Novo Cupom de Desconto
              </h3>
              <small className="text-muted" style={{ fontSize: "0.8rem" }}>
                Crie códigos promocionais para atrair mais clientes
              </small>
            </div>
            <form onSubmit={handleCreateCoupon}>
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label" htmlFor="cupom-codigo">Código *</label>
                  <input
                    id="cupom-codigo"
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
                  <label className="form-label" htmlFor="cupom-tipo">Tipo *</label>
                  <select
                    id="cupom-tipo"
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
                  <label className="form-label" htmlFor="cupom-valor">Valor *</label>
                  <div className="input-group">
                    {newCouponType === "percent" ? (
                      <input
                        id="cupom-valor"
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
                          id="cupom-valor"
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

        {failed ? (
          <LoadError title="Não conseguimos carregar os cupons" />
        ) : coupons.length === 0 ? (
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
                      borderBottom: index < coupons.length - 1 ? "1px solid #f0f0f0" : "1px solid transparent"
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
