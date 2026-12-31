"use client";

import { Icon } from "@/components/Icon";
import { useState } from "react";
import { db } from "@/lib/firebase";
import { doc, increment, updateDoc } from "firebase/firestore";
import { useToast } from "./Toast";
import { PREDEFINED_CATEGORIES } from "@/constants";

interface ProfileCompletionCardProps {
  user: {
    uid?: string;
    email?: string;
    name?: string;
    status?: string;
    interests?: string[];
    city?: string;
    birthDate?: string;
    gender?: string;
    tixioPoints?: number;
  };
}

// Sistema de Pontos Tixio
const POINTS_REWARDS = {
  interests: 10,
  city: 20,
  birthdate: 10, // Bônus de aniversário
  gender: 20,
};

const POINTS_FOR_DISCOUNT = 500; // 500 pontos = 10% desconto

export function ProfileCompletionCard({ user }: ProfileCompletionCardProps) {
  const { success, error: toastError } = useToast();
  const [interests, setInterests] = useState<string[]>(user.interests || []);
  const [city, setCity] = useState(user.city || "");
  const [birthdate, setBirthdate] = useState(user.birthDate || "");
  const [gender, setGender] = useState(user.gender || "");
  const [saving, setSaving] = useState<string[]>([]);
  const totalPoints = user.tixioPoints || 0;

  // Calcular progresso (4 campos: interests, city, birthdate, gender)
  const calculateProgress = () => {
    let completed = 0;
    const total = 4;

    if (user.interests && user.interests.length > 0) completed++;
    if (user.city) completed++;
    if (user.birthDate) completed++;
    if (user.gender) completed++;

    return Math.round((completed / total) * 100);
  };

  const progress = calculateProgress();

  // O dado e os pontos vão na mesma gravação: ou valem os dois, ou nenhum
  const save = async (field: keyof typeof POINTS_REWARDS, data: Record<string, unknown>, saved: string, note: string, points = POINTS_REWARDS[field]) => {
    if (!user.uid || saving.includes(field)) return;
    setSaving((fields) => [...fields, field]);
    try {
      await updateDoc(doc(db, "users", user.uid), { ...data, tixioPoints: increment(points), updatedAt: new Date() });
      if (points) success(`+${points} Tixio Points!`, `${saved} Total: ${totalPoints + points} pontos. ${note}`);
      else success(saved, note);
    } catch (err) {
      console.error("Erro ao salvar o perfil:", err);
      toastError("Erro ao salvar", "Verifique sua conexão e tente novamente.");
    }
    setSaving((fields) => fields.filter((item) => item !== field));
  };

  const saveCity = () => {
    if (city.trim()) save("city", { city: city.trim() }, "Cidade salva!", "Você receberá notificações de eventos próximos.");
  };

  // Se já estiver completo, mostrar apenas resumo de pontos
  if (progress === 100) {
    return (
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4 text-center">
          <h2 className="h5 mb-2">
            <Icon name="trophy" className="me-2" />
            Perfil completo
          </h2>
          <p className="text-muted mb-3">Você ganhou <strong style={{ color: "var(--brand-text)", fontSize: "1.2rem" }}>{totalPoints} Tixio Points</strong>!</p>
          <div className="alert alert-info mb-0" style={{ background: "var(--brand-soft)", border: "1px solid var(--line)" }}>
            <small>
              <Icon name="info" className="me-2" />
              {totalPoints >= POINTS_FOR_DISCOUNT 
                ? `Você tem pontos suficientes! Troque ${POINTS_FOR_DISCOUNT} pontos por 10% de desconto na próxima compra.`
                : `Continue acumulando! Com ${POINTS_FOR_DISCOUNT} pontos você ganha 10% de desconto.`}
            </small>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card border-0 shadow-sm mb-4" >
      <div className="card-body p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h2 className="h5 mb-1">
              <Icon name="gift" className="me-2" />
              Complete seu perfil e ganhe Tixio Points!
            </h2>
            <p className="text-muted small mb-0">
              Junte pontos e troque por descontos. (Progresso: {progress}%)
            </p>
          </div>
          {totalPoints > 0 && (
            <div className="text-end">
              <div className="badge bg-warning text-dark" style={{ fontSize: "1rem", padding: "0.5rem 1rem" }}>
                <Icon name="coins" className="me-1" />
                {totalPoints} Pontos
              </div>
              <div className="small text-muted mt-1">
                {POINTS_FOR_DISCOUNT - totalPoints > 0 
                  ? `${POINTS_FOR_DISCOUNT - totalPoints} para 10% desconto`
                  : "Pronto para trocar!"}
              </div>
            </div>
          )}
        </div>

        {/* Barra de Progresso */}
        <div className="progress mb-4" style={{ height: "8px", borderRadius: "8px" }}>
          <div
            className="progress-bar"
            role="progressbar"
            aria-label="Perfil preenchido"
            style={{
              width: `${progress}%`,
              background: "var(--action)",
              transition: "width 0.3s ease",
            }}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          ></div>
        </div>

        {/* Passo 1: Interesses */}
        {!user.interests || user.interests.length === 0 ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fffcf8", border: "1px solid var(--line)" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <Icon name="heart" className="me-2" />
                Do que você gosta?
              </strong>
              <span className="badge bg-warning text-dark">
                <Icon name="coins" className="me-1" />
                +{POINTS_REWARDS.interests} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.interests} pontos por contar o que você curte. Assim mostramos só o que interessa a você.
            </p>
            <div className="d-flex flex-wrap gap-2">
              {PREDEFINED_CATEGORIES.map((cat) => {
                const isSelected = interests.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-sm ${isSelected ? "btn-warning" : "btn-outline-secondary"}`}
                    aria-pressed={isSelected}
                    onClick={() => setInterests(isSelected ? interests.filter((i) => i !== cat) : [...interests, cat])}
                    disabled={saving.includes("interests")}
                    style={{ borderRadius: "16px" }}
                  >
                    {cat}
                    {isSelected && <Icon name="check" className="ms-2" />}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn btn-brand mt-3"
              disabled={interests.length === 0 || saving.includes("interests")}
              onClick={() => save("interests", { interests }, "Interesses salvos!", "Seu feed será personalizado.")}
            >
              {saving.includes("interests") ? "Salvando..." : "Salvar interesses"}
            </button>
          </div>
        ) : null}

        {/* Passo 2: Cidade */}
        {!user.city ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fffcf8", border: "1px solid var(--line)" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <Icon name="map-pin" className="me-2" />
                Qual é a sua cidade?
              </strong>
              <span className="badge bg-warning text-dark">
                <Icon name="coins" className="me-1" />
                +{POINTS_REWARDS.city} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.city} pontos para recomendarmos eventos perto de você.
            </p>
            <div className="input-group">
              <input
                type="text"
                className="form-control"
                aria-label="Qual é a sua cidade?"
                placeholder="Ex: Criciúma, SC"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onBlur={saveCity}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveCity();
                }}
                disabled={saving.includes("city")}
              />
              {saving.includes("city") && (
                <span className="input-group-text">
                  <span className="spinner-border spinner-border-sm"></span>
                </span>
              )}
            </div>
          </div>
        ) : null}

        {/* Passo 3: Data de Nascimento */}
        {!user.birthDate ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fffcf8", border: "1px solid var(--line)" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <Icon name="cake" className="me-2" />
                Quando é o seu aniversário?
              </strong>
              <span className="badge bg-warning text-dark">
                <Icon name="coins" className="me-1" />
                +{POINTS_REWARDS.birthdate} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.birthdate} pontos e um desconto especial no seu dia!
            </p>
            <div className="input-group">
              <input
                type="date"
                aria-label="Quando é o seu aniversário?"
                className="form-control"
                value={birthdate}
                onChange={(e) => setBirthdate(e.target.value)}
                onBlur={() => {
                  if (birthdate) save("birthdate", { birthDate: birthdate }, "Data de nascimento salva!", "Você receberá um desconto especial no seu aniversário!");
                }}
                disabled={saving.includes("birthdate")}
                max={new Date().toLocaleDateString("sv-SE")}
              />
              {saving.includes("birthdate") && (
                <span className="input-group-text">
                  <span className="spinner-border spinner-border-sm"></span>
                </span>
              )}
            </div>
          </div>
        ) : null}

        {/* Passo 4: Gênero */}
        {!user.gender ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fffcf8", border: "1px solid var(--line)" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <Icon name="user" className="me-2" />
                Como você se identifica?
              </strong>
              <span className="badge bg-warning text-dark">
                <Icon name="coins" className="me-1" />
                +{POINTS_REWARDS.gender} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.gender} pontos. Ajuda a entender o público dos eventos.
            </p>
            <select
              className="form-select"
              aria-label="Como você se identifica?"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                if (e.target.value) {
                  save("gender", { gender: e.target.value }, "Informação salva!", "Os dados são anônimos e nos ajudam a entender melhor nosso público.", e.target.value === "Prefiro não dizer" ? 0 : POINTS_REWARDS.gender);
                }
              }}
              disabled={saving.includes("gender")}
            >
              <option value="">Selecione uma opção</option>
              <option value="Prefiro não dizer">Prefiro não dizer</option>
              <option value="Masculino">Masculino</option>
              <option value="Feminino">Feminino</option>
              <option value="Outro">Outro</option>
            </select>
            {saving.includes("gender") && (
              <div className="mt-2">
                <span className="spinner-border spinner-border-sm me-2"></span>
                <small className="text-muted">Salvando...</small>
              </div>
            )}
          </div>
        ) : null}

        {/* Informação sobre troca de pontos */}
        {totalPoints > 0 && (
          <div className="mt-4 p-3 rounded" style={{ background: "var(--brand-soft)", border: "1px solid var(--line)" }}>
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <strong className="d-block mb-1" style={{ color: "var(--brand-text)" }}>
                  <Icon name="info" className="me-2" />
                  Sistema de Pontos Tixio
                </strong>
                <small className="text-muted">
                  {totalPoints >= POINTS_FOR_DISCOUNT 
                    ? `Parabéns! Você tem pontos suficientes para trocar por 10% de desconto na próxima compra!`
                    : `Continue completando o perfil! Faltam ${POINTS_FOR_DISCOUNT - totalPoints} pontos para ganhar 10% de desconto.`}
                </small>
              </div>
              <div className="text-end">
                <div className="h5 mb-0" style={{ color: "var(--brand-text)" }}>
                  {totalPoints}
                </div>
                <small className="text-muted">pontos</small>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

