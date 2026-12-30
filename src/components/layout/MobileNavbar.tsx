"use client";

import { Icon } from "@/components/Icon";
import { TixioLogo } from "@/components/TixioLogo";
import Link from "next/link";
import { useState, useEffect } from "react";
import { auth } from "@/lib/firebase";
import { User } from "firebase/auth";
import { LogoutConfirmModal } from "@/components/ui/LogoutConfirmModal";
import styles from "./MobileNavbar.module.css";

/**
 * Navbar minimalista para mobile
 * Mostra apenas: Logo + Busca (se aplicável)
 * O resto da navegação fica no BottomTabBar
 */
export function MobileNavbar() {
  const [user, setUser] = useState<User | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setUser(user);
    });
    return () => unsubscribe();
  }, []);

  return (
    <nav className={styles.mobileNavbar} role="navigation" aria-label="Navegação mobile">
      <div className={styles.container}>
        <Link href="/" className={styles.logo} aria-label="Tixio - Página inicial">
          <TixioLogo size={34} />
        </Link>
        
        <div className={styles.rightActions}>
          {/* Busca rápida */}
          <Link 
            href="/evento" 
            className={styles.searchButton}
            aria-label="Buscar eventos"
          >
            <Icon name="search" />
          </Link>
          
          {/* Botão de Logout (só aparece se estiver logado) */}
          {user && (
            <button
              onClick={() => setShowLogoutModal(true)}
              className={styles.logoutButton}
              aria-label="Sair da conta"
            >
              <Icon name="log-out" />
            </button>
          )}
        </div>
      </div>
      
      <LogoutConfirmModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} />
    </nav>
  );
}

