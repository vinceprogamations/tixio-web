"use client";

import { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { doc, updateDoc, getDoc } from "firebase/firestore";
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
  const [saving, setSaving] = useState<string | null>(null);
  const [totalPoints, setTotalPoints] = useState<number>(user.tixioPoints || 0);
  
  // Atualizar pontos quando user.tixioPoints mudar (via listener)
  useEffect(() => {
    if (user.tixioPoints !== undefined) {
      setTotalPoints(user.tixioPoints);
    }
  }, [user.tixioPoints]);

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

  // Função para adicionar pontos
  const addPoints = async (field: keyof typeof POINTS_REWARDS, points: number) => {
    if (!user.uid) return totalPoints;
    
    try {
      // Usar o estado local atualizado ou o valor do user
      const currentPoints = totalPoints || user.tixioPoints || 0;
      const newTotal = currentPoints + points;
      
      await updateDoc(doc(db, "users", user.uid), {
        tixioPoints: newTotal,
        updatedAt: new Date(),
      });
      
      setTotalPoints(newTotal);
      return newTotal;
    } catch (error) {
      console.error("Erro ao adicionar pontos:", error);
      return totalPoints;
    }
  };

  // Se já estiver completo, mostrar apenas resumo de pontos
  if (progress === 100) {
    return (
      <div className="card border-0 shadow-sm mb-4" style={{ borderTop: "4px solid #28a745" }}>
        <div className="card-body p-4 text-center">
          <h5 className="mb-2">
            <i className="fas fa-trophy me-2" style={{ color: "#ffc107" }}></i>
            Perfil Completo!
          </h5>
          <p className="text-muted mb-3">Você ganhou <strong style={{ color: "#ff7a00", fontSize: "1.2rem" }}>{totalPoints} Tixio Points</strong>!</p>
          <div className="alert alert-info mb-0" style={{ background: "#e7f3ff", border: "1px solid #b3d9ff" }}>
            <small>
              <i className="fas fa-info-circle me-2"></i>
              {totalPoints >= POINTS_FOR_DISCOUNT 
                ? `Você tem pontos suficientes! Troque ${POINTS_FOR_DISCOUNT} pontos por 10% de desconto na próxima compra.`
                : `Continue acumulando! Com ${POINTS_FOR_DISCOUNT} pontos você ganha 10% de desconto.`}
            </small>
          </div>
        </div>
      </div>
    );
  }

  const handleUpdateInterests = async (selectedInterests: string[]) => {
    if (!user.uid) return;
    
    // Para members, verificar auth.currentUser; para guests, permitir sempre
    if (user.status === 'member' && !auth.currentUser) return;

    // Verificar se é a primeira vez preenchendo (para dar pontos)
    const isFirstTime = !user.interests || user.interests.length === 0;
    const hasNewInterests = selectedInterests.length > 0;

    setSaving("interests");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        interests: selectedInterests,
        updatedAt: new Date(),
      });
      setInterests(selectedInterests);
      
      // Adicionar pontos se for a primeira vez
      if (isFirstTime && hasNewInterests) {
        const newTotal = await addPoints('interests', POINTS_REWARDS.interests);
        success(
          `+${POINTS_REWARDS.interests} Tixio Points!`, 
          `Interesses salvos! Total: ${newTotal} pontos. Seu feed será personalizado.`
        );
      } else {
        success("Interesses salvos!", "Seu feed será personalizado");
      }
    } catch (err: any) {
      toastError("Erro ao salvar", err.message || "Tente novamente");
    } finally {
      setSaving(null);
    }
  };

  const handleUpdateCity = async (newCity: string) => {
    if (!user.uid || !newCity.trim()) return;
    
    // Para guests, permitir atualização mesmo sem auth.currentUser
    if (user.status === 'member' && !auth.currentUser) return;

    // Verificar se é a primeira vez preenchendo (para dar pontos)
    const isFirstTime = !user.city;

    setSaving("city");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        city: newCity.trim(),
        updatedAt: new Date(),
      });
      setCity(newCity.trim());
      
      // Adicionar pontos se for a primeira vez
      if (isFirstTime) {
        const newTotal = await addPoints('city', POINTS_REWARDS.city);
        success(
          `+${POINTS_REWARDS.city} Tixio Points!`, 
          `Cidade salva! Total: ${newTotal} pontos. Você receberá notificações de eventos próximos.`
        );
      } else {
        success("Cidade salva!", "Você receberá notificações de eventos próximos");
      }
    } catch (err: any) {
      toastError("Erro ao salvar", err.message || "Tente novamente");
    } finally {
      setSaving(null);
    }
  };

  const handleUpdateBirthdate = async (newBirthdate: string) => {
    if (!user.uid || !newBirthdate) return;
    
    // Para guests, permitir atualização mesmo sem auth.currentUser
    if (user.status === 'member' && !auth.currentUser) return;

    // Verificar se é a primeira vez preenchendo (para dar pontos)
    const isFirstTime = !user.birthDate;

    setSaving("birthdate");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        birthDate: newBirthdate,
        updatedAt: new Date(),
      });
      setBirthdate(newBirthdate);
      
      // Adicionar pontos se for a primeira vez
      if (isFirstTime) {
        const newTotal = await addPoints('birthdate', POINTS_REWARDS.birthdate);
        success(
          `+${POINTS_REWARDS.birthdate} Tixio Points!`, 
          `Data de nascimento salva! Total: ${newTotal} pontos. Você receberá um desconto especial no seu aniversário!`
        );
      } else {
        success("Data de nascimento salva!", "Você receberá um desconto especial no seu aniversário!");
      }
    } catch (err: any) {
      toastError("Erro ao salvar", err.message || "Tente novamente");
    } finally {
      setSaving(null);
    }
  };

  const handleUpdateGender = async (newGender: string) => {
    if (!user.uid || !newGender) return;
    
    // Para guests, permitir atualização mesmo sem auth.currentUser
    if (user.status === 'member' && !auth.currentUser) return;

    // Não dar pontos se escolher "Prefiro não dizer"
    const shouldGivePoints = newGender !== "Prefiro não dizer";
    const isFirstTime = !user.gender;

    setSaving("gender");
    try {
      await updateDoc(doc(db, "users", user.uid), {
        gender: newGender,
        updatedAt: new Date(),
      });
      setGender(newGender);
      
      // Adicionar pontos se for a primeira vez e não escolheu "Prefiro não dizer"
      if (isFirstTime && shouldGivePoints) {
        const newTotal = await addPoints('gender', POINTS_REWARDS.gender);
        success(
          `+${POINTS_REWARDS.gender} Tixio Points!`, 
          `Informação salva! Total: ${newTotal} pontos. Os dados são anônimos e nos ajudam a entender melhor nosso público.`
        );
      } else {
        success("Informação salva!", "Os dados são anônimos e nos ajudam a entender melhor nosso público");
      }
    } catch (err: any) {
      toastError("Erro ao salvar", err.message || "Tente novamente");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="card border-0 shadow-sm mb-4" style={{ borderTop: "4px solid #ff7a00" }}>
      <div className="card-body p-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h5 className="mb-1">
              <i className="fas fa-gift me-2" style={{ color: "#ff7a00" }}></i>
              Completa o teu perfil e ganha Tixio Points!
            </h5>
            <p className="text-muted small mb-0">
              Junta pontos e troca por descontos. (Progresso: {progress}%)
            </p>
          </div>
          {totalPoints > 0 && (
            <div className="text-end">
              <div className="badge bg-warning text-dark" style={{ fontSize: "1rem", padding: "0.5rem 1rem" }}>
                <i className="fas fa-coins me-1"></i>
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
        <div className="progress mb-4" style={{ height: "8px", borderRadius: "10px" }}>
          <div
            className="progress-bar"
            role="progressbar"
            style={{
              width: `${progress}%`,
              background: "linear-gradient(135deg, #ff7a00 0%, #ff9500 100%)",
              transition: "width 0.3s ease",
            }}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          ></div>
        </div>

        {/* Passo 1: Interesses */}
        {!user.interests || user.interests.length === 0 ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fff9e6", border: "1px solid #ffd700" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <i className="fas fa-heart me-2" style={{ color: "#ff7a00" }}></i>
                Quais são os teus gostos?
              </strong>
              <span className="badge bg-warning text-dark">
                <i className="fas fa-coins me-1"></i>
                +{POINTS_REWARDS.interests} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.interests} Pontos por nos dizeres o que curtes. Para o teu feed mostrar apenas o que te interessa.
            </p>
            <div className="d-flex flex-wrap gap-2">
              {PREDEFINED_CATEGORIES.map((cat) => {
                const isSelected = interests.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-sm ${isSelected ? "btn-warning" : "btn-outline-secondary"}`}
                    onClick={() => {
                      const newInterests = isSelected
                        ? interests.filter((i) => i !== cat)
                        : [...interests, cat];
                      handleUpdateInterests(newInterests);
                    }}
                    disabled={saving === "interests"}
                    style={{ borderRadius: "20px" }}
                  >
                    {cat}
                    {isSelected && <i className="fas fa-check ms-2"></i>}
                  </button>
                );
              })}
            </div>
            {saving === "interests" && (
              <div className="mt-2">
                <span className="spinner-border spinner-border-sm me-2"></span>
                <small className="text-muted">Salvando...</small>
              </div>
            )}
          </div>
        ) : null}

        {/* Passo 2: Cidade */}
        {!user.city ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fff9e6", border: "1px solid #ffd700" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <i className="fas fa-map-marker-alt me-2" style={{ color: "#ff7a00" }}></i>
                Qual a tua cidade?
              </strong>
              <span className="badge bg-warning text-dark">
                <i className="fas fa-coins me-1"></i>
                +{POINTS_REWARDS.city} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.city} Pontos para sabermos onde te recomendar eventos. Para te notificarmos primeiro sobre eventos perto de ti.
            </p>
            <div className="input-group">
              <input
                type="text"
                className="form-control"
                placeholder="Ex: Criciúma, SC"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onBlur={() => {
                  if (city.trim() && city.trim() !== user.city) {
                    handleUpdateCity(city);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && city.trim()) {
                    handleUpdateCity(city);
                  }
                }}
                disabled={saving === "city"}
              />
              {saving === "city" && (
                <span className="input-group-text">
                  <span className="spinner-border spinner-border-sm"></span>
                </span>
              )}
            </div>
          </div>
        ) : null}

        {/* Passo 3: Data de Nascimento */}
        {!user.birthDate ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fff9e6", border: "1px solid #ffd700" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <i className="fas fa-birthday-cake me-2" style={{ color: "#ff7a00" }}></i>
                Quando é o teu aniversário?
              </strong>
              <span className="badge bg-warning text-dark">
                <i className="fas fa-coins me-1"></i>
                +{POINTS_REWARDS.birthdate} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.birthdate} Pontos. Para te enviarmos um desconto especial nesse dia!
            </p>
            <div className="input-group">
              <input
                type="date"
                className="form-control"
                value={birthdate}
                onChange={(e) => setBirthdate(e.target.value)}
                onBlur={() => {
                  if (birthdate && birthdate !== user.birthDate) {
                    handleUpdateBirthdate(birthdate);
                  }
                }}
                disabled={saving === "birthdate"}
                max={new Date().toISOString().split("T")[0]}
              />
              {saving === "birthdate" && (
                <span className="input-group-text">
                  <span className="spinner-border spinner-border-sm"></span>
                </span>
              )}
            </div>
          </div>
        ) : null}

        {/* Passo 4: Gênero */}
        {!user.gender ? (
          <div className="profile-step mb-4 p-3 rounded" style={{ background: "#fff9e6", border: "1px solid #ffd700" }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <strong className="d-block">
                <i className="fas fa-user me-2" style={{ color: "#ff7a00" }}></i>
                Como te identificas?
              </strong>
              <span className="badge bg-warning text-dark">
                <i className="fas fa-coins me-1"></i>
                +{POINTS_REWARDS.gender} Pontos
              </span>
            </div>
            <p className="text-muted small mb-3">
              +{POINTS_REWARDS.gender} Pontos (Estes dados são anónimos e ajudam-nos a entender o público).
            </p>
            <select
              className="form-select"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                if (e.target.value) {
                  handleUpdateGender(e.target.value);
                }
              }}
              disabled={saving === "gender"}
            >
              <option value="">Selecione uma opção</option>
              <option value="Prefiro não dizer">Prefiro não dizer</option>
              <option value="Masculino">Masculino</option>
              <option value="Feminino">Feminino</option>
              <option value="Outro">Outro</option>
            </select>
            {saving === "gender" && (
              <div className="mt-2">
                <span className="spinner-border spinner-border-sm me-2"></span>
                <small className="text-muted">Salvando...</small>
              </div>
            )}
          </div>
        ) : null}

        {/* Informação sobre troca de pontos */}
        {totalPoints > 0 && (
          <div className="mt-4 p-3 rounded" style={{ background: "#e7f3ff", border: "1px solid #b3d9ff" }}>
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <strong className="d-block mb-1" style={{ color: "#0056b3" }}>
                  <i className="fas fa-info-circle me-2"></i>
                  Sistema de Pontos Tixio
                </strong>
                <small className="text-muted">
                  {totalPoints >= POINTS_FOR_DISCOUNT 
                    ? `🎉 Parabéns! Você tem pontos suficientes para trocar por 10% de desconto na próxima compra!`
                    : `Continue completando o perfil! Faltam ${POINTS_FOR_DISCOUNT - totalPoints} pontos para ganhar 10% de desconto.`}
                </small>
              </div>
              <div className="text-end">
                <div className="h5 mb-0" style={{ color: "#ff7a00" }}>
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

