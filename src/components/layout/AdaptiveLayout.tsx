import { headers } from "next/headers";
import { getDeviceFromHeaders } from "@/utils/device";
import Navbar from "../Navbar";
import { MobileNavbar } from "./MobileNavbar";
import { BottomTabBar } from "./BottomTabBar";

interface AdaptiveLayoutProps {
  children: React.ReactNode;
}

export async function AdaptiveLayout({ children }: AdaptiveLayoutProps) {
  const headersList = await headers();
  const { isMobile } = getDeviceFromHeaders(headersList);

  return (
    <>
      {/* Desktop: Mostra Navbar completa */}
      {!isMobile && <Navbar />}
      
      {/* Mobile: Mostra apenas Logo e Busca no topo (Navbar simplificada) */}
      {isMobile && <MobileNavbar />}
      
      {/* Conteúdo principal */}
      <main 
        className={isMobile ? "mobile-layout" : "desktop-layout"}
        style={{
          paddingBottom: isMobile ? "24px" : "0", // O body já reserva o espaço da barra de baixo
        }}
      >
        {children}
      </main>
      
      {/* Mobile: Bottom Tab Bar */}
      {isMobile && <BottomTabBar />}
    </>
  );
}
