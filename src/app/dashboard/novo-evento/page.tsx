"use client";

export const dynamic = 'force-dynamic';

import { parseEventDate } from "@/utils/dateUtils";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { onAuthStateChanged } from "firebase/auth";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import dynamicImport from "next/dynamic";
import { AgeRating } from "@/components/AgeRatingBadge";
import { PREDEFINED_CATEGORIES } from "@/constants";

const MapPicker = dynamicImport(() => import("@/components/MapPicker"), { ssr: false });

export default function NovoEventoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [success, setSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});

  // Seção 1: Informações Básicas e Identidade
  const [eventName, setEventName] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [customCategories, setCustomCategories] = useState("");
  const [descricao, setDescricao] = useState("");
  const [instrucoes, setInstrucoes] = useState("");
  const [ageRating, setAgeRating] = useState<AgeRating>("L"); // Classificação indicativa
  const [ageRatingReason, setAgeRatingReason] = useState(""); // Motivo da classificação
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Seção 2: Local e Geocalização
  const [local, setLocal] = useState("");
  const [lat, setLat] = useState<string>("");
  const [lon, setLon] = useState<string>("");

  // Seção 3: Logística e Venda
  const [preco, setPreco] = useState("");
  const [data, setData] = useState("");
  const [tickets, setTickets] = useState("");
  const [capacidade, setCapacidade] = useState("");
  const [ativo, setAtivo] = useState(true);

  // Seção 4: Tipos de Ingresso
  const [ticketTypes, setTicketTypes] = useState<Array<{ id: string; label: string; price: string; tickets: string }>>([
    { id: "default", label: "Inteira", price: "", tickets: "" },
  ]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      setLoading(false);
    });
    return () => unsub();
  }, [router]);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    
    if (!auth.currentUser) {
      setError("Usuário não autenticado.");
      return;
    }

    // Validações obrigatórias
    const customList = customCategories
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const categories = Array.from(new Set([...selectedCategories, ...customList]));

    // Validação detalhada com feedback por campo
    const newErrors: Record<string, string> = {};
    
    if (!eventName || eventName.trim().length < 3) {
      newErrors.eventName = "Nome do evento deve ter pelo menos 3 caracteres";
    }
    
    if (!local || local.trim().length < 3) {
      newErrors.local = "Local deve ter pelo menos 3 caracteres";
    }
    
    if (!preco) {
      newErrors.preco = "Preço é obrigatório";
    } else {
      const price = parseFloat(preco);
      if (Number.isNaN(price) || price <= 0) {
        newErrors.preco = "Preço deve ser um número maior que zero";
      }
    }
    
    if (!data) {
      newErrors.data = "Data é obrigatória";
    } else {
      const eventDate = parseEventDate(data) ?? new Date(NaN);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (eventDate < today) {
        newErrors.data = "Data não pode ser no passado";
      }
    }
    
    if (!tickets) {
      newErrors.tickets = "Quantidade de tickets é obrigatória";
    } else {
      const numTickets = parseInt(tickets, 10);
      if (Number.isNaN(numTickets) || numTickets <= 0) {
        newErrors.tickets = "Quantidade deve ser um número maior que zero";
      }
    }
    
    if (categories.length === 0) {
      newErrors.categories = "Selecione pelo menos uma categoria";
    }
    
    if (!descricao || descricao.trim().length < 10) {
      newErrors.descricao = "Descrição deve ter pelo menos 10 caracteres";
    }
    
    if (capacidade) {
      const cap = parseInt(capacidade, 10);
      if (!Number.isNaN(cap) && cap > 0 && parseInt(tickets, 10) > cap) {
        newErrors.capacidade = "Capacidade não pode ser menor que a quantidade de tickets";
      }
    }
    
    if (Object.keys(newErrors).length > 0) {
      setFieldErrors(newErrors);
      setError("Corrija os erros no formulário antes de continuar.");
      // Scroll para o primeiro erro
      const firstErrorField = Object.keys(newErrors)[0];
      const element = document.querySelector(`[name="${firstErrorField}"]`) || 
                     document.querySelector(`#${firstErrorField}`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    
    setFieldErrors({});
    
    const price = parseFloat(preco);
    const numTickets = parseInt(tickets, 10);
    const cap = capacidade ? parseInt(capacidade, 10) : numTickets;

    setSaving(true);
    try {
      const mappedTicketTypes = ticketTypes
        .filter(tt => tt.label.trim().length > 0)
        .map(tt => ({
          id: tt.id,
          label: tt.label.trim(),
          price: tt.price ? parseFloat(tt.price) : price,
          tickets: tt.tickets ? parseInt(tt.tickets, 10) : numTickets,
        }));

      await addDoc(collection(db, "events"), {
        organizerUid: auth.currentUser.uid,
        organizerName: auth.currentUser.displayName || "",
        eventName,
        location: local,
        latitude: lat ? parseFloat(lat) : undefined,
        longitude: lon ? parseFloat(lon) : undefined,
        price,
        date: data,
        tickets: numTickets,
        ticketTypes: mappedTicketTypes,
        category: categories[0] || "",
        categories,
        description: descricao,
        instructions: instrucoes,
        capacity: cap,
        imageUrl,
        ageRating: ageRating || "L", // Default: Livre
        ageRatingReason: ageRatingReason || undefined,
        active: !!ativo,
        draft: false, // Evento publicado
        createdAt: serverTimestamp(),
      });
      
      setSuccess(true);
      setTimeout(() => {
        router.push("/dashboard");
      }, 2000);
    } catch (err: any) {
      setError(err?.message ?? "Falha ao criar evento");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDraft() {
    if (!auth.currentUser) {
      setError("Usuário não autenticado.");
      return;
    }

    setSavingDraft(true);
    setError(null);
    
    try {
      const customList = customCategories
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      const categories = Array.from(new Set([...selectedCategories, ...customList]));

      // Para rascunho, não precisa validar campos obrigatórios
      const mappedTicketTypes = ticketTypes
        .filter(tt => tt.label.trim().length > 0)
        .map(tt => ({
          id: tt.id,
          label: tt.label.trim(),
          price: tt.price ? parseFloat(tt.price) : (preco ? parseFloat(preco) : 0),
          tickets: tt.tickets ? parseInt(tt.tickets, 10) : (tickets ? parseInt(tickets, 10) : 0),
        }));

      const draftData: {
        organizerUid: string;
        organizerName: string;
        eventName?: string;
        location?: string;
        latitude?: number;
        longitude?: number;
        price?: number;
        date?: string;
        tickets?: number;
        ticketTypes?: Array<{ id: string; label: string; price: number; tickets: number }>;
        category?: string;
        categories?: string[];
        description?: string;
        instructions?: string;
        capacity?: number;
        imageUrl?: string;
        ageRating?: AgeRating;
        ageRatingReason?: string;
        active: boolean;
        draft: boolean;
        createdAt: unknown;
        updatedAt: unknown;
      } = {
        organizerUid: auth.currentUser.uid,
        organizerName: auth.currentUser.displayName || "",
        active: false, // Rascunhos sempre começam inativos
        draft: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // Adicionar apenas campos preenchidos
      if (eventName) draftData.eventName = eventName;
      if (local) draftData.location = local;
      if (lat) draftData.latitude = parseFloat(lat);
      if (lon) draftData.longitude = parseFloat(lon);
      if (preco) {
        const price = parseFloat(preco);
        if (!Number.isNaN(price)) draftData.price = price;
      }
      if (data) draftData.date = data;
      if (tickets) {
        const numTickets = parseInt(tickets, 10);
        if (!Number.isNaN(numTickets)) draftData.tickets = numTickets;
      }
      if (mappedTicketTypes.length > 0) draftData.ticketTypes = mappedTicketTypes;
      if (categories.length > 0) {
        draftData.category = categories[0];
        draftData.categories = categories;
      }
      if (descricao) draftData.description = descricao;
      if (instrucoes) draftData.instructions = instrucoes;
      if (capacidade) {
        const cap = parseInt(capacidade, 10);
        if (!Number.isNaN(cap)) draftData.capacity = cap;
      }
      if (imageUrl) draftData.imageUrl = imageUrl;
      if (ageRating) draftData.ageRating = ageRating;
      if (ageRatingReason) draftData.ageRatingReason = ageRatingReason;

      await addDoc(collection(db, "events"), draftData);
      
      setSuccess(true);
      setTimeout(() => {
        router.push("/dashboard");
      }, 2000);
    } catch (err: any) {
      setError(err?.message ?? "Falha ao salvar rascunho");
    } finally {
      setSavingDraft(false);
    }
  }

  async function handlePickImage() {
    const input = document.getElementById("event-image-file") as HTMLInputElement | null;
    input?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!auth.currentUser) {
      setUploadError("Faça login para enviar imagens.");
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      // Cria FormData para enviar o arquivo para a API
      const formData = new FormData();
      formData.append('file', file);

      // Envia para nossa rota de API que faz upload para o Cloudinary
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
        setImageUrl(data.url);
      } else {
        throw new Error(data.error || "Falha no upload");
      }
    } catch (err: any) {
      const errorMsg = err?.message ?? "Falha ao enviar imagem";
      setUploadError(errorMsg);
      console.error("Erro no upload:", err);
      
      // Mensagem mais específica se for problema de configuração
      if (errorMsg.includes("Cloudinary não configurado") || errorMsg.includes("Credenciais")) {
        setUploadError("Cloudinary não configurado. Configure as variáveis CLOUDINARY_* no arquivo .env.local");
      }
    } finally {
      setUploading(false);
      if (e.target) e.target.value = "";
    }
  }

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center">
        <div className="d-flex align-items-center gap-2 text-muted">
          <span className="me-2">Carregando</span>
          <span className="spinner-border" role="status" aria-label="Carregando"></span>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-4" style={{ maxWidth: 1000, background: "var(--bg)" }}>
      <div className="d-flex align-items-center mb-4">
        <button className="btn btn-link me-2" onClick={() => router.push("/dashboard")}>← Voltar</button>
        <h4 className="m-0 text-primary-brand">Criar Novo Evento</h4>
      </div>

      {/* Feedback Messages */}
      {error && (
        <div className="alert alert-danger py-3 mb-4" role="alert">
          <i className="fas fa-exclamation-triangle me-2"></i>
          {error}
        </div>
      )}
      
      {success && (
        <div className="alert alert-success py-3 mb-4" role="alert">
          <i className="fas fa-check-circle me-2"></i>
          Evento salvo com sucesso! Redirecionando...
        </div>
      )}

      <form onSubmit={handleCreate} className="event-form">
        {/* Seção 1: Informações Básicas e Identidade */}
        <div className="form-section mb-5">
          <div className="section-header mb-4">
            <h5 className="section-title">📝 Informações Básicas e Identidade</h5>
            <p className="section-subtitle">O que o cliente verá primeiro (Título, Imagem, Gênero)</p>
          </div>
          
          <div className="row g-4">
            <div className="col-12">
              <label className="form-label fw-semibold">Nome do Evento *</label>
              <input 
                className={`form-control form-control-lg ${fieldErrors.eventName ? 'is-invalid' : touchedFields.eventName && eventName.trim() ? 'is-valid' : ''}`}
                value={eventName} 
                onChange={(e) => {
                  setEventName(e.target.value);
                  if (fieldErrors.eventName) {
                    setFieldErrors(prev => {
                      const newErrs = { ...prev };
                      delete newErrs.eventName;
                      return newErrs;
                    });
                  }
                }}
                onBlur={() => {
                  setTouchedFields(prev => ({ ...prev, eventName: true }));
                  if (!eventName || eventName.trim().length < 3) {
                    setFieldErrors(prev => ({ ...prev, eventName: "Nome do evento deve ter pelo menos 3 caracteres" }));
                  }
                }}
                placeholder="Ex: Festival Conexões Criativas 2026"
                maxLength={80}
                name="eventName"
                aria-invalid={!!fieldErrors.eventName}
                aria-describedby={fieldErrors.eventName ? 'eventName-error' : undefined}
              />
              {fieldErrors.eventName && (
                <div id="eventName-error" className="invalid-feedback d-block">
                  {fieldErrors.eventName}
                </div>
              )}
              <div className="form-text">
                <i className="fas fa-info-circle me-1"></i>
                Limite de 80 caracteres
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold">Categorias *</label>
              <div className={`category-pills mb-3 ${fieldErrors.categories ? 'border border-danger rounded p-2' : ''}`}>
                {PREDEFINED_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`category-pill ${selectedCategories.includes(cat) ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedCategories((prev) => {
                        const newCategories = prev.includes(cat) 
                          ? prev.filter((c) => c !== cat)
                          : [...prev, cat];
                        if (fieldErrors.categories && newCategories.length > 0) {
                          setFieldErrors(prev => {
                            const newErrs = { ...prev };
                            delete newErrs.categories;
                            return newErrs;
                          });
                        }
                        return newCategories;
                      });
                      setTouchedFields(prev => ({ ...prev, categories: true }));
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              {fieldErrors.categories && (
                <div className="invalid-feedback d-block text-danger">
                  {fieldErrors.categories}
                </div>
              )}
              
              <div className="mt-3">
                <label className="form-label">Categorias Personalizadas</label>
                <input
                  className="form-control"
                  placeholder="Use para sub-gêneros ou tags específicas (ex: 'Rock Clássico', 'Startups')"
                  value={customCategories}
                  onChange={(e) => setCustomCategories(e.target.value)}
                />
                <div className="form-text">
                  <i className="fas fa-lightbulb me-1"></i>
                  Separe por vírgulas. Escolha ao menos uma categoria.
                </div>
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold">Descrição *</label>
              <textarea 
                className={`form-control ${fieldErrors.descricao ? 'is-invalid' : touchedFields.descricao && descricao.trim() ? 'is-valid' : ''}`}
                rows={4}
                value={descricao} 
                onChange={(e) => {
                  setDescricao(e.target.value);
                  if (fieldErrors.descricao) {
                    setFieldErrors(prev => {
                      const newErrs = { ...prev };
                      delete newErrs.descricao;
                      return newErrs;
                    });
                  }
                }}
                onBlur={() => {
                  setTouchedFields(prev => ({ ...prev, descricao: true }));
                  if (!descricao || descricao.trim().length < 10) {
                    setFieldErrors(prev => ({ ...prev, descricao: "Descrição deve ter pelo menos 10 caracteres" }));
                  }
                }}
                placeholder="Inclua detalhes do evento, atrações e regras importantes..."
                name="descricao"
                aria-invalid={!!fieldErrors.descricao}
                aria-describedby={fieldErrors.descricao ? 'descricao-error' : undefined}
              />
              {fieldErrors.descricao && (
                <div id="descricao-error" className="invalid-feedback d-block">
                  {fieldErrors.descricao}
                </div>
              )}
              <div className="form-text">
                <i className="fas fa-edit me-1"></i>
                Inclua detalhes do evento, atrações e regras importantes.
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold">Instruções para o Ingresso</label>
              <textarea 
                className="form-control" 
                rows={3}
                value={instrucoes} 
                onChange={(e) => setInstrucoes(e.target.value)} 
                placeholder="Instruções específicas que aparecerão no ingresso (ex: trazer documento, chegar 30min antes, etc.)"
              />
              <div className="form-text">
                <i className="fas fa-ticket-alt me-1"></i>
                Estas instruções aparecerão no PDF do ingresso para orientar os participantes.
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold">Classificação Indicativa</label>
              <div className="mb-3">
                <select
                  className="form-select"
                  value={ageRating}
                  onChange={(e) => setAgeRating(e.target.value as AgeRating)}
                  aria-label="Classificação indicativa"
                >
                  <option value="L">L - Livre para todos os públicos</option>
                  <option value="10">10 anos - Não recomendado para menores de 10 anos</option>
                  <option value="12">12 anos - Não recomendado para menores de 12 anos</option>
                  <option value="14">14 anos - Não recomendado para menores de 14 anos</option>
                  <option value="16">16 anos - Não recomendado para menores de 16 anos</option>
                  <option value="18">18 anos - Não recomendado para menores de 18 anos</option>
                </select>
              </div>
              {ageRating !== "L" && (
                <div className="mb-3">
                  <label className="form-label small">Motivo da Classificação (Opcional)</label>
                  <input
                    className="form-control"
                    type="text"
                    value={ageRatingReason}
                    onChange={(e) => setAgeRatingReason(e.target.value)}
                    placeholder="Ex: Open Bar, Linguagem Imprópria, Conteúdo Sensível"
                    maxLength={100}
                  />
                  <div className="form-text">
                    <i className="fas fa-info-circle me-1"></i>
                    Informe o motivo que será exibido aos usuários (ex: "Open Bar", "Linguagem Imprópria")
                  </div>
                </div>
              )}
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold">Imagem do Evento</label>
              <div className="image-upload-area">
                {imageUrl ? (
                  <div className="image-preview">
                    <Image src={imageUrl} alt="Preview" className="preview-image" width={400} height={300} unoptimized />
                    <div className="image-actions">
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={handlePickImage}>
                        <i className="fas fa-edit me-1"></i>Alterar
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setImageUrl("")}>
                        <i className="fas fa-trash me-1"></i>Remover
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="upload-placeholder" onClick={handlePickImage}>
                    <i className="fas fa-cloud-upload-alt fa-3x mb-3"></i>
                    <h6>Arraste e solte uma imagem aqui</h6>
                    <p className="text-muted">ou clique para selecionar</p>
                    <div className="upload-info">
                      <small className="text-muted">
                        <i className="fas fa-info-circle me-1"></i>
                        Recomendado: 1200x600px
                      </small>
                    </div>
                  </div>
                )}
                <input 
                  id="event-image-file" 
                  type="file" 
                  accept="image/jpeg,image/png,image/webp" 
                  className="d-none" 
                  onChange={handleFileChange} 
                />
                {uploading && (
                  <div className="upload-progress">
                    <div className="spinner-border spinner-border-sm me-2" role="status"></div>
                    Enviando imagem...
                  </div>
                )}
                {uploadError && (
                  <div className="text-danger small mt-2">
                    <i className="fas fa-exclamation-triangle me-1"></i>
                    {uploadError}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Seção 2: Local e Geocalização */}
        <div className="form-section mb-5">
          <div className="section-header mb-4">
            <h5 className="section-title">📍 Local e Geocalização</h5>
            <p className="section-subtitle">Clareza na localização e uso eficiente do mapa</p>
          </div>
          
          <div className="row g-4">
            <div className="col-12">
              <label className="form-label fw-semibold">Local *</label>
              <input 
                className={`form-control ${fieldErrors.local ? 'is-invalid' : touchedFields.local && local.trim() ? 'is-valid' : ''}`}
                value={local} 
                onChange={(e) => {
                  setLocal(e.target.value);
                  if (fieldErrors.local) {
                    setFieldErrors(prev => {
                      const newErrs = { ...prev };
                      delete newErrs.local;
                      return newErrs;
                    });
                  }
                }}
                onBlur={() => {
                  setTouchedFields(prev => ({ ...prev, local: true }));
                  if (!local || local.trim().length < 3) {
                    setFieldErrors(prev => ({ ...prev, local: "Local deve ter pelo menos 3 caracteres" }));
                  }
                }}
                placeholder="Endereço ou local"
                name="local"
                aria-invalid={!!fieldErrors.local}
                aria-describedby={fieldErrors.local ? 'local-error' : undefined}
              />
              {fieldErrors.local && (
                <div id="local-error" className="invalid-feedback d-block">
                  {fieldErrors.local}
                </div>
              )}
            </div>
            
            <div className="col-12">
              <label className="form-label fw-semibold">Selecione no Mapa</label>
              <div className="map-container">
                <MapPicker
                  onLocationSelect={(loc) => {
                    setLocal(loc.address);
                    setLat(String(loc.lat));
                    setLon(String(loc.lon));
                  }}
                />
              </div>
              <div className="address-status mt-2">
                <div className="status-item">
                  <strong>Endereço:</strong> {local || "—"}
                </div>
                <div className="status-item">
                  <strong>Lat:</strong> {lat || "—"} | <strong>Lon:</strong> {lon || "—"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Seção 3: Logística e Venda */}
        <div className="form-section mb-5">
          <div className="section-header mb-4">
            <h5 className="section-title">🎫 Logística e Venda</h5>
            <p className="section-subtitle">Dados cruciais para a transação e o controle de estoque</p>
          </div>
          
          <div className="row g-4">
            <div className="col-md-3">
              <label className="form-label fw-semibold">Preço *</label>
              <div className="input-group">
                <span className="input-group-text">R$</span>
                <input 
                  type="number" 
                  step="0.01" 
                  className={`form-control ${fieldErrors.preco ? 'is-invalid' : touchedFields.preco && preco ? 'is-valid' : ''}`}
                  value={preco} 
                  onChange={(e) => {
                    setPreco(e.target.value);
                    if (fieldErrors.preco) {
                      setFieldErrors(prev => {
                        const newErrs = { ...prev };
                        delete newErrs.preco;
                        return newErrs;
                      });
                    }
                  }}
                  onBlur={() => {
                    setTouchedFields(prev => ({ ...prev, preco: true }));
                    if (!preco) {
                      setFieldErrors(prev => ({ ...prev, preco: "Preço é obrigatório" }));
                    } else {
                      const price = parseFloat(preco);
                      if (Number.isNaN(price) || price <= 0) {
                        setFieldErrors(prev => ({ ...prev, preco: "Preço deve ser um número maior que zero" }));
                      }
                    }
                  }}
                  placeholder="0.00"
                  name="preco"
                  aria-invalid={!!fieldErrors.preco}
                  aria-describedby={fieldErrors.preco ? 'preco-error' : undefined}
                />
              </div>
              {fieldErrors.preco && (
                <div id="preco-error" className="invalid-feedback d-block">
                  {fieldErrors.preco}
                </div>
              )}
            </div>
            
            <div className="col-md-3">
              <label className="form-label fw-semibold">Data *</label>
              <input 
                type="date" 
                className={`form-control ${fieldErrors.data ? 'is-invalid' : touchedFields.data && data ? 'is-valid' : ''}`}
                value={data} 
                onChange={(e) => {
                  setData(e.target.value);
                  if (fieldErrors.data) {
                    setFieldErrors(prev => {
                      const newErrs = { ...prev };
                      delete newErrs.data;
                      return newErrs;
                    });
                  }
                }}
                onBlur={() => {
                  setTouchedFields(prev => ({ ...prev, data: true }));
                  if (!data) {
                    setFieldErrors(prev => ({ ...prev, data: "Data é obrigatória" }));
                  } else {
                    const eventDate = parseEventDate(data) ?? new Date(NaN);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    if (eventDate < today) {
                      setFieldErrors(prev => ({ ...prev, data: "Data não pode ser no passado" }));
                    }
                  }
                }}
                min={new Date().toISOString().split('T')[0]}
                name="data"
                aria-invalid={!!fieldErrors.data}
                aria-describedby={fieldErrors.data ? 'data-error' : undefined}
              />
              {fieldErrors.data && (
                <div id="data-error" className="invalid-feedback d-block">
                  {fieldErrors.data}
                </div>
              )}
            </div>
            
            <div className="col-md-3">
              <label className="form-label fw-semibold">Tickets *</label>
              <input 
                type="number" 
                className={`form-control ${fieldErrors.tickets ? 'is-invalid' : touchedFields.tickets && tickets ? 'is-valid' : ''}`}
                value={tickets} 
                onChange={(e) => {
                  setTickets(e.target.value);
                  if (fieldErrors.tickets) {
                    setFieldErrors(prev => {
                      const newErrs = { ...prev };
                      delete newErrs.tickets;
                      return newErrs;
                    });
                  }
                }}
                onBlur={() => {
                  setTouchedFields(prev => ({ ...prev, tickets: true }));
                  if (!tickets) {
                    setFieldErrors(prev => ({ ...prev, tickets: "Quantidade de tickets é obrigatória" }));
                  } else {
                    const numTickets = parseInt(tickets, 10);
                    if (Number.isNaN(numTickets) || numTickets <= 0) {
                      setFieldErrors(prev => ({ ...prev, tickets: "Quantidade deve ser um número maior que zero" }));
                    }
                  }
                }}
                placeholder="0"
                name="tickets"
                aria-invalid={!!fieldErrors.tickets}
                aria-describedby={fieldErrors.tickets ? 'tickets-error' : undefined}
              />
              {fieldErrors.tickets && (
                <div id="tickets-error" className="invalid-feedback d-block">
                  {fieldErrors.tickets}
                </div>
              )}
              <div className="form-text">
                <i className="fas fa-info-circle me-1"></i>
                Quantidade de ingressos disponíveis para venda
              </div>
            </div>
            
            <div className="col-md-3">
              <label className="form-label fw-semibold">Capacidade</label>
              <input 
                type="number" 
                className="form-control" 
                value={capacidade} 
                onChange={(e) => setCapacidade(e.target.value)} 
                placeholder="0" 
              />
              <div className="form-text">
                <i className="fas fa-info-circle me-1"></i>
                Limite físico do local
              </div>
            </div>
            
            <div className="col-12">
              <div className="status-toggle">
                <div className="form-check form-switch">
                  <input 
                    className="form-check-input" 
                    type="checkbox" 
                    id="ativo" 
                    checked={ativo} 
                    onChange={(e) => setAtivo(e.target.checked)} 
                  />
                  <label className="form-check-label fw-semibold" htmlFor="ativo">
                    {ativo ? "Evento Ativo (Visível para o público)" : "Evento Inativo (Rascunho)"}
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Seção 4: Tipos de Ingresso (Advanced) */}
        <div className="form-section mb-5">
          <div className="section-header mb-4">
            <h5 className="section-title">🎟️ Configurações Avançadas: Tipos de Ingresso</h5>
            <p className="section-subtitle">Lotes, VIP, Meia-entrada</p>
          </div>
          
          <div className="help-text mb-3">
            <div className="alert alert-info">
              <i className="fas fa-info-circle me-2"></i>
              <strong>Se vazio, usa o preço e tickets gerais.</strong> Esta é uma regra fundamental.
            </div>
          </div>
          
          <div className="ticket-types-table">
            <div className="table-responsive">
              <table className="table table-hover">
                <thead className="table-light">
                  <tr>
                    <th>Nome</th>
                    <th>Preço</th>
                    <th>Tickets</th>
                    <th style={{ width: '100px' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {ticketTypes.map((tt, idx) => (
                    <tr key={tt.id}>
                      <td>
                        <input 
                          className="form-control" 
                          value={tt.label} 
                          onChange={(e) => {
                            const v = e.target.value;
                            setTicketTypes(prev => prev.map((x, i) => i === idx ? { ...x, label: v } : x));
                          }} 
                          placeholder="Ex: Lote 1, VIP, Meia-entrada" 
                        />
                      </td>
                      <td>
                        <input 
                          type="number" 
                          step="0.01" 
                          className="form-control" 
                          value={tt.price} 
                          onChange={(e) => {
                            const v = e.target.value;
                            setTicketTypes(prev => prev.map((x, i) => i === idx ? { ...x, price: v } : x));
                          }} 
                          placeholder={preco || "0.00"} 
                        />
                      </td>
                      <td>
                        <input 
                          type="number" 
                          className="form-control" 
                          value={tt.tickets} 
                          onChange={(e) => {
                            const v = e.target.value;
                            setTicketTypes(prev => prev.map((x, i) => i === idx ? { ...x, tickets: v } : x));
                          }} 
                          placeholder={tickets || "0"} 
                        />
                      </td>
                      <td>
                        <button 
                          type="button" 
                          className="btn btn-sm btn-outline-danger" 
                          onClick={() => {
                            setTicketTypes(prev => prev.filter((_, i) => i !== idx));
                          }}
                          title="Remover tipo de ingresso"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <button 
              type="button" 
              className="btn btn-outline-primary" 
              onClick={() => {
                setTicketTypes(prev => [...prev, { 
                  id: Math.random().toString(36).slice(2), 
                  label: "", 
                  price: "", 
                  tickets: "" 
                }]);
              }}
            >
              <i className="fas fa-plus me-2"></i>Adicionar Tipo de Ingresso
            </button>
          </div>
        </div>

        {/* Ação Final (Rodapé do Formulário) */}
        <div className="form-actions">
          <div className="d-flex gap-3">
            <button 
              className="btn btn-brand btn-lg" 
              type="submit" 
              disabled={saving}
            >
              {saving ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Salvando...
                </>
              ) : (
                <>
                  <i className="fas fa-save me-2"></i>
                  Salvar Evento
                </>
              )}
            </button>
            
            <button 
              type="button" 
              className="btn btn-outline-secondary btn-lg"
              onClick={handleSaveDraft}
              disabled={savingDraft || saving}
            >
              {savingDraft ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Salvando...
                </>
              ) : (
                <>
                  <i className="fas fa-file-alt me-2"></i>
                  Salvar como Rascunho
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}


