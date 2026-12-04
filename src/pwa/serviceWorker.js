/**
 * Registro resiliente do Service Worker para modo offline (PWA).
 */
export class ServiceWorkerManager {
  registrar(scriptUrl = './service-worker.js') {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(scriptUrl).catch((err) => {
        console.warn('Service Worker não registrado:', err);
      });
    });
  }
}
