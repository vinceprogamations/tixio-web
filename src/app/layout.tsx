import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import { AdaptiveLayout } from "../components/layout/AdaptiveLayout";
import { ToastProvider } from "../components/Toast";
import { SkeletonStyles } from "../components/Skeleton";
import BackToTop from "../components/BackToTop";
import { ErrorBoundary } from "../components/ErrorBoundary";
import WebVitals from "../components/WebVitals";
import { PWARegister } from "../components/PWARegister";
import { AccessibilityMenu } from "../components/AccessibilityMenu";
import { DemoNotice } from "../components/DemoNotice";
import { errorTracker } from "../utils/errorTracking";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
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
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Tixio - Plataforma de Eventos",
      }
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tixio - Plataforma de Eventos e Ingressos",
    description: "Descubra e compre ingressos para os melhores eventos.",
    images: ["/og-image.jpg"],
  },
  alternates: {
    canonical: process.env.NEXT_PUBLIC_BASE_URL || "https://tixio.vercel.app",
  },
  category: "Eventos e Entretenimento",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1, // PWA: não permite zoom com pinça
  userScalable: "no", // PWA: app-like feel
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <meta name="theme-color" content="#ff7a00" />
        <meta name="color-scheme" content="light" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Tixio Check-in" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
        <style dangerouslySetInnerHTML={{
          __html: `
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #fff7ef !important;
            }
            * {
              box-sizing: border-box;
            }
          `
        }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <PWARegister />
        <ErrorBoundary>
          <script
            dangerouslySetInnerHTML={{
              __html: `
                // Inicializar error tracking
                if (typeof window !== 'undefined') {
                  window.errorTracker = ${JSON.stringify({
                    init: true,
                    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || null
                  })};
                }
              `
            }}
          />
          <ToastProvider>
            <SkeletonStyles />
            <WebVitals />
            <AdaptiveLayout>
              <div id="root" role="main">
                <div id="main-content">
                  {children}
                </div>
              </div>
              {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <DemoNotice />}
            </AdaptiveLayout>
            <BackToTop />
            <AccessibilityMenu />
          </ToastProvider>
        </ErrorBoundary>
        {/* Skip to main content link for screen readers */}
        <a 
          href="#main-content" 
          className="visually-hidden-focusable"
          style={{
            position: 'absolute',
            top: '-40px',
            left: '6px',
            zIndex: 10000,
            padding: '8px 16px',
            background: '#ff7a00',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '4px'
          }}
        >
          Pular para o conteúdo principal
        </a>
        <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js" defer></script>
      </body>
    </html>
  );
}
