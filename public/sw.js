// Service Worker para PWA - Melhorado para cache de assets críticos
const CACHE_NAME = 'tixio-v3';
const CRITICAL_CACHE = 'tixio-critical-v3';

const urlsToCache = [
  '/',
  '/evento',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/offline.html',
];

// Assets críticos que devem ser cacheados agressivamente (QR codes, PDFs, imagens de eventos)
const criticalAssetsPatterns = [
  /\/api\/tickets\/.*\/qr/, // QR codes de ingressos
  /\/api\/tickets\/.*\/pdf/, // PDFs de ingressos
  /\.(png|jpg|jpeg|webp|avif)$/i, // Imagens
  /\/evento\/.*\/image/, // Imagens de eventos
];

// Instalação
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) => {
        console.log('Cache aberto');
        return cache.addAll(urlsToCache);
      }),
      caches.open(CRITICAL_CACHE).then((cache) => {
        console.log('Cache crítico aberto');
        return cache;
      })
    ])
  );
  // Força ativação imediata do novo service worker
  self.skipWaiting();
});

// Ativação
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME && cacheName !== CRITICAL_CACHE) {
              console.log('Removendo cache antigo:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      }),
      // Assume controle imediato de todas as páginas
      self.clients.claim()
    ])
  );
});

// Verifica se é um asset crítico
function isCriticalAsset(url) {
  return criticalAssetsPatterns.some(pattern => pattern.test(url));
}

// Fetch: Network First para páginas, Cache First para assets críticos
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // API e outros domínios vão direto à rede: podem ter dados pessoais
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  
  // Assets críticos: Cache First (para funcionar offline)
  if (isCriticalAsset(url.pathname)) {
    event.respondWith(
      caches.open(CRITICAL_CACHE).then((cache) => {
        return cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            // Retorna do cache e atualiza em background
            fetch(event.request).then((response) => {
              if (response.ok) {
                cache.put(event.request, response.clone());
              }
            }).catch(() => {}); // Ignora erros de atualização
            return cachedResponse;
          }
          // Se não estiver no cache, busca e cacheia
          return fetch(event.request).then((response) => {
            if (response.ok) {
              cache.put(event.request, response.clone());
            }
            return response;
          }).catch(() => {
            // Se falhar e não tiver no cache, retorna resposta vazia
            return new Response('Asset não disponível offline', { status: 503 });
          });
        });
      })
    );
    return;
  }
  
  // Páginas e outros recursos: Network First, Cache Fallback
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Clonar a resposta
        const responseToCache = response.clone();
        
        // Cachear apenas GET requests bem-sucedidos
        if (event.request.method === 'GET' && response.ok) {
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        
        return response;
      })
      .catch(() => {
        // Se falhar, tentar do cache
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          // Se não tiver no cache, retorna página offline
          if (event.request.mode === 'navigate') {
            return caches.match('/offline.html') || new Response('Offline', { status: 503 });
          }
          return new Response('Recurso não disponível offline', { status: 503 });
        });
      })
  );
});
