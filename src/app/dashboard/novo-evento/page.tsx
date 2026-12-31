"use client";

import { BackLink } from "@/components/BackLink";
import { Skeleton } from "@/components/Skeleton";
import { categoryIcon } from "@/constants";
import { Icon } from "@/components/Icon";
export const dynamic = 'force-dynamic';

import { brazilDay } from "@/lib/brazil-day";
import { parseEventDate } from "@/utils/dateUtils";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { auth, db } from "@/lib/firebase";
import { authHeader } from "@/lib/auth-header";
import { useOrganizer } from "@/hooks/useAccount";
import { LoadError } from "@/components/LoadError";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import dynamicImport from "next/dynamic";
import { AgeRating } from "@/components/AgeRatingBadge";
import { PREDEFINED_CATEGORIES } from "@/constants";

const MapPicker = dynamicImport(() => import("@/components/MapPicker"), { ssr: false });

export default function NovoEventoPage() {
  const router = useRouter();
  const { status, data: account } = useOrganizer();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [success, setSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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
    
    const badType = ticketTypes.find((tt) => tt.label.trim() && ((tt.price && !(parseFloat(tt.price) > 0)) || (tt.tickets && !(parseInt(tt.tickets, 10) > 0))));
    if (badType) {
      newErrors.ticketTypes = `${badType.label.trim()}: o preço e a quantidade precisam ser maiores que zero`;
    } else if (ticketTypes.some((tt) => tt.label.trim() && parseInt(tt.tickets, 10) > parseInt(tickets, 10))) {
      newErrors.ticketTypes = "Um tipo não pode ter mais ingressos que o total do evento";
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
      element?.scrollIntoView({ block: 'center' });
      if (element instanceof HTMLElement) element.focus({ preventScroll: true });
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
        organizerName: account?.name || auth.currentUser.displayName || "",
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
    } catch (err) {
      console.error("Erro ao criar evento:", err);
      setError("Não foi possível criar o evento. Verifique sua conexão e tente de novo.");
      setSaving(false); // depois do sucesso os botões ficam desligados, para não criar duas vezes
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
        organizerName: account?.name || auth.currentUser.displayName || "",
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
    } catch (err) {
      console.error("Erro ao salvar rascunho:", err);
      setError("Não foi possível salvar o rascunho. Verifique sua conexão e tente de novo.");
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

  if (status === "failed") {
    return <div className="tx-page"><div className="container" style={{ maxWidth: 800 }}><LoadError title="Não conseguimos abrir a criação de evento" /></div></div>;
  }

  if (status === "loading") {
    return (
      <div className="tx-page" aria-busy="true">
        <p role="status" className="visually-hidden">Carregando</p>
        <div className="container d-grid gap-4" style={{ maxWidth: 800 }}>
          <Skeleton width={240} height={36} />
          <Skeleton height={520} style={{ borderRadius: 16 }} />
          <Skeleton height={320} style={{ borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="tx-page">
    <div className="container" style={{ maxWidth: 800 }}>
      <BackLink href="/dashboard">Voltar ao painel</BackLink>
      <h1 className="tx-page-title mb-4">Criar evento</h1>

      {/* Feedback Messages */}
      {error && (
        <div className="alert alert-danger py-3 mb-4" role="alert">
          <Icon name="triangle-alert" className="me-2" />
          {error}
        </div>
      )}
      
      {success && (
        <div className="alert alert-success py-3 mb-4" role="alert">
          <Icon name="circle-check" className="me-2" />
          Evento salvo com sucesso! Redirecionando...
        </div>
      )}

      <form onSubmit={handleCreate} className="event-form">
        {/* Seção 1: Informações Básicas e Identidade */}
        <section className="card p-4 mb-4">
          <h2 className="tx-section-title mb-3"><Icon name="pencil" size={20} />Informações básicas</h2>
          
          <div className="row g-4">
            <div className="col-12">
              <label className="form-label fw-semibold" htmlFor="c-nome-do-evento">Nome do evento</label>
              <input
                id="c-nome-do-evento" 
                className={`form-control ${fieldErrors.eventName ? 'is-invalid' : ''}`}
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
                Limite de 80 caracteres
              </div>
            </div>

            <div className="col-12">
              <span id="rot-categorias" className="form-label fw-semibold d-inline-block">Categorias</span>
              <div role="group" aria-labelledby="rot-categorias" className={`d-flex flex-wrap gap-2 mb-3 ${fieldErrors.categories ? 'border border-danger rounded p-2' : ''}`}>
                {PREDEFINED_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`chip ${selectedCategories.includes(cat) ? 'active' : ''}`}
                    aria-pressed={selectedCategories.includes(cat)}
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
                    }}
                  >
                    <Icon name={categoryIcon(cat)} size={16} />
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
                <label className="form-label fw-semibold" htmlFor="c-categorias-personalizadas">Outras categorias</label>
                <input
                id="c-categorias-personalizadas"
                  className="form-control"
                  placeholder="Ex.: Rock clássico, Startups"
                  value={customCategories}
                  onChange={(e) => setCustomCategories(e.target.value)}
                />
                <div className="form-text">
                  Separe por vírgulas. Escolha ao menos uma categoria.
                </div>
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold" htmlFor="c-descric-a-o">Descrição</label>
              <textarea
                id="c-descric-a-o" 
                className={`form-control ${fieldErrors.descricao ? 'is-invalid' : ''}`}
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
                  if (!descricao || descricao.trim().length < 10) {
                    setFieldErrors(prev => ({ ...prev, descricao: "Descrição deve ter pelo menos 10 caracteres" }));
                  }
                }}
                placeholder="Inclua detalhes do evento, atrações e regras importantes..."
                name="descricao"
                maxLength={5000}
                aria-invalid={!!fieldErrors.descricao}
                aria-describedby={fieldErrors.descricao ? 'descricao-error' : undefined}
              />
              {fieldErrors.descricao && (
                <div id="descricao-error" className="invalid-feedback d-block">
                  {fieldErrors.descricao}
                </div>
              )}
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold" htmlFor="c-instruc-o-es-para-o-ingresso">Instruções no ingresso (opcional)</label>
              <textarea
                id="c-instruc-o-es-para-o-ingresso" 
                className="form-control" 
                rows={3}
                value={instrucoes} 
                onChange={(e) => setInstrucoes(e.target.value)} 
                placeholder="Instruções específicas que aparecerão no ingresso (ex: trazer documento, chegar 30min antes, etc.)"
              />
              <div className="form-text">
                Estas instruções aparecerão no PDF do ingresso para orientar os participantes.
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold" htmlFor="c-classificac-a-o-indicativa">Classificação indicativa</label>
              <div className="mb-3">
                <select
                id="c-classificac-a-o-indicativa"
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
                  <label className="form-label fw-semibold" htmlFor="c-motivo-da-classificac-a-o-opcional">Motivo da classificação (opcional)</label>
                  <input
                id="c-motivo-da-classificac-a-o-opcional"
                    className="form-control"
                    type="text"
                    value={ageRatingReason}
                    onChange={(e) => setAgeRatingReason(e.target.value)}
                    placeholder="Ex: Open Bar, Linguagem Imprópria, Conteúdo Sensível"
                    maxLength={100}
                  />
                  <div className="form-text">
                    Informe o motivo que será exibido aos usuários (ex.: Open Bar, Linguagem Imprópria)
                  </div>
                </div>
              )}
            </div>

            <div className="col-12">
              <span id="rot-imagem" className="form-label fw-semibold d-inline-block">Imagem</span>
              <div role="group" aria-labelledby="rot-imagem" className="image-upload-area">
                {imageUrl ? (
                  <div className="image-preview">
                    <Image src={imageUrl} alt="Imagem escolhida para o evento" className="w-100 h-auto rounded-3 mb-2" width={800} height={400} unoptimized />
                    <div className="d-flex gap-2">
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={handlePickImage}>
                        <Icon name="pencil" className="me-1" />Alterar
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setImageUrl("")}>
                        <Icon name="trash-2" className="me-1" />Remover
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="tx-upload" onClick={handlePickImage} disabled={uploading}>
                    <Icon name="image-plus" size={32} />
                    <strong>Escolher imagem</strong>
                    <span className="text-muted">JPG, PNG ou WebP, de preferência 1200x600</span>
                  </button>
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
                    <Icon name="triangle-alert" className="me-1" />
                    {uploadError}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Seção 2: Local e Geocalização */}
        <section className="card p-4 mb-4">
          <h2 className="tx-section-title mb-3"><Icon name="map-pin" size={20} />Local</h2>
          <p className="text-muted">Sem mapa, o endereço digitado já basta.</p>
          
          <div className="row g-4">
            <div className="col-12">
              <label className="form-label fw-semibold" htmlFor="c-local">Endereço ou nome do local</label>
              <input
                id="c-local" 
                className={`form-control ${fieldErrors.local ? 'is-invalid' : ''}`}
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
                  if (!local || local.trim().length < 3) {
                    setFieldErrors(prev => ({ ...prev, local: "Local deve ter pelo menos 3 caracteres" }));
                  }
                }}
                placeholder="Ex.: Criciúma, SC - Centro"
                name="local"
                maxLength={300}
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
              <span id="rot-mapa" className="form-label fw-semibold d-inline-block">Marcar no mapa (opcional)</span>
              <div role="group" aria-labelledby="rot-mapa" className="map-container">
                <MapPicker
                  onLocationSelect={(loc) => {
                    setLocal(loc.address.slice(0, 300));
                    setLat(String(loc.lat));
                    setLon(String(loc.lon));
                  }}
                />
              </div>
              {lat && lon && <p className="text-muted small mt-2 mb-0">Ponto marcado no mapa: {local}</p>}
            </div>
          </div>
        </section>

        {/* Seção 3: Logística e Venda */}
        <section className="card p-4 mb-4">
          <h2 className="tx-section-title mb-3"><Icon name="ticket" size={20} />Data, preço e ingressos</h2>
          
          <div className="row g-4">
            <div className="col-sm-6">
              <label className="form-label fw-semibold" htmlFor="c-prec-o">Preço</label>
              <div className="input-group">
                <span className="input-group-text">R$</span>
                <input
                id="c-prec-o" 
                  type="number" 
                  step="0.01" 
                  className={`form-control ${fieldErrors.preco ? 'is-invalid' : ''}`}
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
            
            <div className="col-sm-6">
              <label className="form-label fw-semibold" htmlFor="c-data">Data</label>
              <input
                id="c-data" 
                type="date" 
                className={`form-control ${fieldErrors.data ? 'is-invalid' : ''}`}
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
                min={brazilDay()}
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
            
            <div className="col-sm-6">
              <label className="form-label fw-semibold" htmlFor="c-tickets">Ingressos à venda</label>
              <input
                id="c-tickets" 
                type="number" 
                className={`form-control ${fieldErrors.tickets ? 'is-invalid' : ''}`}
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
                Quantos podem ser comprados
              </div>
            </div>
            
            <div className="col-sm-6">
              <label className="form-label fw-semibold" htmlFor="c-capacidade">Capacidade (opcional)</label>
              <input
                id="c-capacidade" 
                type="number" 
                className="form-control" 
                value={capacidade} 
                onChange={(e) => setCapacidade(e.target.value)} 
                placeholder="0" 
              />
              <div className="form-text">
                Quantas pessoas cabem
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
                    {ativo ? "Ativo: aparece no site" : "Inativo: só você vê"}
                  </label>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Seção 4: Tipos de Ingresso (Advanced) */}
        <section className="card p-4 mb-4">
          <h2 className="tx-section-title mb-3"><Icon name="layers" size={20} />Tipos de ingresso</h2>
          <p className="text-muted">Lotes, VIP, meia-entrada. Sem nenhum tipo, valem o preço e a quantidade acima.</p>
          
          
          <div className="ticket-types-table">
            <div id="ticketTypes" tabIndex={-1}>
              {fieldErrors.ticketTypes && <div className="alert alert-danger" role="alert">{fieldErrors.ticketTypes}</div>}
            </div>
            <div className="table-responsive">
              <table className="table align-middle">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Preço</th>
                    <th>Quantidade</th>
                    <th style={{ width: '100px' }}><span className="visually-hidden">Remover</span></th>
                  </tr>
                </thead>
                <tbody>
                  {ticketTypes.map((tt, idx) => (
                    <tr key={tt.id}>
                      <td>
                        <input 
                          className="form-control" 
                          aria-label="Nome do tipo de ingresso"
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
                          min="0.01"
                          aria-label={`Preço de ${tt.label || "novo tipo"}`}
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
                          min="1"
                          aria-label={`Quantidade de ${tt.label || "novo tipo"}`}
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
                          aria-label="Remover tipo de ingresso"
                        >
                          <Icon name="trash-2" />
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
              <Icon name="plus" className="me-2" />Adicionar tipo
            </button>
          </div>
        </section>

        {/* Ação Final (Rodapé do Formulário) */}
        <div className="form-actions">
          <div className="d-flex gap-3">
            <button 
              className="btn btn-brand btn-lg" 
              type="submit" 
              disabled={saving || savingDraft}
            >
              {saving ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  Salvando...
                </>
              ) : (
                <>
                  <Icon name="save" className="me-2" />
                  Publicar evento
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
                  <Icon name="file-text" className="me-2" />
                  Salvar rascunho
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
    </div>
  );
}
