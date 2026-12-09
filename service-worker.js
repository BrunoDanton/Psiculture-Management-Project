const NOME_CACHE = 'piscicultura-cache-v27';

const ARQUIVOS_PARA_CACHE = [
  './',
  './index.html',
  './ProgramaAlimentar.html',
  './manifest.json',
  './styles/theme.css',
  './styles/app.css',
  './styles/dashboard.css',
  './styles/pdf-styles.css',
  './src/app.js',
  './src/domain/formulas.js',
  './src/domain/calculator.js',
  './src/domain/presets.js',
  './src/domain/fieldTracking.js',
  './src/domain/batchFinance.js',
  './src/domain/cashFlow.js',
  './src/domain/sales.js',
  './src/domain/waterQuality.js',
  './src/storage/programStorage.js',
  './src/storage/batchRepository.js',
  './src/pwa/serviceWorker.js',
  './src/ui/dom.js',
  './src/ui/charts.js',
  './src/ui/exportUtils.js',
  './src/ui/theme.js',
  './src/ui/formView.js',
  './src/ui/helpPopover.js',
  './src/ui/collapsibleCards.js',
  './src/ui/fieldView.js',
  './src/ui/financeView.js',
  './src/ui/salesView.js',
  './src/ui/waterQualityView.js',
  './src/ui/reportView.js',
  './src/ui/pdfExporter.js',
  './icons/icon-192.png',
  './icons/icon-512.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(NOME_CACHE)
      .then((cache) => cache.addAll(ARQUIVOS_PARA_CACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomesCaches) =>
        Promise.all(
          nomesCaches
            .filter((nome) => nome !== NOME_CACHE)
            .map((nome) => caches.delete(nome))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Network-First com fallback para cache offline:
// garante que usuários online recebam imediatamente a versão mais recente após deploy.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && event.request.url.startsWith(self.location.origin)) {
          const clone = networkResponse.clone();
          caches.open(NOME_CACHE).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
