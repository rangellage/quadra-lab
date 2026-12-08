/* Quadra Lab: guarda a IA (modelo e WASM, ~24 MB) no aparelho para abrir rápido e funcionar com internet fraca.
   Página e scripts: rede primeiro (sempre a versão nova), cache se estiver sem internet. */
const C = 'quadralab-v3';
const HEAVY = /\.(task|wasm)$|vision_bundle\.mjs$|vision_wasm_internal\.js$|\/icons\/|\/lib\//;
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {   /* fontes: guardadas para o app e o PDF ficarem iguais sem internet */
    e.respondWith(caches.open(C).then(async c => { const hit = await c.match(r); if (hit) return hit; const res = await fetch(r); if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }));
    return;
  }
  if (u.origin !== location.origin) return;
  if (HEAVY.test(u.pathname)) {
    e.respondWith(caches.open(C).then(async c => { const hit = await c.match(r); if (hit) return hit; const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; }));
    return;
  }
  e.respondWith(fetch(r).then(res => { if (res.ok) caches.open(C).then(c => c.put(r, res.clone())); return res; }).catch(() => caches.match(r, { ignoreSearch: true })));
});
