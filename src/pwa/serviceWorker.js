/**
 * Registro resiliente do Service Worker com atualização imediata de novas versões.
 */
export class ServiceWorkerManager {
  registrar(scriptUrl = './service-worker.js') {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register(scriptUrl)
        .then((registration) => {
          registration.update().catch(() => {});
        })
        .catch((err) => {
          console.warn('Service Worker não registrado:', err);
        });
    });
  }
}
