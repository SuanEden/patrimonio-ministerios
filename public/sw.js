// Abre o app sem internet. Só guarda arquivos do próprio app; nunca dados do Supabase.
const V = 'ministerios-v1'
const RAIZ = new URL('./', self.registration.scope).href

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()),
))
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET') return
  const u = new URL(r.url)
  if (u.origin !== self.location.origin) return
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r.url, { cache: 'no-cache' }).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(RAIZ, c)); return res })
      .catch(() => caches.match(RAIZ).then(m => m || Response.error())))
    return
  }
  if (u.pathname.includes('/assets/') || /\.(svg|webmanifest)$/.test(u.pathname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res })))
  }
})

// Avisos no celular.
self.addEventListener('push', e => {
  let d = {}
  try { d = e.data.json() } catch { /* sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Ministérios', { body: d.corpo || '', icon: RAIZ + 'icone-192.png' }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const aberta = cs.find(c => c.url.startsWith(RAIZ))
    return aberta ? aberta.focus() : self.clients.openWindow(RAIZ)
  }))
})
