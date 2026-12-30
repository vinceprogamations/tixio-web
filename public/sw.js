// Modo offline: a última versão das páginas visitadas continua abrindo sem internet.
const VERSION = 'v5';
const PAGES = `tixio-paginas-${VERSION}`;
const ASSETS = `tixio-arquivos-${VERSION}`;
const START = ['/', '/evento/'];
const FILES = ['/offline.html', '/manifest.json', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const [pages, assets] = await Promise.all([caches.open(PAGES), caches.open(ASSETS)]);
    await assets.addAll(FILES);
    // Guarda as páginas iniciais junto com o CSS e o JS que elas usam
    await Promise.all(START.map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) return;
      await pages.put(path, response.clone());
      const files = new Set((await response.text()).match(/\/_next\/static\/[^"'\\\s)]+/g) || []);
      await Promise.all([...files].map((file) => assets.add(file).catch(() => {})));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== PAGES && name !== ASSETS).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

const save = async (cacheName, key, response) => (await caches.open(cacheName)).put(key, response);

// Arquivos que não mudam de conteúdo: usa o guardado e só busca se faltar
async function cacheFirst(event) {
  const saved = await caches.match(event.request);
  if (saved) return saved;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(save(ASSETS, event.request, response.clone()));
  return response;
}

// Páginas: sempre a versão nova; a guardada só entra sem internet
async function networkFirst(event, pathname) {
  try {
    const response = await fetch(event.request);
    if (response.ok && !response.redirected) event.waitUntil(save(PAGES, pathname, response.clone()));
    return response;
  } catch {
    const withSlash = pathname.endsWith('/') ? pathname : `${pathname}/`;
    return (await caches.match(withSlash)) || (await caches.match('/offline.html')) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // API e outros domínios vão direto à rede: podem ter dados pessoais
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event, url.pathname));
  } else if (/^\/_next\/(static|image)/.test(url.pathname) || /\.(png|jpe?g|webp|avif|svg|ico|woff2)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(event));
  }
});
