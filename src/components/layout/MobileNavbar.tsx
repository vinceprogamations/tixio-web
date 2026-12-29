"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Esconde em rotas específicas (ex: checkout, dashboard complexo)
  const hideNavbarRoutes = ["/dashboard/checkin", "/evento/[id]/checkout"];
  const shouldHide = hideNavbarRoutes.some((route) => pathname?.includes(route));

  if (shouldHide) {
    return null;
  }

  return (
    <nav className={styles.mobileNavbar} role="navigation" aria-label="Navegação mobile">
      <div className={styles.container}>
        <Link href="/" className={styles.logo} aria-label="Tixio - Página inicial">
          <span className={styles.logoText}>Tixio</span>
        </Link>
        
        <div className={styles.rightActions}>
          {/* Busca rápida */}
          <Link 
            href="/evento" 
            className={styles.searchButton}
            aria-label="Buscar eventos"
          >
            <i className="fas fa-search" />
          </Link>
          
          {/* Botão de Logout (só aparece se estiver logado) */}
          {user && (
            <button
              onClick={() => setShowLogoutModal(true)}
              className={styles.logoutButton}
              aria-label="Sair da conta"
            >
              <i className="fas fa-sign-out-alt" />
            </button>
          )}
        </div>
      </div>
      
      <LogoutConfirmModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} />
    </nav>
  );
}

