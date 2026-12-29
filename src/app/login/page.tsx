"use client";

import { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, setPersistence, browserLocalPersistence, sendPasswordResetEmail, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } from "firebase/auth";
import { doc, setDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { getClientDeviceType } from "@/utils/device-detection-client";

// O provedor Google precisa estar ativo no Firebase para o botão aparecer
const googleLoginEnabled = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "true";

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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(false);
  const [showGoogleConfirmModal, setShowGoogleConfirmModal] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const mql = window.matchMedia("(min-width: 992px)");
    const update = () => setIsDesktop(mql.matches);
    update();
    try {
      mql.addEventListener("change", update);
    } catch {
      // Safari fallback
      mql.addListener(update);
    }
    return () => {
      try {
        mql.removeEventListener("change", update);
      } catch {
        mql.removeListener(update);
      }
    };
  }, []);

  // Detectar se é mobile
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const deviceInfo = getClientDeviceType();
      setIsMobile(deviceInfo.isMobile);
    }
  }, []);

  // Tratar callback do redirect do Google
  useEffect(() => {
    const handleRedirectResult = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result) {
          setLoading(true);
          const user = result.user;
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
        }
      } catch (err: any) {
        const code = err?.code as string | undefined;
        let message = err?.message ?? "Falha no login com Google";
        if (code === "auth/unauthorized-domain") {
          const currentDomain = typeof window !== "undefined" ? window.location.hostname : "desconhecido";
          message = `Domínio não autorizado. O domínio "${currentDomain}" precisa ser adicionado nas configurações do Firebase. Acesse o Firebase Console → Authentication → Settings → Authorized domains e adicione este domínio.`;
        }
        setError(message);
        setLoading(false);
      }
    };
    handleRedirectResult();
  }, [router]);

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
        await setPersistence(auth, browserLocalPersistence);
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
      await setPersistence(auth, browserLocalPersistence);
      const provider = new GoogleAuthProvider();
      
      // No mobile, usa redirect em vez de popup
      if (isMobile) {
        await signInWithRedirect(auth, provider);
        // O redirect vai redirecionar o usuário, então não precisa continuar
        return;
      }
      
      // No desktop, usa popup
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
      if (!isMobile) {
        setLoading(false);
      }
    }
  }

  function handleGoogleLoginClick() {
    setShowGoogleConfirmModal(true);
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center position-relative" style={{ background: "#fff7ef" }}>
      {/* Backdrop com fade para foco visual */}
      <div aria-hidden className="position-fixed top-0 start-0 w-100 h-100" style={{
        background: [
          // Base quente vertical para cobrir áreas claras
          "linear-gradient(180deg, rgba(255,160,60,0.18), rgba(255,140,30,0.12) 45%, rgba(255,130,20,0.08) 70%, rgba(255,130,20,0.02) 100%)",
          // Realce forte à esquerda (onde o usuário percebeu branco)
          "radial-gradient(110rem 80rem at 15% 50%, rgba(255,130,20,0.32), transparent 65%)",
          // Realce na base
          "radial-gradient(110rem 80rem at 50% 110%, rgba(255,120,0,0.28), transparent 60%)",
          // Suaves nos cantos superiores
          "radial-gradient(70rem 50rem at 0% 0%, rgba(255,180,120,0.16), transparent 60%)",
          "radial-gradient(70rem 50rem at 100% 0%, rgba(255,170,110,0.12), transparent 60%)",
        ].join(", "),
        pointerEvents: "none",
        zIndex: 0
      }} />

      <div className="container position-relative" style={{ maxWidth: 960, zIndex: 1 }}>
        <div className="row g-4 align-items-stretch">
          <div className="col-12 col-lg-6 order-2 order-lg-1">
            <div className="card h-100 shadow-sm border-0" style={{ borderTop: "4px solid #ff7a00", borderRadius: 20 }}>
              <div className="card-body p-4">
                {/* Barra superior com voltar no registro e toggle de modo */}
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="card-title m-0">{mode === "login" ? "Entrar" : "Registrar"}</h5>
                  <div className="d-inline-flex bg-light rounded-pill p-1" role="tablist" aria-label="Alternar modo">
                    <button
                      type="button"
                      className={`btn btn-sm rounded-pill ${mode === "login" ? "btn-warning" : "btn-light"}`}
                      style={{ minWidth: 96 }}
                      aria-pressed={mode === "login"}
                      onClick={() => setMode("login")}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm rounded-pill ${mode === "register" ? "btn-warning" : "btn-light"}`}
                      style={{ minWidth: 96 }}
                      aria-pressed={mode === "register"}
                      onClick={() => setMode("register")}
                    >
                      Registrar
                    </button>
                  </div>
                </div>

                {mode === "register" && (
                  <div className="mb-2">
                    <button
                      type="button"
                      className="btn btn-link px-0"
                      onClick={() => setMode("login")}
                      aria-label="Voltar para login"
                    >
                      ← Voltar para login
                    </button>
                  </div>
                )}

                {mode === "register" && (
                  <div className="mb-4">
                    <label className="form-label fw-semibold mb-3" style={{ fontSize: "1rem" }}>
                      Eu sou:
                    </label>
                    <div className="d-flex gap-2" role="tablist" aria-label="Tipo de cadastro">
                      <button
                        type="button"
                        className={`btn flex-fill ${userType === "person" ? "btn-warning" : "btn-outline-secondary"}`}
                        style={{ 
                          minHeight: "50px",
                          fontWeight: userType === "person" ? 600 : 400,
                          borderRadius: "12px",
                          transition: "all 0.2s ease"
                        }}
                        aria-pressed={userType === "person"}
                        onClick={() => setUserType("person")}
                      >
                        <i className="fas fa-user me-2"></i>
                        Sou Cliente
                      </button>
                      <button
                        type="button"
                        className={`btn flex-fill ${userType === "company" ? "btn-warning" : "btn-outline-secondary"}`}
                        style={{ 
                          minHeight: "50px",
                          fontWeight: userType === "company" ? 600 : 400,
                          borderRadius: "12px",
                          transition: "all 0.2s ease"
                        }}
                        aria-pressed={userType === "company"}
                        onClick={() => setUserType("company")}
                      >
                        <i className="fas fa-building me-2"></i>
                        Sou Organizador
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="alert alert-danger py-2" role="alert">
                    {error}
                  </div>
                )}
                {info && (
                  <div className="alert alert-info py-2" role="alert">
                    {info}
                  </div>
                )}

                <form className="mt-3" onSubmit={handleSubmit} noValidate>
                  {mode === "register" && userType === "company" && (
                    <div className="mb-3">
                      <label className="form-label">Nome da empresa</label>
                      <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} type="text" className="form-control" placeholder="Ex: ACME Ltda" autoComplete="organization" inputMode="text" aria-label="Nome da empresa" autoFocus />
                    </div>
                  )}

                  {mode === "register" && userType === "person" && (
                    <>
                      <div className="mb-3">
                        <label className="form-label">Nome completo</label>
                        <input value={name} onChange={(e) => setName(e.target.value)} type="text" className="form-control" placeholder="Seu nome" autoComplete="name" inputMode="text" aria-label="Nome completo" autoFocus required />
                      </div>
                      <div className="mb-3">
                        <label className="form-label">
                          Data de Nascimento <span className="text-danger">*</span>
                        </label>
                        <input 
                          value={birthDate} 
                          onChange={(e) => setBirthDate(e.target.value)} 
                          type="date" 
                          className="form-control" 
                          aria-label="Data de nascimento"
                          aria-required="true"
                          required
                          min="1900-01-01" // Permite datas antigas (ex: 1960)
                          max={new Date().toISOString().split('T')[0]} // Não pode ser data futura
                          style={{
                            fontSize: '1rem',
                            padding: '0.75rem'
                          }}
                        />
                        <div className="form-text">
                          Necessário para verificar a classificação indicativa dos eventos.
                        </div>
                      </div>
                    </>
                  )}

                  <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="form-control" placeholder="voce@exemplo.com" autoComplete="email" inputMode="email" aria-label="Email" aria-invalid={!!error} autoFocus={mode === "login"} />
                    <div className="form-text">Usaremos seu email apenas para autenticação e comunicação sobre sua conta.</div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Senha</label>
                    <div className="input-group">
                      <input
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        type={showPassword ? "text" : "password"}
                        className="form-control"
                        placeholder="••••••••"
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        aria-label="Senha"
                        minLength={mode === "register" ? 6 : undefined}
                        required
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                        title={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      >
                        <i className={`fas fa-eye${showPassword ? "-slash" : ""}`}></i>
                      </button>
                    </div>
                    {mode === "login" && (
                      <div className="form-text">
                        <button type="button" className="btn btn-link p-0" onClick={handleForgotPassword} disabled={loading}>Esqueci minha senha</button>
                      </div>
                    )}
                  </div>

                  {mode === "register" && (
                    <div className="mb-3">
                      <label className="form-label">Confirmar senha</label>
                      <div className="input-group">
                        <input
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          type={showConfirmPassword ? "text" : "password"}
                          className="form-control"
                          placeholder="••••••••"
                          autoComplete="new-password"
                          aria-label="Confirmar senha"
                          minLength={6}
                          required
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={showConfirmPassword ? "Ocultar senha" : "Mostrar senha"}
                          title={showConfirmPassword ? "Ocultar senha" : "Mostrar senha"}
                        >
                          <i className={`fas fa-eye${showConfirmPassword ? "-slash" : ""}`}></i>
                        </button>
                      </div>
                    </div>
                  )}

                  <button type="submit" className="btn btn-warning w-100 rounded-pill" disabled={loading} style={{ minHeight: 44, fontWeight: 600 }} aria-busy={loading}>
                    {loading ? "Carregando..." : mode === "login" ? "Entrar" : "Criar conta"}
                  </button>
                </form>

                {googleLoginEnabled && (
                <div className="text-center mt-3">
                  <div className="text-muted small mb-2">ou</div>
                  <button type="button" className="btn btn-outline-dark w-100 rounded-pill" onClick={handleGoogleLoginClick} disabled={loading} style={{ minHeight: 44 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" className="me-2" style={{ verticalAlign: "middle" }}>
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continuar com Google
                  </button>
                </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6 order-1 order-lg-2">
            <div className="h-100 p-4 rounded-4" style={{ background: "linear-gradient(135deg, rgba(255,154,61,0.95), rgba(255,122,0,0.95))", color: "#111", backdropFilter: "saturate(140%) blur(6px)", position: isDesktop ? "sticky" as const : "static", top: isDesktop ? 100 : undefined, maxHeight: isDesktop ? "calc(100vh - 120px)" : undefined, overflow: isDesktop ? "auto" : "visible" }}>
              <h3 className="fw-bold mb-3" style={{ fontSize: "clamp(1.25rem, 4vw, 1.5rem)" }}>Bem-vindo à Tixio</h3>
              <p className="mb-4" style={{ fontSize: "clamp(0.875rem, 3vw, 1rem)" }}>Gerencie ingressos e eventos com praticidade.</p>
              
              {/* Versão simplificada - apenas informações essenciais */}
              <div className="d-flex flex-column gap-2" style={{ fontSize: "clamp(0.875rem, 3vw, 0.9375rem)" }}>
                <div className="d-flex align-items-center gap-2">
                  <span>🏷️</span>
                  <span>Para pessoas e empresas</span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <span>⚡</span>
                  <span>Rápido e intuitivo</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Seção de eventos removida desta página */}
      </div>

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


