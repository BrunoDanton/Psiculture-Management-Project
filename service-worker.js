const NOME_CACHE = 'piscicultura-cache-v5';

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
  './src/storage/programStorage.js',
  './src/pwa/serviceWorker.js',
  './src/ui/dom.js',
  './src/ui/exportUtils.js',
  './src/ui/theme.js',
  './src/ui/formView.js',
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((responseEmCache) => responseEmCache || fetch(event.request))
  );
});
