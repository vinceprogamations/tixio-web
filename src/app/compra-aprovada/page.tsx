"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { useToast } from "@/components/Toast";

function CompraAprovadaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success, error: toastError } = useToast();
  
  const ticketCode = searchParams.get("ticket");
  const email = searchParams.get("email");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [eventName, setEventName] = useState("");

  useEffect(() => {
    // Buscar nome do evento pelo ticket
    if (ticketCode) {
      (async () => {
        try {
          // Buscar ticket para obter eventId
          const q = query(
            collection(db, "tickets"),
            where("code", "==", ticketCode)
          );
          const snapshot = await getDocs(q);
          
          if (!snapshot.empty) {
            const ticket = snapshot.docs[0].data();
            const eventRef = doc(db, "events", ticket.eventId);
            const eventSnap = await getDoc(eventRef);
            if (eventSnap.exists()) {
              setEventName(eventSnap.data().eventName || "Evento");
            }
          }
        } catch (err) {
          console.error("Erro ao buscar evento:", err);
        }
      })();
    }
  }, [ticketCode]);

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
      // FASE 2: Converter guest em member
      const response = await fetch("/api/auth/convert-guest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: password,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        // Fazer login automático
        const userCredential = await signInWithEmailAndPassword(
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
    } catch (err: any) {
      console.error("Erro ao criar conta:", err);
      toastError("Erro", err.message || "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = () => {
    // Redirecionar para página de ingressos usando email
    router.push(`/usuario?guestEmail=${encodeURIComponent(email || "")}`);
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center" style={{ background: "#fff7ef", paddingTop: "100px", paddingBottom: "50px" }}>
      <div className="container" style={{ maxWidth: 600 }}>
        <div className="card shadow-lg border-0" style={{ borderTop: "4px solid #ff7a00" }}>
          <div className="card-body p-5 text-center">
            {/* Ícone de Sucesso */}
            <div className="mb-4">
              <div
                className="rounded-circle d-inline-flex align-items-center justify-content-center"
                style={{
                  width: "80px",
                  height: "80px",
                  background: "linear-gradient(135deg, #28a745 0%, #20c997 100%)",
                  boxShadow: "0 4px 12px rgba(40, 167, 69, 0.3)",
                }}
              >
                <i className="fas fa-check fa-2x text-white"></i>
              </div>
            </div>

            <h2 className="mb-3" style={{ color: "#212529" }}>
              Compra Aprovada! 🚀
            </h2>
            <p className="text-muted mb-4">
              Seu ingresso para <strong>{eventName || "o evento"}</strong> foi enviado para{" "}
              <strong>{email}</strong>
            </p>

            {/* Card de Conversão */}
            <div className="card border-0 mb-4" style={{ background: "#f8f9fa" }}>
              <div className="card-body p-4">
                <h5 className="mb-3">Guarde seus ingressos e agilize sua próxima compra</h5>
                <p className="text-muted small mb-3">
                  Seu perfil já está pronto. Basta criar uma senha para acessar seus ingressos
                  sempre que quiser.
                </p>

                <div className="mb-3">
                  <label className="form-label text-start w-100 fw-semibold">
                    Criar Senha
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label text-start w-100 fw-semibold">
                    Confirmar Senha
                  </label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Digite a senha novamente"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading}
                  />
                </div>

                <button
                  className="btn w-100 mb-2"
                  onClick={handleCreateAccount}
                  disabled={loading || !password || !confirmPassword}
                  style={{
                    background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
                    border: "none",
                    color: "#fff",
                    borderRadius: "8px",
                    fontWeight: "600",
                    padding: "12px",
                    boxShadow: "0 2px 8px rgba(255, 122, 0, 0.3)",
                  }}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Criando conta...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save me-2"></i>
                      Guardar e Acessar ao Perfil
                    </>
                  )}
                </button>

                <button
                  className="btn btn-link text-muted w-100 p-0"
                  onClick={handleSkip}
                  disabled={loading}
                  style={{ textDecoration: "none" }}
                >
                  Não, obrigado. Acesso pelo email.
                </button>
              </div>
            </div>

            {/* Informações Adicionais */}
            <div className="text-muted small">
              <p className="mb-2">
                <i className="fas fa-envelope me-2"></i>
                Verifique sua caixa de entrada para o ingresso
              </p>
              <p className="mb-0">
                <i className="fas fa-shield-alt me-2"></i>
                Seus dados estão seguros conosco
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompraAprovadaPage() {
  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <CompraAprovadaContent />
    </Suspense>
  );
}
