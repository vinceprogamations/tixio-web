import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import "./motion.css";
import { AdaptiveLayout } from "../components/layout/AdaptiveLayout";
import { ToastProvider } from "../components/Toast";
import BackToTop from "../components/BackToTop";
import { OfflineNotice } from "../components/OfflineNotice";
import { ErrorBoundary } from "../components/ErrorBoundary";
import WebVitals from "../components/WebVitals";
import { PWARegister } from "../components/PWARegister";
import { AccessibilityMenu } from "../components/AccessibilityMenu";
import { PreferencesSync } from "../components/PreferencesSync";
import { Translator } from "../components/Translator";
import { ACCESSIBILITY_SCRIPT } from "../utils/accessibilityOptions";
import { DemoNotice } from "../components/DemoNotice";
import { BootstrapScript } from "../components/BootstrapScript";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "https://tixio.vercel.app"),
  title: {
    default: "Tixio - Plataforma de Eventos e Ingressos",
    template: "%s | Tixio",
  },
  description: "Descubra e compre ingressos para os melhores eventos. Plataforma completa para criação, gerenciamento e venda de ingressos para eventos de todos os tipos.",
  keywords: ["eventos", "ingressos", "tickets", "venda de ingressos", "eventos online", "shows", "festivais", "teatro", "esportes", "cultura"],
  authors: [{ name: "Tixio Team" }],
  creator: "Tixio",
  publisher: "Tixio",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: process.env.NEXT_PUBLIC_BASE_URL || "https://tixio.vercel.app",
    siteName: "Tixio",
    title: "Tixio - Plataforma de Eventos e Ingressos",
    description: "Descubra e compre ingressos para os melhores eventos. Plataforma completa para criação, gerenciamento e venda de ingressos.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tixio - Plataforma de Eventos e Ingressos",
    description: "Descubra e compre ingressos para os melhores eventos.",
  },
  alternates: {
    canonical: "./", // o endereço da própria página, sem os filtros
  },
  category: "Eventos e Entretenimento",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${poppins.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCESSIBILITY_SCRIPT }} />
        <meta name="theme-color" content="#ff7a00" />
        <meta name="color-scheme" content="light" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Tixio Check-in" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body>
        <a href="#main-content" className="tx-skip">Pular para o conteúdo principal</a>
        <PWARegister />
        <PreferencesSync />
        <Translator />
        <ErrorBoundary>
          <ToastProvider>
            <WebVitals />
            <AdaptiveLayout>
              <div id="root">
                <div id="main-content" tabIndex={-1}>
                  {children}
                </div>
              </div>
              {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <DemoNotice />}
            </AdaptiveLayout>
            <OfflineNotice />
            <BackToTop />
            <AccessibilityMenu />
          </ToastProvider>
        </ErrorBoundary>
        <BootstrapScript />
      </body>
    </html>
  );
}
