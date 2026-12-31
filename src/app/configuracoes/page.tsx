"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, doc, getDoc, getDocs, query, updateDoc, where, type DocumentData } from "firebase/firestore";
import { Icon, type IconName } from "@/components/Icon";
import { LoadError } from "@/components/LoadError";
import { PushNotifications } from "@/components/PushNotifications";
import { Skeleton } from "@/components/Skeleton";
import { useToast } from "@/components/Toast";
import { authHeader } from "@/lib/auth-header";
import { auth, db } from "@/lib/firebase";
import { loginUrl } from "@/utils/redirect";
import { clearSearchHistory, DEFAULT_PREFERENCES, readSearchHistory, storePreferences, type DisplayPreferences } from "@/utils/preferences";

interface Preferences extends DisplayPreferences {
  emailNotifications: boolean;
  pushNotifications: boolean;
  eventReminders: boolean;
  promotionalEmails: boolean;
  profileVisibility: "public" | "organizers" | "private";
  showEmail: boolean;
}

const DEFAULTS: Preferences = {
  ...DEFAULT_PREFERENCES,
  emailNotifications: true,
  pushNotifications: true,
  eventReminders: true,
  promotionalEmails: false,
  profileVisibility: "public",
  showEmail: false,
};

type Toggle = { [K in keyof Preferences]: Preferences[K] extends boolean ? K : never }[keyof Preferences];

function Section({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <section className="card shadow-sm border-0 mb-4">
      <div className="card-header bg-white border-bottom p-3">
        <h2 className="tx-section-title"><Icon name={icon} size={20} />{title}</h2>
      </div>
      <div className="card-body d-grid gap-3">{children}</div>
    </section>
  );
}

