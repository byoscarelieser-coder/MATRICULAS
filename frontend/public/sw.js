// Service Worker — Contingencia Offline MATRÍCULA CLM 2027
const CACHE_NAME = 'clm-2027-shell-v20';

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll([
        '/',
        '/index.html',
        '/legal.html',
        '/panel.html',
        '/login.html',
        '/recuperar.html',
        '/estudiantes.html',
        '/matriculas.html',
        '/prematriculas.html',
        '/prematricula-ficha.html',
        '/prematricula-dashboard.html',
        '/prematricula-control.html',
        '/prematricula-registro.html',
        '/prematricula-anulaciones.html',
        '/cursos.html',
        '/guia-uso.html',
        '/reportes.html',
        '/auditoria.html',
        '/usuarios.html',
        '/permisos.html',
        '/favicon.png',
        '/manifest.webmanifest',
      ]).catch(() => {})
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Nunca cachear llamadas a la API de Supabase ni Edge Functions
  if (url.hostname.includes('supabase.co')) return;
  if (url.origin !== self.location.origin) return;

  // Network-first con respaldo en caché si se cae el internet
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(cached => cached || caches.match('/index.html')))
  );
});
