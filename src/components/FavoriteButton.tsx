"use client";

import React, { useState, useEffect } from "react";
import { doc, getDoc, setDoc, deleteDoc, collection, query, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { listen } from "@/lib/listen";
import { Icon } from "./Icon";
import { useToast } from "./Toast";

interface FavoriteButtonProps {
  eventId: string;
  eventName?: string;
  showText?: boolean;
}

export function FavoriteButton({ eventId, eventName, showText = false }: FavoriteButtonProps) {
  const toast = useToast();
  const [isFavorited, setIsFavorited] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [userType, setUserType] = useState<"person" | "company" | null>(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setUser(user);
      if (user) {
        // Verificar tipo de usuário
        try {
          const userRef = doc(db, "users", user.uid);
          const userSnap = await getDoc(userRef);
          const type = userSnap.exists() ? (userSnap.data() as any).type : null;
          setUserType(type);
          
          // Só verifica favorito se for pessoa (não empresa)
          if (type === "person") {
            await checkFavoriteStatus(user.uid, eventId);
          } else {
            setLoading(false);
          }
        } catch (error) {
          console.error("Erro ao verificar tipo de usuário:", error);
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [eventId]);

  const checkFavoriteStatus = async (userId: string, eventId: string) => {
    try {
      const favoriteRef = doc(db, "favorites", `${userId}_${eventId}`);
      const favoriteSnap = await getDoc(favoriteRef);
      setIsFavorited(favoriteSnap.exists());
    } catch (error) {
      console.error("Erro ao verificar favorito:", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorite = async () => {
    if (!user || userType === "company") {
      return; // Empresas não podem favoritar
    }
    
    if (userType !== "person") {
      toast.info("Entre como cliente", "Favoritos ficam na sua conta de cliente.");
      return;
    }

    setLoading(true);
    try {
      const favoriteRef = doc(db, "favorites", `${user.uid}_${eventId}`);
      
      if (isFavorited) {
        await deleteDoc(favoriteRef);
        setIsFavorited(false);
      } else {
        await setDoc(favoriteRef, {
          userId: user.uid,
          eventId: eventId,
          eventName: eventName || "Evento",
          createdAt: new Date(),
          userEmail: user.email
        });
        setIsFavorited(true);
      }
    } catch (error) {
      console.error("Erro ao alterar favorito:", error);
      toast.error("Não foi possível salvar", "Tente favoritar de novo.");
    } finally {
      setLoading(false);
    }
  };

  if (!user || userType === "company") {
    return null; // Não mostra o botão se não estiver logado ou se for empresa
  }

  const label = isFavorited ? "Remover dos favoritos" : "Adicionar aos favoritos";

  return (
    <button
      type="button"
      className={`btn btn-secondary gap-2 ${showText ? "" : "p-0 rounded-circle"}`}
      style={showText ? undefined : { width: 44, height: 44 }}
      onClick={toggleFavorite}
      disabled={loading}
      aria-pressed={isFavorited}
      aria-label={label}
      title={label}
    >
      <Icon name="heart" size={20} style={isFavorited ? { fill: "var(--action)", color: "var(--action)" } : undefined} />
      {showText && (isFavorited ? "Favoritado" : "Favoritar")}
    </button>
  );
}

// Hook para gerenciar favoritos do usuário
export function useUserFavorites() {
  const [favorites, setFavorites] = useState<Array<{
    id: string;
    eventId: string;
    eventName: string;
    createdAt: Date;
  }>>([]);
  const [loading, setLoading] = useState(true);

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stop = () => {};
    const unsubscribe = auth.onAuthStateChanged((user) => {
      stop();
      if (!user) {
        setFavorites([]);
        setLoading(false);
        return;
      }
      stop = listen(query(collection(db, "favorites"), where("userId", "==", user.uid)), (docs) => {
        setFavorites(docs.map((doc) => ({
          id: doc.id,
          eventId: doc.data().eventId,
          eventName: doc.data().eventName,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        })));
        setFailed(false);
        setLoading(false);
      }, () => setFailed(true));
    });

    return () => {
      stop();
      unsubscribe();
    };
  }, [attempt]);

  const retry = () => {
    setFailed(false);
    setLoading(true);
    setAttempt((n) => n + 1);
  };
  return { favorites, loading, failed, retry };
}
