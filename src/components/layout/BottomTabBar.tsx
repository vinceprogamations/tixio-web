"use client";

import { Icon, type IconName } from "@/components/Icon";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/hooks/useAccount";
import styles from "./BottomTabBar.module.css";

export function BottomTabBar() {
  const pathname = usePathname();
  const { user, type: userType } = useSession();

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

    </>
  );
}
