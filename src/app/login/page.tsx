"use client";

import { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, setPersistence, browserLocalPersistence, browserSessionPersistence, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { doc, setDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { getClientDeviceType } from "@/utils/device-detection-client";
import { AuthField } from "./AuthField";
import styles from "./login.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [userType, setUserType] = useState<"person" | "company">("person");
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [birthDate, setBirthDate] = useState(""); // Data de nascimento para clientes
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [isCompany, setIsCompany] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const [showGoogleConfirmModal, setShowGoogleConfirmModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detectar se é mobile
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const deviceInfo = getClientDeviceType();
      setIsMobile(deviceInfo.isMobile);
    }
  }, []);

  // Estados de evento removidos desta página

  // Detecta usuário logado e tipo (empresa)
  // Exibe área de eventos somente para empresas autenticadas
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  
  

  // Checagens de evento/empresa removidas desta página

  // Criação de evento removida desta página

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === "login") {
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        const cred = await signInWithEmailAndPassword(auth, email, password);
        console.log("login success", cred.user.uid);
        try {
          const usnap = await import("firebase/firestore").then(m => m.getDoc(m.doc(db, "users", cred.user.uid)));
          const type = (usnap.exists() ? (usnap.data() as any).type : null) as string | null;
          router.replace(type === "company" ? "/dashboard" : "/evento");
        } catch (e) {
          router.replace("/evento");
        }
      } else {
        if (password !== confirmPassword) {
          throw new Error("As senhas não coincidem");
        }
        
        // Validação: Data de nascimento obrigatória para clientes
        if (userType === "person" && !birthDate) {
          throw new Error("Data de nascimento é obrigatória para clientes");
        }
        
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const displayName = userType === "company" ? companyName : name;
        if (displayName) {
          await updateProfile(cred.user, { displayName });
        }
        // Preparar dados do usuário
        const userData: {
          uid: string;
          email: string;
          type: "person" | "company";
          name: string;
          createdAt: unknown;
          birthDate?: string;
        } = {
          uid: cred.user.uid,
          email,
          type: userType,
          name: displayName ?? "",
          createdAt: serverTimestamp(),
        };

        // Adicionar data de nascimento apenas para clientes
        if (userType === "person" && birthDate) {
          userData.birthDate = birthDate;
        }

        await setDoc(doc(db, "users", cred.user.uid), userData);
        console.log("register success", cred.user.uid, "type:", userType);
        router.replace(userType === "company" ? "/dashboard" : "/evento");
      }
    } catch (err: any) {
      const code = err?.code as string | undefined;
      let message = err?.message ?? "Falha na autenticação";
      if (code) {
        switch (code) {
          case "auth/invalid-credential":
          case "auth/invalid-email":
          case "auth/wrong-password":
          case "auth/user-not-found":
            message = "Credenciais inválidas. Verifique email e senha, ou registre-se.";
            break;
          case "auth/too-many-requests":
            message = "Muitas tentativas. Tente novamente em alguns minutos.";
            break;
          case "auth/network-request-failed":
            message = "Falha de rede. Verifique sua conexão.";
            break;
          default:
            break;
        }
      }
      setError(message);
      console.error("auth error", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setInfo(null);
    try {
      if (!email) {
        setError("Informe seu email para redefinir a senha.");
        return;
      }
      await sendPasswordResetEmail(auth, email);
      setInfo("Enviamos um email para redefinir sua senha.");
    } catch (err: any) {
      const code = err?.code as string | undefined;
      let message = err?.message ?? "Não foi possível enviar o email de redefinição.";
      if (code === "auth/user-not-found") {
        message = "Não encontramos uma conta com este email.";
      }
      setError(message);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setInfo(null);
    setLoading(true);
    setShowGoogleConfirmModal(false);
    try {
      // Sem await antes do popup: o Safari só abre a janela logo após o toque
      const provider = new GoogleAuthProvider();
      
      // Popup também no celular: o redirect falha em navegadores que bloqueiam cookies de terceiros
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      const userRef = doc(db, "users", user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        // cria doc padrão para novos usuários via Google
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email || "",
          type: "person",
          name: user.displayName || "",
          photoURL: user.photoURL || "",
          createdAt: serverTimestamp(),
        });
      }
      const type = snap.exists() ? (snap.data() as any).type : "person";
      // garante displayName atualizado
      if (user.displayName) {
        await updateProfile(user, { displayName: user.displayName, photoURL: user.photoURL || undefined });
      }
      // redireciona conforme tipo
      router.replace(type === "company" ? "/dashboard" : "/evento");
    } catch (err: any) {
      const code = err?.code as string | undefined;
      let message = err?.message ?? "Falha no login com Google";
      if (code === "auth/popup-closed-by-user") {
        message = "Popup fechado antes da conclusão.";
      } else if (code === "auth/popup-blocked") {
        message = "Popup bloqueado. Tente novamente ou use outro método de login.";
      } else if (code === "auth/unauthorized-domain") {
        const currentDomain = typeof window !== "undefined" ? window.location.hostname : "desconhecido";
        message = `Domínio não autorizado. O domínio "${currentDomain}" precisa ser adicionado nas configurações do Firebase. Acesse o Firebase Console → Authentication → Settings → Authorized domains e adicione este domínio.`;
      }
      setError(message);
      setLoading(false);
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleLoginClick() {
    setShowGoogleConfirmModal(true);
  }

  const isLogin = mode === "login";

  const changeMode = (next: "login" | "register") => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  return (
    <div className={styles.page}>
      <span className={`${styles.shape} ${styles.shapeTop}`} aria-hidden="true" />
      <span className={`${styles.shape} ${styles.shapeRight}`} aria-hidden="true" />
      <span className={`${styles.shape} ${styles.shapeBottom}`} aria-hidden="true" />

      <section className={styles.card} aria-labelledby="auth-title">
        <header className={styles.brand}>
          <div className={styles.logo} aria-hidden="true">
            <svg width="60" height="60" viewBox="0 0 60 60" fill="none">
              <defs>
                <linearGradient id="ticketFront" x1="8" y1="16" x2="50" y2="50" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#ff9a3d" />
                  <stop offset="1" stopColor="#e85d00" />
                </linearGradient>
                <linearGradient id="ticketBack" x1="10" y1="8" x2="50" y2="40" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#ffd75e" />
                  <stop offset="1" stopColor="#ffb300" />
                </linearGradient>
              </defs>
              <path transform="rotate(-24 30 30)" fill="url(#ticketBack)" d="M10 14h40a4 4 0 0 1 4 4v6a5 5 0 0 0 0 10v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-6a5 5 0 0 0 0-10v-6a4 4 0 0 1 4-4z" />
              <path transform="rotate(-8 30 32)" fill="url(#ticketFront)" d="M10 18h40a4 4 0 0 1 4 4v6a5 5 0 0 0 0 10v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-6a5 5 0 0 0 0-10v-6a4 4 0 0 1 4-4z" />
              <path transform="rotate(-8 30 32)" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="0.1 5.4" d="M40 23v21" />
              <path transform="rotate(-8 30 32)" stroke="#fff" strokeWidth="4" strokeLinecap="round" d="M16 27h14M23 27v13" />
            </svg>
          </div>
          <h1 id="auth-title" className={styles.title}>{isLogin ? "Bem-vindo de volta" : "Crie sua conta"}</h1>
          <p className={styles.subtitle}>
            {isLogin ? "Entre para ver seus ingressos e eventos" : "Compre ingressos ou venda os seus"}
          </p>
        </header>

        <div className={styles.switch} role="group" aria-label="Entrar ou criar conta">
          <button type="button" className={styles.option} aria-pressed={isLogin} onClick={() => changeMode("login")}>
            Entrar
          </button>
          <button type="button" className={styles.option} aria-pressed={!isLogin} onClick={() => changeMode("register")}>
            Criar conta
          </button>
        </div>

        {error && <div className={`${styles.message} ${styles.error}`} role="alert">{error}</div>}
        {info && <div className={`${styles.message} ${styles.info}`} role="status">{info}</div>}

        <form onSubmit={handleSubmit} noValidate>
          {!isLogin && (
            <div className={styles.switch} role="group" aria-label="Tipo de conta">
              <button type="button" className={styles.option} aria-pressed={userType === "person"} onClick={() => setUserType("person")}>
                <i className="fas fa-user" aria-hidden="true"></i>Cliente
              </button>
              <button type="button" className={styles.option} aria-pressed={userType === "company"} onClick={() => setUserType("company")}>
                <i className="fas fa-building" aria-hidden="true"></i>Organizador
              </button>
            </div>
          )}

          {!isLogin && userType === "company" && (
            <AuthField label="Nome da empresa" icon="fa-building" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ex: ACME Ltda" autoComplete="organization" required />
          )}

          {!isLogin && userType === "person" && (
            <>
              <AuthField label="Nome completo" icon="fa-user" value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" autoComplete="name" required />
              <AuthField
                label="Data de nascimento"
                icon="fa-calendar"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                min="1900-01-01"
                max={new Date().toISOString().split("T")[0]}
                autoComplete="bday"
                hint="Usada para verificar a classificação indicativa dos eventos."
                required
              />
            </>
          )}

          <AuthField label="E-mail" icon="fa-envelope" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" inputMode="email" aria-invalid={!!error} required />

          <AuthField
            label="Senha"
            icon="fa-lock"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isLogin ? "Sua senha" : "Mínimo de 6 caracteres"}
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={isLogin ? undefined : 6}
            required
          />

          {!isLogin && (
            <AuthField label="Confirmar senha" icon="fa-lock" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repita a senha" autoComplete="new-password" minLength={6} required />
          )}

          {isLogin && (
            <div className={styles.row}>
              <label className={styles.remember}>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Lembrar de mim
              </label>
              <button type="button" className={styles.link} onClick={handleForgotPassword} disabled={loading}>
                Esqueci minha senha
              </button>
            </div>
          )}

          <button type="submit" className={styles.submit} disabled={loading} aria-busy={loading}>
            {loading ? "Carregando..." : isLogin ? "Entrar" : "Criar conta"}
            <span className={styles.submitIcon} aria-hidden="true"><i className="fas fa-arrow-right"></i></span>
          </button>
        </form>

        <div className={styles.divider}>ou</div>

        <button type="button" className={styles.google} onClick={handleGoogleLoginClick} disabled={loading}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
          Continuar com Google
        </button>
      </section>

      {/* Modal de confirmação do Google Login */}
      {showGoogleConfirmModal && (
        <div
          className="modal fade show"
          style={{
            display: "block",
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            zIndex: 1050,
          }}
          onClick={() => setShowGoogleConfirmModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="googleConfirmModalLabel"
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: isMobile ? "90%" : "450px", margin: isMobile ? "1rem" : "auto" }}
          >
            <div className="modal-content" style={{ borderRadius: "16px", border: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.2)" }}>
              <div className="modal-header border-0 pb-0" style={{ padding: isMobile ? "20px 16px 12px" : "24px 24px 16px" }}>
                <h5 className="modal-title fw-bold" id="googleConfirmModalLabel" style={{ fontSize: isMobile ? "1.125rem" : "1.25rem", color: "#1d1d1f" }}>
                  Login com Google
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowGoogleConfirmModal(false)}
                  aria-label="Fechar"
                  disabled={loading}
                />
              </div>
              <div className="modal-body pt-0" style={{ padding: isMobile ? "0 16px 16px" : "0 24px 24px" }}>
                <div className="mb-3 text-center">
                  <div style={{ marginBottom: "16px", display: "inline-block" }}>
                    <svg width={isMobile ? "48" : "56"} height={isMobile ? "48" : "56"} viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                  </div>
                </div>
                <p className="mb-0" style={{ color: "#6b7280", fontSize: isMobile ? "0.9375rem" : "1rem", lineHeight: "1.5", textAlign: "center" }}>
                  Ao fazer login com Google, você será cadastrado automaticamente como <strong>cliente/usuário</strong> na plataforma.
                </p>
                <div className="alert alert-info mt-3 mb-0" style={{ fontSize: isMobile ? "0.8125rem" : "0.875rem", padding: isMobile ? "0.75rem" : "1rem" }}>
                  <i className="fas fa-info-circle me-2"></i>
                  Se você já possui uma conta, será redirecionado automaticamente após o login.
                </div>
              </div>
              <div className="modal-footer border-0 pt-0" style={{ padding: isMobile ? "0 16px 16px" : "0 24px 24px", gap: "12px", flexDirection: isMobile ? "column" : "row" }}>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowGoogleConfirmModal(false)}
                  disabled={loading}
                  style={{
                    minHeight: "44px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    flex: 1,
                    width: isMobile ? "100%" : "auto",
                    order: isMobile ? 2 : 1,
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-warning"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  style={{
                    minHeight: "44px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    flex: 1,
                    width: isMobile ? "100%" : "auto",
                    order: isMobile ? 1 : 2,
                  }}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      Conectando...
                    </>
                  ) : (
                    <>
                      <svg width="18" height="18" viewBox="0 0 24 24" className="me-2" style={{ verticalAlign: "middle" }}>
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                      Continuar com Google
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


