"use client";

import { Icon, type IconName } from "@/components/Icon";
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
      icon: "house",
      active: pathname === "/",
      show: true,
    },
    {
      href: "/evento",
      label: "Buscar",
      icon: "search",
      active: pathname?.startsWith("/evento"),
      show: true,
    },
    {
      href: "/usuario",
      label: "Ingressos",
      icon: "ticket",
      active: pathname?.startsWith("/usuario") || pathname?.startsWith("/compra-aprovada"),
      show: !!user && userType !== "company", // Empresas não veem ingressos
    },
    {
      href: "/dashboard",
      label: "Painel",
      icon: "layout-dashboard",
      active: pathname?.startsWith("/dashboard") && !pathname.startsWith("/dashboard/perfil"),
      show: userType === "company",
    },
    {
      href: "/dashboard/perfil",
      label: "Perfil",
      icon: "user",
      active: pathname?.startsWith("/dashboard/perfil"),
      show: userType === "company",
    },
    {
      href: "/login",
      label: "Entrar",
      icon: "log-in",
      active: pathname?.startsWith("/login"),
      show: !user,
    },
    {
      href: "/configuracoes",
      label: "Ajustes",
      icon: "settings",
      active: pathname?.startsWith("/configuracoes"),
      show: !!user, // Só mostra se estiver logado
    },
  ].filter((tab) => tab.show);

  return (
    <>
      <nav className={`${styles.bottomTabBar} tx-tabbar`} role="navigation" aria-label="Navegação principal">
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            href={tab.href}
            className={`${styles.tabItem} ${tab.active ? styles.active : ""}`}
            aria-label={tab.label}
            aria-current={tab.active ? "page" : undefined}
          >
            <Icon name={tab.icon as IconName} size={22} className={styles.icon} />
            <span className={styles.label}>{tab.label}</span>
          </Link>
        ))}
      </nav>

      <LogoutConfirmModal isOpen={showLogoutModal} onClose={() => setShowLogoutModal(false)} />
    </>
  );
}
