"use client";

import { useEffect } from "react";

export function PWARegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Registrar Service Worker
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((registration) => {
            console.log('Service Worker registrado com sucesso:', registration.scope);
            
            // Verificar atualizações periodicamente
            setInterval(() => {
              registration.update();
            }, 60000); // A cada minuto
          })
          .catch((error) => {
            console.error('Erro ao registrar Service Worker:', error);
          });
      });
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

