"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  async function handlePickLogo() {
    fileInputRef.current?.click();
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
        try { success("Logo enviado", "Logo enviado com sucesso! Clique em 'Salvar Alterações' para confirmar."); } catch {}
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
      <div style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "100px" }}>
        <div className="container-fluid py-4 px-3" style={{ maxWidth: 1400 }}>
          <div className="d-flex align-items-center justify-content-center py-5">
            <div className="d-flex align-items-center gap-2 text-muted">
              <span className="me-2">Carregando</span>
              <span className="spinner-border" role="status" aria-label="Carregando"></span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="perfil-page" style={{ background: "#fff7ef", minHeight: "100vh", paddingTop: "clamp(60px, 10vw, 100px)" }}>
      <div className="container-fluid py-4 px-3" style={{ maxWidth: 1000 }}>
        <div className="d-flex align-items-center mb-4 flex-wrap gap-2">
          <button 
            className="btn btn-link p-0" 
            onClick={() => router.push("/dashboard")}
            style={{ 
              minHeight: "44px",
              padding: "0.5rem 1rem",
              fontSize: "clamp(0.875rem, 3vw, 1rem)"
            }}
          >
            ← Voltar ao Dashboard
          </button>
          <h4 className="m-0" style={{ fontSize: "clamp(1.125rem, 4vw, 1.5rem)" }}>Perfil da Empresa</h4>
        </div>

        <div className="card shadow-sm border-0" style={{ borderTop: "4px solid #ff7a00" }}>
          <div className="card-body p-4">
            <div className="d-flex align-items-center gap-3 mb-4 flex-wrap">
              <div className="position-relative" style={{ width: "clamp(80px, 20vw, 120px)", height: "clamp(80px, 20vw, 120px)", flexShrink: 0 }}>
                <Image
                  src={photoURL || "https://via.placeholder.com/120x120.png?text=Logo"}
                  alt="Logo da Empresa"
                  width={120}
                  height={120}
                  className="rounded w-100 h-100"
                  unoptimized
                  style={{ objectFit: 'cover', border: '2px solid #ddd' }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-dark position-absolute"
                  title="Alterar logo"
                  onClick={handlePickLogo}
                  disabled={uploading}
                  style={{
                    left: 0,
                    top: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    transition: 'opacity .2s',
                  }}
                  onMouseEnter={(ev) => { (ev.currentTarget as HTMLButtonElement).style.opacity = '0.8'; }}
                  onMouseLeave={(ev) => { (ev.currentTarget as HTMLButtonElement).style.opacity = '0'; }}
                >
                  {uploading ? "Enviando..." : "✎ Alterar Logo"}
                </button>
                <input 
                  ref={fileInputRef} 
                  type="file" 
                  accept="image/jpeg,image/png,image/webp" 
                  className="d-none" 
                  onChange={handleLogoFileChange} 
                />
                {uploading && (
                  <div className="position-absolute top-50 start-50 translate-middle text-white small fw-bold">
                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                    Enviando...
                  </div>
                )}
              </div>
              <div style={{ flex: "1", minWidth: "200px" }}>
                <h5 className="m-0" style={{ fontSize: "clamp(1rem, 4vw, 1.25rem)" }}>Gerenciar Perfil da Empresa</h5>
                <small className="text-muted" style={{ fontSize: "clamp(0.75rem, 3vw, 0.875rem)" }}>Atualize as informações públicas da sua empresa</small>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger py-2" role="alert">{error}</div>
            )}
            {saved && (
              <div className="alert alert-success py-2" role="alert">
                <i className="fas fa-check-circle me-2"></i>
                Alterações salvas com sucesso!
              </div>
            )}

            <form onSubmit={handleSave}>
              {/* Seção 1: Perfil Público */}
              <div className="mb-4">
                <h6 className="mb-3">
                  <i className="fas fa-building me-2"></i>
                  Perfil Público da Empresa
                </h6>
                
                <div className="row g-3">
                  <div className="col-12">
                    <label className="form-label fw-semibold">Nome da Empresa *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Benedet Eventos Ltda."
                      required
                    />
                    <div className="form-text">
                      Este nome aparecerá publicamente nos eventos que você criar.
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Descrição Curta (Opcional)</label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Escreva uma breve descrição sobre sua empresa (ex: 'Empresa especializada em eventos corporativos e culturais')"
                      maxLength={200}
                    />
                    <div className="form-text">
                      <i className="fas fa-info-circle me-1"></i>
                      Esta descrição pode aparecer na página pública dos seus eventos. Máximo de 200 caracteres.
                    </div>
                  </div>
                </div>
              </div>


              {/* Botão Salvar - Design Apple/Don Norman */}
              <div className="d-flex justify-content-end gap-2 border-top pt-4 flex-wrap" style={{ gap: "0.75rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => router.push("/dashboard")}
                  style={{
                    minHeight: "44px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    padding: "0.75rem 1.5rem",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-warning"
                  disabled={saving || uploading}
                  style={{
                    minHeight: "44px",
                    borderRadius: "12px",
                    fontWeight: "600",
                    padding: "0.75rem 1.5rem",
                    background: saving || uploading ? "#86868b" : "#ff7a00",
                    border: "none",
                    boxShadow: saving || uploading ? "none" : "0 4px 12px rgba(255, 122, 0, 0.3)",
                    transition: "all 0.2s ease",
                  }}
                >
                  {saving ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                      Salvando...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save me-2"></i>
                      Salvar Alterações
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

