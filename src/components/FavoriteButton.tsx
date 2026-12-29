"use client";

import React, { useState, useEffect } from "react";
import { doc, getDoc, setDoc, deleteDoc, collection, query, where, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

interface FavoriteButtonProps {
  eventId: string;
  eventName?: string;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export function FavoriteButton({ eventId, eventName, size = "md", showText = false }: FavoriteButtonProps) {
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
      alert("Você precisa estar logado como cliente para favoritar eventos");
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
      alert("Erro ao alterar favorito. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  if (!user || userType === "company") {
    return null; // Não mostra o botão se não estiver logado ou se for empresa
  }

  const sizeClasses = {
    sm: "btn-sm",
    md: "",
    lg: "btn-lg"
  };

  const iconSize = size === "sm" ? "16" : size === "lg" ? "24" : "20";

  return (
    <button
      className={`btn ${isFavorited ? 'btn-warning' : 'btn-outline-warning'} ${sizeClasses[size]} ${loading ? 'disabled' : ''}`}
      onClick={toggleFavorite}
      disabled={loading}
      title={isFavorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
    >
      <svg
        width={iconSize}
        height={iconSize}
        fill={isFavorited ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        className="me-1"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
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

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        const q = query(collection(db, "favorites"), where("userId", "==", user.uid));
        const unsubscribeFavorites = onSnapshot(q, (snap) => {
          const favs = snap.docs.map(doc => ({
            id: doc.id,
            eventId: doc.data().eventId,
            eventName: doc.data().eventName,
            createdAt: doc.data().createdAt?.toDate() || new Date()
          }));
          setFavorites(favs);
          setLoading(false);
        });
        return () => unsubscribeFavorites();
      } else {
        setFavorites([]);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return { favorites, loading };
}
