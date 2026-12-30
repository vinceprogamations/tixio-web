'use client';

import { useEffect } from 'react';
import { readPreferences } from '@/utils/preferences';

/**
 * Componente para coletar métricas Web Vitals
 * LCP, CLS, INP, FCP, TTFB
 */
export default function WebVitals() {
  useEffect(() => {
    if (typeof window === 'undefined' || !readPreferences().allowDataCollection) return;

    // Verificar se o navegador suporta PerformanceObserver
    if (!('PerformanceObserver' in window)) return;

    // Coletar LCP (Largest Contentful Paint)
    try {
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1] as any;
        
        if (lastEntry) {
          const lcp = lastEntry.renderTime || lastEntry.loadTime;
          console.log('[Web Vitals] LCP:', lcp);
          
          // Enviar para analytics (quando implementado)
          if (typeof window !== 'undefined' && (window as any).gtag) {
            (window as any).gtag('event', 'web_vitals', {
              event_category: 'Web Vitals',
              event_label: 'LCP',
              value: Math.round(lcp),
            });
          }
        }
      });
      
      lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
    } catch (e) {
      // LCP não suportado
    }

    // Coletar CLS (Cumulative Layout Shift)
    try {
      let clsValue = 0;
      let clsEntries: any[] = [];
      
      const clsObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as any[]) {
          if (!entry.hadRecentInput) {
            const firstSessionEntry = clsEntries[0];
            const lastSessionEntry = clsEntries[clsEntries.length - 1];
            
            if (
              !firstSessionEntry ||
              entry.startTime - lastSessionEntry.startTime > 1000 ||
              entry.startTime - firstSessionEntry.startTime > 5000
            ) {
              clsEntries = [entry];
              clsValue = entry.value;
            } else {
              clsEntries.push(entry);
              clsValue += entry.value;
            }
          }
        }
        
        console.log('[Web Vitals] CLS:', clsValue);
        
        // Enviar para analytics (quando implementado)
        if (typeof window !== 'undefined' && (window as any).gtag) {
          (window as any).gtag('event', 'web_vitals', {
            event_category: 'Web Vitals',
            event_label: 'CLS',
            value: Math.round(clsValue * 1000),
          });
        }
      });
      
      clsObserver.observe({ entryTypes: ['layout-shift'] });
    } catch (e) {
      // CLS não suportado
    }

    // Coletar INP (Interaction to Next Paint) - se disponível
    try {
      const inpObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as any[]) {
          const inp = entry.processingStart - entry.startTime;
          console.log('[Web Vitals] INP:', inp);
          
          // Enviar para analytics (quando implementado)
          if (typeof window !== 'undefined' && (window as any).gtag) {
            (window as any).gtag('event', 'web_vitals', {
              event_category: 'Web Vitals',
              event_label: 'INP',
              value: Math.round(inp),
            });
          }
        }
      });
      
      inpObserver.observe({ entryTypes: ['event'] });
    } catch (e) {
      // INP não suportado
    }

    // Coletar FCP (First Contentful Paint)
    try {
      const fcpObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'first-contentful-paint') {
            const fcp = entry.startTime;
            console.log('[Web Vitals] FCP:', fcp);
            
            // Enviar para analytics (quando implementado)
            if (typeof window !== 'undefined' && (window as any).gtag) {
              (window as any).gtag('event', 'web_vitals', {
                event_category: 'Web Vitals',
                event_label: 'FCP',
                value: Math.round(fcp),
              });
            }
          }
        }
      });
      
      fcpObserver.observe({ entryTypes: ['paint'] });
    } catch (e) {
      // FCP não suportado
    }

    // Coletar TTFB (Time to First Byte) via Navigation Timing
    try {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigation) {
        const ttfb = navigation.responseStart - navigation.requestStart;
        console.log('[Web Vitals] TTFB:', ttfb);
        
        // Enviar para analytics (quando implementado)
        if (typeof window !== 'undefined' && (window as any).gtag) {
          (window as any).gtag('event', 'web_vitals', {
            event_category: 'Web Vitals',
            event_label: 'TTFB',
            value: Math.round(ttfb),
          });
        }
      }
    } catch (e) {
      // TTFB não disponível
    }
  }, []);

  return null; // Componente não renderiza nada
}

