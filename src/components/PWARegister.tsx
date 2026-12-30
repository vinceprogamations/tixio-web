"use client";

import { useEffect } from "react";

export function PWARegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // O navegador já confere se há versão nova a cada navegação
    const register = () =>
      navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Modo offline indisponível neste navegador:', error));

    if ('serviceWorker' in navigator) {
      // A página costuma terminar de carregar antes deste código rodar
      if (document.readyState === 'complete') register();
      else window.addEventListener('load', register, { once: true });
    }

    // Detectar quando o app pode ser instalado (PWA)
    let deferredPrompt: any;
    
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      
      // Mostrar botão de instalação (opcional)
      const installButton = document.getElementById('pwa-install-button');
      if (installButton) {
        installButton.style.display = 'block';
        installButton.addEventListener('click', async () => {
          if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log('Resultado da instalação:', outcome);
            deferredPrompt = null;
            installButton.style.display = 'none';
          }
        });
      }
    });

    // Detectar quando o app foi instalado
    window.addEventListener('appinstalled', () => {
      console.log('PWA instalado com sucesso!');
      deferredPrompt = null;
    });
  }, []);

  return null;
}

