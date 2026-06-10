const NOME_CACHE = 'piscicultura-cache-v2';

const ARQUIVOS_PARA_CACHE = [
    './',
    './ProgramaAlimentar.html',
    './ProgramaAlimentar.css',
    './ProgramaAlimentar.js',
    './manifest.json',
    './pdf-styles.css',
    './ícones/ícone-192.png',
    './ícones/ícone-512.jpg'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(NOME_CACHE)
            .then((cache) => cache.addAll(ARQUIVOS_PARA_CACHE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((nomesCaches) => Promise.all(
                nomesCaches
                    .filter((nome) => nome !== NOME_CACHE)
                    .map((nome) => caches.delete(nome))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request).then((responseEmCache) => {
            return responseEmCache || fetch(event.request);
        })
    );
});
