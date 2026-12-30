"use client";

import { BackLink } from "@/components/BackLink";
import { Icon } from "@/components/Icon";
import { PhotoPicker } from "@/components/PhotoPicker";
import Link from "next/link";
import { Skeleton } from "@/components/Skeleton";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { onAuthStateChanged, updateProfile } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { useToast } from "@/components/Toast";

type UserDoc = {
  uid: string;
  email: string;
  type: "person" | "company";
  name?: string;
  photoURL?: string;
  description?: string;
};

export default function PerfilPage() {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [loading, setLoading] = useState(true);
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [photoURL, setPhotoURL] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      const ref = doc(db, "users", user.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        router.replace("/login");
        return;
      }
      const data = snap.data() as UserDoc;
      if (!data || data.type !== "company") {
        try { toastError("Acesso restrito", "Apenas empresas podem acessar esta página."); } catch {}
        router.replace("/dashboard");
        return;
      }
      setUserDoc(data);
      setName(data.name ?? "");
      setDescription(data.description ?? "");
      setPhotoURL(data.photoURL ?? user.photoURL ?? "");
      setLoading(false);
    });
    return () => unsub();
  }, [router, toastError]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userDoc || !auth.currentUser) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateDoc(doc(db, "users", userDoc.uid), {
        name: name ?? "",
        photoURL: photoURL ?? "",
        description: description ?? "",
      });
      await updateProfile(auth.currentUser, {
        displayName: name || undefined,
        photoURL: photoURL || undefined,
      });
      setSaved(true);
      try { success("Perfil atualizado", "As alterações foram salvas com sucesso!"); } catch {}
    } catch (err: any) {
      setError(err?.message ?? "Falha ao salvar");
      try { toastError("Erro ao salvar", err?.message ?? "Falha ao salvar alterações"); } catch {}
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;
    
    // Validação básica
    if (file.size > 5 * 1024 * 1024) {
      try { toastError("Arquivo muito grande", "O arquivo deve ter no máximo 5MB."); } catch {}
      return;
    }
    
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      try { toastError("Tipo inválido", "Apenas imagens JPG, PNG ou WEBP são permitidas."); } catch {}
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: await authHeader(),
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Erro ao processar resposta do servidor" }));
        throw new Error(errorData.error || `Erro ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.success) {
        setPhotoURL(data.url);
        await updateDoc(doc(db, "users", auth.currentUser.uid), { photoURL: data.url });
        await updateProfile(auth.currentUser, { photoURL: data.url });
        try { success("Logo atualizado", "Sua nova imagem já aparece na página pública."); } catch {}
      } else {
        throw new Error(data.error || "Falha no upload");
      }
    } catch (err: any) {
      const errorMsg = err?.message ?? "Falha ao enviar imagem";
      console.error("Erro no upload:", err);
      
      // Mensagem mais específica se for problema de configuração
      if (errorMsg.includes("Cloudinary não configurado") || errorMsg.includes("Credenciais")) {
        try { toastError("Cloudinary não configurado", "Configure as variáveis CLOUDINARY_* no arquivo .env.local e reinicie o servidor."); } catch {}
      } else {
        try { toastError("Erro no upload", errorMsg); } catch {}
      }
    } finally {
      setUploading(false);
      if (e.target) e.target.value = "";
    }
  }


  if (loading) {
    return (
      <div className="tx-page">
        <div className="container" style={{ maxWidth: 1000 }} aria-busy="true">
          <span role="status" className="visually-hidden">Carregando o perfil</span>
          <Skeleton width={180} height={44} className="mb-2" />
          <Skeleton width={280} height={36} className="mb-4" />
          <Skeleton height={420} style={{ borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1000 }}>
        <BackLink href="/dashboard">Voltar ao painel</BackLink>
        <h1 className="tx-page-title mb-4">Perfil da empresa</h1>

        <form onSubmit={handleSave} className="card border-0">
          <div className="card-body p-3 p-md-4">
            <div className="row g-4">
              <div className="col-md-4 text-center text-md-start">
                <div className="d-flex flex-column align-items-center align-items-md-start">
                  <PhotoPicker src={photoURL} name={name} size={136} label={photoURL ? "Trocar logo" : "Adicionar logo"} uploading={uploading} onChange={handleLogoFileChange} />
                  <p className="form-text mt-3 mb-3">Clique na imagem para trocar. JPG, PNG ou WEBP, até 5 MB.</p>
                  <p className="h4 mb-1" style={{ fontFamily: "Poppins, sans-serif", fontWeight: 600, overflowWrap: "anywhere" }}>{name || "Sua empresa"}</p>
                  <p className="text-muted small mb-3">{description || "Escreva uma descrição para o público conhecer sua empresa."}</p>
                  <Link href={`/organizador/${userDoc?.uid}`} className="btn btn-secondary"><Icon name="eye" size={16} className="me-2" />Ver página pública</Link>
                </div>
              </div>

              <div className="col-md-8">
                <h2 className="tx-section-title mb-1"><Icon name="building-2" size={20} />Perfil público da empresa</h2>
                <p className="text-muted mb-4">Atualize as informações que o público vê nos seus eventos.</p>
                {error && <div className="alert alert-danger" role="alert">{error}</div>}
                {saved && (
                  <div className="alert alert-success" role="status">
                    <Icon name="circle-check" className="me-2" />
                    Alterações salvas
                  </div>
                )}
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="company-name">Nome da empresa</label>
                  <input
                    id="company-name"
                    type="text"
                    className="form-control"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="organization"
                    placeholder="Ex.: Benedet Eventos Ltda."
                    required
                  />
                  <div className="form-text">Aparece em todos os eventos que você criar.</div>
                </div>
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="company-description">Descrição curta (opcional)</label>
                  <textarea
                    id="company-description"
                    className="form-control"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={200}
                    placeholder="Ex.: empresa especializada em eventos corporativos e culturais"
                    aria-describedby="company-description-help"
                  />
                  <div id="company-description-help" className="form-text d-flex justify-content-between gap-3">
                    <span>Aparece na sua página pública de organizador.</span>
                    <span className="tx-num">{description.length}/200</span>
                  </div>
                </div>
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="company-email">E-mail da conta</label>
                  <input id="company-email" type="email" className="form-control" value={auth.currentUser?.email ?? ""} readOnly aria-describedby="company-email-help" />
                  <div id="company-email-help" className="form-text">Os avisos de venda chegam aqui. <Link href="/configuracoes">Escolher o que recebo</Link></div>
                </div>
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-secondary" onClick={() => router.push("/dashboard")}>Cancelar</button>
                  <button type="submit" className="btn btn-brand" disabled={saving || uploading}>
                    {saving ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Salvando...</> : <><Icon name="save" size={16} className="me-2" />Salvar alterações</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