export default function ConfiguracoesPage() {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [userDoc, setUserDoc] = useState<DocumentData | null>(null);
  const [saved, setSaved] = useState(DEFAULTS);
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [searches, setSearches] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"save" | "test" | "export" | null>(null);

  useEffect(() => onAuthStateChanged(auth, async (current) => {
    if (!current) return router.replace(loginUrl());
    try {
      const data = (await getDoc(doc(db, "users", current.uid))).data() ?? {};
      const loaded: Preferences = { ...DEFAULTS };
      for (const key of Object.keys(DEFAULTS) as Array<keyof Preferences>) {
        if (data.preferences?.[key] !== undefined) Object.assign(loaded, { [key]: data.preferences[key] });
      }
      // Nome usado antes desta opção ter efeito
      if ((loaded.profileVisibility as string) === "friends") loaded.profileVisibility = "organizers";
      setSaved(loaded);
      setPrefs(loaded);
      setUserDoc(data);
    } catch (error) {
      console.error("Erro ao carregar configurações:", error);
      setFailed(true);
      return;
    }
    setSearches(readSearchHistory());
    setUser(current);
  }), [router]);

  const change = (patch: Partial<Preferences>) => setPrefs((current) => ({ ...current, ...patch }));
  const changed = JSON.stringify(saved) !== JSON.stringify(prefs);
  const isCompany = userDoc?.type === "company";

  const save = async () => {
    if (!user || !userDoc) return;
    setBusy("save");
    try {
      await updateDoc(doc(db, "users", user.uid), { preferences: { ...prefs, updatedAt: new Date() } });
      setSaved(prefs);
      if (!prefs.allowDataCollection) {
        clearSearchHistory();
        setSearches([]);
      }
      success("Configurações salvas", "Suas escolhas já estão valendo.");
      if (storePreferences(prefs)) window.location.reload();
    } catch {
      toastError("Erro ao salvar", "Não foi possível salvar as configurações. Tente de novo.");
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    setBusy("test");
    try {
      const response = await fetch("/api/email/test/", { method: "POST", headers: await authHeader() });
      const body = await response.json();
      if (response.ok) success("E-mail enviado", `Confira a caixa de entrada de ${body.address}.`);
      else toastError("E-mail não enviado", body.error);
    } catch {
      toastError("E-mail não enviado", "Verifique sua conexão e tente de novo.");
    } finally {
      setBusy(null);
    }
  };

  const exportData = async () => {
    if (!user || !userDoc) return;
    setBusy("export");
    try {
      const own = (name: string, field: string) => getDocs(query(collection(db, name), where(field, "==", user.uid)));
      const [tickets, favorites, reviews, events] = await Promise.all([
        own("tickets", "userUid"), own("favorites", "userId"), own("reviews", "userUid"), isCompany ? own("events", "organizerUid") : null,
      ]);
      const rows = (result: Awaited<ReturnType<typeof own>> | null) => result?.docs.map((item) => ({ id: item.id, ...item.data() })) ?? [];
      const data = {
        exportadoEm: new Date().toISOString(),
        perfil: { ...userDoc, email: user.email },
        ingressos: rows(tickets),
        favoritos: rows(favorites),
        avaliacoes: rows(reviews),
        ...(isCompany && { eventos: rows(events) }),
        buscasNesteAparelho: searches,
      };
      const readable = (_key: string, value: unknown) =>
        value && typeof value === "object" && "seconds" in value && "nanoseconds" in value ? new Date(Number(value.seconds) * 1000).toISOString() : value;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, readable, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `tixio-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      success("Dados exportados", "O arquivo foi baixado neste aparelho.");
    } catch {
      toastError("Erro ao exportar", "Não foi possível reunir os seus dados. Tente de novo.");
    } finally {
      setBusy(null);
    }
  };

  const toggle = (key: Toggle, icon: IconName, label: string, help: string) => (
    <div className="d-flex align-items-start gap-3">
      <Icon name={icon} size={20} className="mt-1" />
      <label className="flex-grow-1" htmlFor={key}>
        <span className="fw-semibold d-block">{label}</span>
        <small className="text-muted">{help}</small>
      </label>
      <div className="form-check form-switch m-0">
        <input className="form-check-input" type="checkbox" role="switch" id={key} checked={prefs[key]} onChange={(event) => change({ [key]: event.target.checked })} />
      </div>
    </div>
  );

  if (failed) return <div className="tx-page"><LoadError page title="Não conseguimos carregar suas configurações" /></div>;
  if (!user) {
    return (
      <div className="tx-page" aria-busy="true">
        <p role="status" className="visually-hidden">Carregando configurações</p>
        <div className="container d-grid gap-4" style={{ maxWidth: 760 }}>
          <Skeleton width={260} height={36} />
          <Skeleton height={280} style={{ borderRadius: 16 }} />
          <Skeleton height={280} style={{ borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 760 }}>
        <h1 className="tx-page-title mb-4">Configurações</h1>

        <Section icon="bell" title="Notificações">
          <PushNotifications enabled={prefs.pushNotifications} onChange={(pushNotifications) => change({ pushNotifications })} />
          {toggle("emailNotifications", "mail", "Notificações por e-mail", isCompany
            ? "Um e-mail a cada ingresso vendido nos seus eventos."
            : "Um e-mail quando mudar a data ou o local de um evento que você comprou. O comprovante da compra chega sempre.")}
          {toggle("eventReminders", "clock", "Lembretes de eventos", "Um e-mail na véspera de cada evento para o qual você tem ingresso.")}
          {toggle("promotionalEmails", "gift", "E-mails promocionais", "Toda quinta-feira, três eventos escolhidos pela sua cidade e pelos seus interesses.")}
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 border-top pt-3">
            <small className="text-muted">Os e-mails vão para <strong translate="no">{user.email}</strong></small>
            <button type="button" className="btn btn-secondary" onClick={sendTest} disabled={busy !== null}>
              <Icon name="send" size={16} className="me-2" />{busy === "test" ? "Enviando..." : "Enviar e-mail de teste"}
            </button>
          </div>
        </Section>

        <Section icon="shield-check" title="Privacidade">
          <div>
            <label className="form-label fw-semibold" htmlFor="visibilidade-do-perfil">Visibilidade do perfil</label>
            <select id="visibilidade-do-perfil" className="form-select" value={prefs.profileVisibility} onChange={(event) => change({ profileVisibility: event.target.value as Preferences["profileVisibility"] })}>
              <option value="public">Público</option>
              {!isCompany && <option value="organizers">Só organizadores dos meus eventos</option>}
              <option value="private">Privado</option>
            </select>
            <small className="text-muted d-block mt-1">
              {isCompany
                ? "No privado, sua página mostra só o nome, a logo e os eventos. A descrição e as avaliações ficam escondidas."
                : "Decide quem abre seu perfil e se seu nome aparece nas avaliações que você faz."}
            </small>
            <Link href={isCompany ? `/organizador/${user.uid}` : `/perfil/${user.uid}`} className="btn btn-secondary mt-2">
              <Icon name="eye" size={16} className="me-2" />{isCompany ? "Ver página pública" : "Ver perfil público"}
            </Link>
          </div>
          {toggle("showEmail", "mail", "Mostrar e-mail no perfil", "Quem pode abrir seu perfil também vê seu e-mail.")}
          {toggle("allowDataCollection", "chart-column", "Permitir coleta de dados", "Guarda suas buscas neste aparelho e mede a velocidade das páginas. Desligar apaga as buscas guardadas.")}
        </Section>

        <Section icon="palette" title="Exibição">
          <div>
            <label className="form-label fw-semibold" htmlFor="idioma">Idioma</label>
            <select id="idioma" className="form-select" translate="no" value={prefs.language} onChange={(event) => change({ language: event.target.value as Preferences["language"] })}>
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en-US">English (US)</option>
              <option value="es-ES">Español</option>
            </select>
            <small className="text-muted">Descrições de eventos e páginas legais continuam em português.</small>
          </div>
          <div>
            <label className="form-label fw-semibold" htmlFor="formato-de-data">Formato de data</label>
            <select id="formato-de-data" className="form-select" value={prefs.dateFormat} onChange={(event) => change({ dateFormat: event.target.value as Preferences["dateFormat"] })}>
              <option value="DD/MM/YYYY">31/12/2026</option>
              <option value="MM/DD/YYYY">12/31/2026</option>
              <option value="YYYY-MM-DD">2026-12-31</option>
            </select>
          </div>
          <div>
            <label className="form-label fw-semibold" htmlFor="moeda">Moeda</label>
            <select id="moeda" className="form-select" value={prefs.currency} onChange={(event) => change({ currency: event.target.value as Preferences["currency"] })}>
              <option value="BRL">R$ (Real brasileiro)</option>
              <option value="USD">$ (Dólar americano)</option>
              <option value="EUR">€ (Euro)</option>
            </select>
            <small className="text-muted">Mostra o valor aproximado ao lado do preço. A cobrança é sempre em reais.</small>
          </div>
        </Section>

        <Section icon="history" title="Histórico de busca">
          {searches.length > 0 ? (
            <>
              <ul className="d-flex flex-wrap gap-2 list-unstyled m-0">
                {searches.map((term) => <li key={term}><Link className="chip" translate="no" href={`/evento?search=${encodeURIComponent(term)}`}><Icon name="search" size={16} />{term}</Link></li>)}
              </ul>
              <div>
                <button type="button" className="btn btn-outline-danger" onClick={() => { clearSearchHistory(); setSearches([]); success("Histórico limpo", "Suas buscas foram apagadas deste aparelho."); }}>
                  <Icon name="trash-2" size={16} className="me-2" />Limpar histórico
                </button>
              </div>
            </>
          ) : <p className="text-muted mb-0">Nenhuma busca no histórico</p>}
        </Section>

        <Section icon="database" title="Seus dados">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <small className="text-muted">Perfil, ingressos, favoritos e avaliações em um arquivo JSON.</small>
            <button type="button" className="btn btn-secondary" onClick={exportData} disabled={busy !== null}>
              <Icon name="download" size={16} className="me-2" />Exportar meus dados
            </button>
          </div>
        </Section>

        <div className="d-flex justify-content-end gap-2 mb-4">
          <button type="button" className="btn btn-secondary" onClick={() => setPrefs(saved)} disabled={!changed || busy !== null}>Cancelar</button>
          <button type="button" className="btn btn-brand" onClick={save} disabled={!changed || !userDoc || busy !== null}>
            <Icon name="save" size={16} className="me-2" />{busy === "save" ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </div>
  );
}
