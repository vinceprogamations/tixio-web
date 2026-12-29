/**
 * Hook para detecção de dispositivo no CLIENT-SIDE
 * Use este arquivo em componentes com 'use client'
 * 
 * Este hook detecta o dispositivo usando window.navigator.userAgent
 * e não depende de funções do servidor.
 */
import { useState, useEffect } from 'react';

/**
 * Função síncrona para detectar dispositivo (sem hook)
 * Use quando não puder usar hooks (ex: renderização inicial)
 */
export function getClientDeviceType() {
  if (typeof window === 'undefined') {
    return { isMobile: false, isTablet: false, isDesktop: true };
  }

  const userAgent = window.navigator.userAgent;
  
  const mobilePatterns = [
    /Android/i,
    /webOS/i,
    /iPhone/i,
    /iPad/i,
    /iPod/i,
    /BlackBerry/i,
    /Windows Phone/i,
    /Mobile/i,
  ];

  const tabletPatterns = [
    /iPad/i,
    /Android(?!.*Mobile)/i,
    /Tablet/i,
  ];

  const isMobile = mobilePatterns.some(pattern => pattern.test(userAgent));
  const isTablet = tabletPatterns.some(pattern => pattern.test(userAgent));
  const isDesktop = !isMobile && !isTablet;

  return {
    isMobile: isMobile || isTablet,
    isTablet,
    isDesktop,
  };
}

/**
 * Hook para detecção de dispositivo (com state)
 * Use em componentes React que precisam de reatividade
 */
export function useDeviceType() {
  const [deviceType, setDeviceType] = useState(() => getClientDeviceType());

  useEffect(() => {
    // Atualiza quando o componente monta (caso o userAgent mude)
    setDeviceType(getClientDeviceType());
  }, []);

  return deviceType;
}

