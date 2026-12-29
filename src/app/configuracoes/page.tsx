"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, updateDoc, getDoc } from "firebase/firestore";
import { useToast } from "@/components/Toast";
import { PushNotifications } from "@/components/PushNotifications";

export default function ConfiguracoesPage() {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [userDoc, setUserDoc] = useState<any>(null);
  
  // Configurações de Notificações
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [eventReminders, setEventReminders] = useState(true);
  const [promotionalEmails, setPromotionalEmails] = useState(false);
  
  // Configurações de Privacidade
  const [profileVisibility, setProfileVisibility] = useState("public"); // public, friends, private
  const [showEmail, setShowEmail] = useState(false);
  const [allowDataCollection, setAllowDataCollection] = useState(true);
  
  // Configurações de Exibição
  const [language, setLanguage] = useState("pt-BR");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [currency, setCurrency] = useState("BRL");
  
  // Histórico
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [clearHistoryLoading, setClearHistoryLoading] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        router.replace("/login");
        return;
      }
      
      setUser(u);
      
      // Carregar configurações do usuário
      try {
        const userRef = doc(db, "users", u.uid);
        const userSnap = await getDoc(userRef);
        
        if (userSnap.exists()) {
          const data = userSnap.data();
          setUserDoc({ uid: u.uid, ...data });
          
          // Carregar preferências salvas
          if (data.preferences) {
            setEmailNotifications(data.preferences.emailNotifications ?? true);
            setPushNotifications(data.preferences.pushNotifications ?? true);
            setEventReminders(data.preferences.eventReminders ?? true);
            setPromotionalEmails(data.preferences.promotionalEmails ?? false);
            setProfileVisibility(data.preferences.profileVisibility ?? "public");
            setShowEmail(data.preferences.showEmail ?? false);
            setAllowDataCollection(data.preferences.allowDataCollection ?? true);
            setLanguage(data.preferences.language ?? "pt-BR");
            setDateFormat(data.preferences.dateFormat ?? "DD/MM/YYYY");
            setCurrency(data.preferences.currency ?? "BRL");
          }
        }
      } catch (err) {
        console.error("Erro ao carregar configurações:", err);
      }
      
      // Carregar histórico de busca do localStorage
      const savedHistory = localStorage.getItem("searchHistory");
      if (savedHistory) {
        try {
          setSearchHistory(JSON.parse(savedHistory));
        } catch {
          setSearchHistory([]);
        }
      }
      
      setLoading(false);
    });
    
    return () => unsub();
  }, [router]);

  const handleSavePreferences = async () => {
    if (!user || !userDoc) return;
    
    try {
      await updateDoc(doc(db, "users", user.uid), {
        preferences: {
          emailNotifications,
          pushNotifications,
          eventReminders,
          promotionalEmails,
          profileVisibility,
          showEmail,
          allowDataCollection,
          language,
          dateFormat,
          currency,
          updatedAt: new Date(),
        },
      });
      
      success("Configurações salvas", "Suas preferências foram atualizadas com sucesso!");
    } catch (err: any) {
      toastError("Erro ao salvar", err?.message || "Não foi possível salvar as configurações");
    }
  };

  const handleClearSearchHistory = () => {
    setClearHistoryLoading(true);
    localStorage.removeItem("searchHistory");
    setSearchHistory([]);
    setTimeout(() => {
      setClearHistoryLoading(false);
      success("Histórico limpo", "Seu histórico de buscas foi removido");
    }, 500);
  };

  const handleExportData = async () => {
    if (!userDoc) return;
    
    try {
      const dataToExport = {
        profile: {
          name: userDoc.name,
          email: user.email,
          photoURL: userDoc.photoURL,
          type: userDoc.type,
        },
        preferences: {
          emailNotifications,
          pushNotifications,
          eventReminders,
          promotionalEmails,
          profileVisibility,
          showEmail,
          language,
          dateFormat,
          currency,
        },
        exportDate: new Date().toISOString(),
      };
      
      const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tixio-data-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      success("Dados exportados", "Seus dados foram baixados com sucesso!");
    } catch (err: any) {
      toastError("Erro ao exportar", err?.message || "Não foi possível exportar os dados");
    }
  };

  if (loading) {
    return (
      <div style={{ background: "#fff7ef", minHeight: "calc(100vh - 100px)", paddingTop: "100px" }}>
        <div className="container py-4">
          <div className="d-flex justify-content-center align-items-center" style={{ minHeight: "400px" }}>
            <div className="text-center">
              <div className="spinner-border text-primary mb-3" role="status">
                <span className="visually-hidden">Carregando...</span>
              </div>
              <p className="text-muted">Carregando configurações...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#fff7ef", minHeight: "calc(100vh - 100px)", paddingTop: "100px", paddingBottom: "40px" }}>
      <div className="container py-4" style={{ maxWidth: 900 }}>
        <div className="mb-4">
          <h2 className="fw-bold mb-2">
            <i className="fas fa-cog me-2"></i>
            Configurações
          </h2>
          <p className="text-muted">Gerencie suas preferências e privacidade</p>
        </div>

        {/* Notificações */}
        <div className="card shadow-sm border-0 mb-4">
          <div className="card-header bg-white border-bottom">
            <h5 className="mb-0">
              <i className="fas fa-bell me-2 text-primary"></i>
              Notificações
            </h5>
          </div>
          <div className="card-body">
            <PushNotifications userId={user?.uid} />
            
            <div className="mb-3">
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="emailNotifications"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="emailNotifications">
                  <strong>Notificações por Email</strong>
                  <small className="d-block text-muted">Receba atualizações importantes por email</small>
                </label>
              </div>
            </div>

            <div className="mb-3">
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="eventReminders"
                  checked={eventReminders}
                  onChange={(e) => setEventReminders(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="eventReminders">
                  <strong>Lembretes de Eventos</strong>
                  <small className="d-block text-muted">Receba lembretes antes dos eventos que você comprou</small>
                </label>
              </div>
            </div>

            <div className="mb-0">
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="promotionalEmails"
                  checked={promotionalEmails}
                  onChange={(e) => setPromotionalEmails(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="promotionalEmails">
                  <strong>Emails Promocionais</strong>
                  <small className="d-block text-muted">Receba ofertas e novidades da Tixio</small>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Privacidade */}
        <div className="card shadow-sm border-0 mb-4">
          <div className="card-header bg-white border-bottom">
            <h5 className="mb-0">
              <i className="fas fa-shield-alt me-2 text-primary"></i>
              Privacidade
            </h5>
          </div>
          <div className="card-body">
            <div className="mb-3">
              <label className="form-label fw-semibold">Visibilidade do Perfil</label>
              <select
                className="form-select"
                value={profileVisibility}
                onChange={(e) => setProfileVisibility(e.target.value)}
              >
                <option value="public">Público</option>
                <option value="friends">Apenas amigos</option>
                <option value="private">Privado</option>
              </select>
              <small className="text-muted">Quem pode ver seu perfil</small>
            </div>

            <div className="mb-3">
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="showEmail"
                  checked={showEmail}
                  onChange={(e) => setShowEmail(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="showEmail">
                  <strong>Mostrar Email no Perfil</strong>
                  <small className="d-block text-muted">Tornar seu email visível para outros usuários</small>
                </label>
              </div>
            </div>

            <div className="mb-0">
              <div className="form-check form-switch">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="allowDataCollection"
                  checked={allowDataCollection}
                  onChange={(e) => setAllowDataCollection(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="allowDataCollection">
                  <strong>Permitir Coleta de Dados</strong>
                  <small className="d-block text-muted">Permitir que usemos seus dados para melhorar a experiência</small>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Exibição */}
        <div className="card shadow-sm border-0 mb-4">
          <div className="card-header bg-white border-bottom">
            <h5 className="mb-0">
              <i className="fas fa-palette me-2 text-primary"></i>
              Exibição
            </h5>
          </div>
          <div className="card-body">
            <div className="mb-3">
              <label className="form-label fw-semibold">Idioma</label>
              <select
                className="form-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="pt-BR">Português (Brasil)</option>
                <option value="en-US">English (US)</option>
                <option value="es-ES">Español</option>
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold">Formato de Data</label>
              <select
                className="form-select"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>

            <div className="mb-0">
              <label className="form-label fw-semibold">Moeda</label>
              <select
                className="form-select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="BRL">R$ (Real Brasileiro)</option>
                <option value="USD">$ (Dólar Americano)</option>
                <option value="EUR">€ (Euro)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Histórico */}
        <div className="card shadow-sm border-0 mb-4">
          <div className="card-header bg-white border-bottom">
            <h5 className="mb-0">
              <i className="fas fa-history me-2 text-primary"></i>
              Histórico de Busca
            </h5>
          </div>
          <div className="card-body">
            {searchHistory.length > 0 ? (
              <>
                <p className="text-muted mb-3">
                  Você tem {searchHistory.length} busca{searchHistory.length !== 1 ? 's' : ''} no histórico
                </p>
                <button
                  className="btn btn-outline-danger"
                  onClick={handleClearSearchHistory}
                  disabled={clearHistoryLoading}
                >
                  {clearHistoryLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Limpando...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-trash me-2"></i>
                      Limpar Histórico
                    </>
                  )}
                </button>
              </>
            ) : (
              <p className="text-muted mb-0">Nenhuma busca no histórico</p>
            )}
          </div>
        </div>

        {/* Dados */}
        <div className="card shadow-sm border-0 mb-4">
          <div className="card-header bg-white border-bottom">
            <h5 className="mb-0">
              <i className="fas fa-database me-2 text-primary"></i>
              Seus Dados
            </h5>
          </div>
          <div className="card-body">
            <div className="d-flex flex-column gap-2">
              <button
                className="btn btn-outline-primary"
                onClick={handleExportData}
              >
                <i className="fas fa-download me-2"></i>
                Exportar Meus Dados
              </button>
              <small className="text-muted">
                Baixe uma cópia dos seus dados em formato JSON
              </small>
            </div>
          </div>
        </div>

        {/* Botão Salvar */}
        <div className="d-flex justify-content-end gap-2 mb-4">
          <button
            className="btn btn-secondary"
            onClick={() => router.back()}
          >
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSavePreferences}
          >
            <i className="fas fa-save me-2"></i>
            Salvar Configurações
          </button>
        </div>
      </div>
    </div>
  );
}

