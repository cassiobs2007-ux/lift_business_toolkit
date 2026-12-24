/* LIFT installation and offline readiness. No business data is sent anywhere. */
(() => {
  'use strict';
  const update = message => {
    window.liftOfflineStatus = message;
    const node = document.getElementById('lift-pwa-status');
    if (node) node.textContent = message;
  };
  if (!window.isSecureContext || !('serviceWorker' in navigator) || location.protocol === 'file:') {
    update('Offline app installation requires a supported browser and an HTTPS website.');
    return;
  }
  update('Preparing offline access. Stay connected for now.');
  const ready = () => {
    if (navigator.serviceWorker.controller) update('Ready to use offline on this device.');
  };
  navigator.serviceWorker.addEventListener('controllerchange', ready);
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then(registration => {
      const watch = worker => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'redundant' && !navigator.serviceWorker.controller) {
            update('Offline setup did not finish. Reconnect and reload this app.');
          }
        });
      };
      watch(registration.installing);
      registration.addEventListener('updatefound', () => watch(registration.installing));
      ready();
      navigator.serviceWorker.ready.then(ready);
    })
    .catch(() => {
      if (navigator.serviceWorker.controller) ready();
      else update('Offline setup did not finish. Reconnect and reload this app.');
    });
})();
