/// <reference lib="webworker" />
import { cacheNames } from 'workbox-core';
import { addPlugins, cleanupOutdatedCaches, getCacheKeyForURL, precacheAndRoute } from 'workbox-precaching';
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] };

/** Bộ ứng dụng lưu trọn theo phiên bản: thiếu một tệp thì bản mới không được cài, bản cũ vẫn chạy. */
const LIST = self.__WB_MANIFEST;
const VOICES = 'demkiano-giong';
const tell = async (m: unknown) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage(m); };
addPlugins([{
  fetchDidFail: async ({ request }) => { await tell({ k: 'thieu', url: request.url }); },
  fetchDidSucceed: async ({ request, response }) => { if (!response.ok) await tell({ k: 'thieu', url: request.url }); return response; },
}]);
precacheAndRoute(LIST, { ignoreURLParametersMatching: [/.*/], directoryIndex: 'index.html', cleanURLs: false });
cleanupOutdatedCaches();

// Giọng tùy chọn và phần đọc ảnh: tải khi được chọn rồi giữ lại. Tên tệp có mã nội dung nên không bao giờ cũ.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !/\/(giong\/[^/]+\.bin|assets\/(ScanFlow|pdf|worker|opencv|ort)[^/]*)$/.test(u.pathname) || getCacheKeyForURL(u.href)) return;
  e.respondWith((async () => {
    const c = await caches.open(VOICES), hit = await c.match(e.request); if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && r.status === 200) e.waitUntil(c.put(e.request, r.clone()).catch(() => undefined));
    return r;
  })());
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => {
  const m = e.data as { k?: string; sua?: boolean } | null, port = e.ports[0];
  if (m?.k === 'doi-ban') e.waitUntil(self.skipWaiting());
  // Đếm lại từng tệp thật sự nằm trong bộ nhớ, không suy ra từ việc "đã cài".
  if (m?.k === 'kiem-tra' && port) e.waitUntil((async () => {
    const missing: string[] = []; let bytes = 0;
    for (const { url, revision } of LIST) {
      const full = new URL(url, self.location.href).href, key = getCacheKeyForURL(full) ?? full; let r = await caches.match(key);
      // Chỉ tự vá tệp có mã nội dung trong tên; tệp khác trên máy chủ có thể đã thuộc bản mới.
      if (!r && m.sua && !revision) try { const n = await fetch(full, { cache: 'reload' }); if (n.ok) { await (await caches.open(cacheNames.precache)).put(key, n.clone()); r = n; } } catch { /* vẫn mất mạng */ }
      if (r?.ok) bytes += (await r.blob()).size; else missing.push(url);
    }
    port.postMessage({ missing, bytes, files: LIST.length });
  })());
});
