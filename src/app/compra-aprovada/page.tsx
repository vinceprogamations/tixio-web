"use client";

import { Icon } from "@/components/Icon";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { EmptyState } from "@/components/EmptyState";
import { authErrorMessage } from "@/utils/authErrors";
import { useToast } from "@/components/Toast";

function CompraAprovadaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success, error: toastError } = useToast();
  
  const ticketCode = searchParams.get("ticket");
  const email = searchParams.get("email");
  const eventId = searchParams.get("event");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [eventName, setEventName] = useState("");

  useEffect(() => {
    if (eventId) {
      (async () => {
        try {
          const eventSnap = await getDoc(doc(db, "events", eventId));
          if (eventSnap.exists()) setEventName(eventSnap.data().eventName || "Evento");
        } catch (err) {
          console.error("Erro ao buscar evento:", err);
        }
      })();
    }
  }, [eventId]);

  const handleCreateAccount = async () => {
    if (!email || !password) {
      toastError("Campos obrigatórios", "Preencha todos os campos");
      return;
    }

    if (password.length < 6) {
      toastError("Senha muito curta", "A senha deve ter pelo menos 6 caracteres");
      return;
    }

    if (password !== confirmPassword) {
      toastError("Senhas não coincidem", "As senhas devem ser iguais");
      return;
    }

    setLoading(true);
    try {
      const convert = async () => fetch("/api/auth/convert-guest", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password, ticketCode }),
      });
      let response = await convert();
      if (response.status === 409) {
        // O e-mail já tem conta: entra com a senha informada e guarda o ingresso nela
        await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        response = await convert();
      }

      const result = await response.json();

      if (response.ok) {
        // Fazer login automático
        await signInWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );

        // Haptic feedback de sucesso
        const { hapticSuccess } = await import('@/utils/haptic').catch(() => ({ hapticSuccess: () => {} }));
        hapticSuccess();
        
        success("Conta criada!", "Bem-vindo ao Tixio!");
        router.push("/usuario");
      } else {
        toastError("Erro ao criar conta", result.error || "Tente novamente");
      }
    } catch (err) {
      console.error("Erro ao criar conta:", err);
      toastError("Conta não criada", authErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Aberta sem uma compra, a página não pode dizer que houve uma
  if (!ticketCode || !email) {
    return (
      <div className="tx-page">
        <EmptyState page icon="ticket" title="Nenhuma compra para mostrar" text="Seus ingressos ficam na sua conta. Se acabou de comprar, abra o link da confirmação.">
          <Link href="/usuario" className="btn btn-brand">Meus ingressos</Link>
          <Link href="/evento" className="btn btn-secondary">Ver eventos</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 600 }}>
        <div className="card p-4 mb-4 text-center">
          <span className="tx-empty-icon mx-auto mb-3" style={{ background: "var(--success-soft)", color: "var(--success)" }}>
            <Icon name="check" size={32} />
          </span>
          <h1 className="tx-page-title mb-2">Compra aprovada!</h1>
          <p className="mb-0">Seu ingresso para <strong>{eventName || "o evento"}</strong> está confirmado.</p>
          {ticketCode && (
            <div className="mt-4 p-3" style={{ background: "var(--brand-soft)", borderRadius: 12 }}>
              <span className="text-muted d-block">Código do ingresso</span>
              <strong className="tx-num" style={{ fontSize: 20, wordBreak: "break-all" }}>{ticketCode}</strong>
            </div>
          )}
        </div>

        <form
          className="card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateAccount();
          }}
        >
          <h2 className="tx-heading mb-2">Guarde seu ingresso na conta</h2>
          <p className="text-muted">Crie uma senha para ver o QR code quando quiser. Sem conta, anote o código acima para entrar no evento.</p>

          <input type="email" value={email || ""} autoComplete="username" readOnly hidden />
          <label className="form-label fw-semibold" htmlFor="senha">Senha</label>
          <input
            id="senha"
            type="password"
            className="form-control"
            autoComplete="new-password"
            aria-describedby="senha-dica"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
          <small id="senha-dica" className="text-muted mt-1 mb-3">Pelo menos 6 caracteres</small>

          <label className="form-label fw-semibold" htmlFor="confirmar">Repita a senha</label>
          <input
            id="confirmar"
            type="password"
            className="form-control mb-4"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={loading}
          />

          <button type="submit" className="btn btn-brand btn-lg w-100 gap-2" disabled={loading || !password || !confirmPassword}>
            {loading && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
            {loading ? "Criando conta" : "Criar conta e ver ingresso"}
          </button>
          <Link href="/evento" className="btn btn-link w-100 mt-2">Agora não, já guardei o código do ingresso</Link>
          <p className="text-muted text-center small mt-2 mb-0"><Icon name="shield-check" size={16} className="me-2" />Seus dados estão seguros conosco</p>
        </form>
      </div>
    </div>
  );
}

export default function CompraAprovadaPage() {
  return (
    <Suspense>
      <CompraAprovadaContent />
    </Suspense>
  );
}
