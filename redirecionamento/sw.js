// Desliga o app antigo que ficou guardado no aparelho e leva para o endereço novo.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(
  caches.delete('patrimonio-v2')
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(abertas => abertas.forEach(c => c.navigate(c.url))),
))
