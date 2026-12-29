"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import { User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { LogoutConfirmModal } from "@/components/ui/LogoutConfirmModal";
import styles from "./BottomTabBar.module.css";

export function BottomTabBar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [userType, setUserType] = useState<"person" | "company" | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      setUser(user);
      if (user) {
        try {
          const ref = doc(db, "users", user.uid);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const data = snap.data();
            setUserType(data.type ?? null);
          } else {
            setUserType(null);
          }
        } catch {
          setUserType(null);
        }
      } else {
        setUserType(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Tabs adaptadas: empresas não veem "Ingressos"
  const tabs = [
    {
      href: "/",
      label: "Início",
      icon: "fa-home",
      active: pathname === "/",
      show: true,
    },
    {
      href: "/evento",
      label: "Buscar",
      icon: "fa-search",
      active: pathname?.startsWith("/evento") && pathname !== "/evento",
      show: true,
    },
    {
      href: "/usuario",
      label: "Ingressos",
      icon: "fa-ticket-alt",
      active: pathname?.startsWith("/usuario") || pathname?.startsWith("/compra-aprovada"),
      show: userType !== "company", // Empresas não veem ingressos
    },
    {
      href: userType === "company" ? "/dashboard/perfil" : "/usuario",
      label: "Perfil",
      icon: "fa-user",
      active: userType === "company" 
        ? (pathname?.startsWith("/dashboard/perfil") || pathname?.startsWith("/configuracoes"))
        : (pathname?.startsWith("/usuario") || pathname?.startsWith("/configuracoes")),
      show: true,
    },
    {
      href: "/configuracoes",
      label: "Config",
      icon: "fa-cog",
      active: pathname?.startsWith("/configuracoes"),
      show: !!user, // Só mostra se estiver logado
    },
  ].filter((tab) => tab.show);

  return (
    <>
      <nav className={styles.bottomTabBar} role="navigation" aria-label="Navegação principal">
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            href={tab.href}
            className={`${styles.tabItem} ${tab.active ? styles.active : ""}`}
            aria-label={tab.label}
            aria-current={tab.active ? "page" : undefined}
          >
            <i className={`fas ${tab.icon} ${styles.icon}`} aria-hidden="true"></i>
            <span className={styles.label}>{tab.label}</span>
          </Link>
        ))}
      </nav>

      <LogoutConfirmModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} />
    </>
  );
}
