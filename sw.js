/*
 * FC Pitch Night · service worker
 * Offline app shell, local fonts/icons, and runtime-cached ESPN crests.
 */
'use strict';

const CACHE_VERSION = 'v1.0.3';
const APP_CACHE = `fc-pitch-night-${CACHE_VERSION}`;
const CREST_CACHE = 'fc-pitch-night-crests-v1';
const CREST_CACHE_MAX = 180;
const INDEX_URL = new URL('./index.html', self.location.href).href;

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './teams.js',
  './app.js',
  './manifest.webmanifest',
  './fonts/barlow-condensed-600.woff2',
  './fonts/barlow-condensed-700.woff2',
  './fonts/barlow-condensed-800.woff2',
  './fonts/inter-var.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('fc-pitch-night-') && key !== APP_CACHE && key !== CREST_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function cacheCrest(request, response) {
  try {
    const cache = await caches.open(CREST_CACHE);
    await cache.put(request, response);
    const keys = await cache.keys();
    if (keys.length > CREST_CACHE_MAX) {
      const excess = keys.length - CREST_CACHE_MAX;
      for (let index = 0; index < excess; index += 1) {
        await cache.delete(keys[index]);
      }
    }
  } catch (error) {
    // A failed crest cache write should never break the image request.
  }
}

async function handleNavigation(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(APP_CACHE).then((cache) => cache.put(INDEX_URL, copy)).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = (await caches.match(INDEX_URL)) || (await caches.match('./'));
    if (cached) return cached;
    return new Response(
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FC Pitch Night</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0D0F12;color:#F4F7FA;font-family:system-ui,sans-serif;text-align:center;padding:24px}a{color:#B8FF00}</style></head><body><main><h1>FC Pitch Night</h1><p>You are offline and the app shell has not been cached yet. Reconnect once, then reload.</p></main></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function handleSameOrigin(request) {
  const cache = await caches.open(APP_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);
  if (cached) return cached;
  const response = await network;
  if (response) return response;
  return new Response('Offline', { status: 503, statusText: 'Offline' });
}

async function handleCrest(event, request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && (response.ok || response.type === 'opaque')) {
      event.waitUntil(cacheCrest(request, response.clone()));
    }
    return response;
  } catch (error) {
    return new Response('', { status: 504, statusText: 'Crest unavailable offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(handleSameOrigin(request));
    return;
  }

  if (url.hostname === 'a.espncdn.com' || url.hostname.endsWith('.espncdn.com')) {
    event.respondWith(handleCrest(event, request));
  }
});
