/** Trạng thái tập ngoại tuyến và cập nhật bản mới. Không dùng navigator.onLine để kết luận. */
export interface OfflineState {
  k: 'khong-ho-tro' | 'dang-tai' | 'san-sang' | 'thieu';
  bytes: number; missing: string[];
  /** Có bản mới đã tải đủ, đang chờ người dùng đồng ý */
  update: boolean;
  /** Tab khác vừa đổi sang bản mới; trang này nên tải lại khi rảnh */
  stale: boolean;
}
let state: OfflineState = { k: 'dang-tai', bytes: 0, missing: [], update: false, stale: false };
const subs = new Set<() => void>();
const set = (p: Partial<OfflineState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const offline = { get: () => state, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; } };

const ON = import.meta.env.PROD && import.meta.env.MODE !== 'single' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext;
let reg: ServiceWorkerRegistration | null = null, accepted = false, failed: string[] = [];

function ask<T>(w: ServiceWorker, m: unknown, ms = 20_000): Promise<T> {
  return new Promise((ok, no) => { const c = new MessageChannel(), t = setTimeout(() => no(new Error('hết giờ')), ms); c.port1.onmessage = (e) => { clearTimeout(t); ok(e.data as T); }; w.postMessage(m, [c.port2]); });
}
async function verify(sua = false) {
  const w = navigator.serviceWorker.controller; if (!w) return;
  try { const r = await ask<{ missing: string[]; bytes: number }>(w, { k: 'kiem-tra', sua }, sua ? 120_000 : 20_000); set(r.missing.length ? { k: 'thieu', missing: r.missing, bytes: r.bytes } : { k: 'san-sang', missing: [], bytes: r.bytes }); }
  catch { set({ k: 'thieu', missing: [] }); }
}
function watch(r: ServiceWorkerRegistration) {
  const seen = (w: ServiceWorker | null) => {
    if (!w) return;
    const step = () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) set({ update: true });
      // Lần đầu mà tải hỏng: nói rõ thiếu gì. Đã có bản cũ thì bản cũ vẫn dùng tốt, không cần báo lỗi.
      if (w.state === 'redundant' && !navigator.serviceWorker.controller) set({ k: 'thieu', missing: failed });
    };
    step(); w.addEventListener('statechange', step);
  };
  seen(r.installing); seen(r.waiting); r.addEventListener('updatefound', () => { failed = []; seen(r.installing); });
}
export async function startOffline() {
  if (!ON) { set({ k: 'khong-ho-tro' }); return; }
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e) => { const m = e.data as { k?: string; url?: string }; if (m?.k !== 'thieu' || !m.url) return; failed = [...failed, m.url]; if (state.k === 'thieu') set({ missing: failed }); });
  let had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (accepted) { location.reload(); return; } if (had) set({ stale: true, update: false }); had = true; void verify(); });
  try { reg = await sw.register(new URL('sw.js', document.baseURI), { updateViaCache: 'none' }); watch(reg); if (sw.controller) void verify(); }
  catch { if (sw.controller) void verify(); else set({ k: 'thieu', missing: failed }); }
  // Tìm bản mới khi quay lại trang, tối đa mỗi giờ một lần
  let last = Date.now();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 3_600_000) { last = Date.now(); void checkUpdate(); } });
}
export const checkUpdate = () => reg?.update().then(() => undefined, () => undefined);
/** Tải nốt phần còn thiếu của bộ ứng dụng. */
export async function retryOffline() {
  if (!ON) return; failed = []; set({ k: 'dang-tai', missing: [] });
  if (navigator.serviceWorker.controller) { await verify(true); void checkUpdate(); return; }
  try { reg = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI), { updateViaCache: 'none' }); watch(reg); } catch { set({ k: 'thieu', missing: failed }); }
}
/** Xóa bộ ứng dụng đã lưu rồi tải lại từ đầu. Bài riêng nằm ở IndexedDB nên còn nguyên. */
export async function refreshApp(): Promise<string | null> {
  if (!ON) { location.reload(); return null; }
  try { const r = await fetch(new URL('sw.js', document.baseURI), { cache: 'no-store' }); if (!r.ok) throw new Error(); } catch { return 'Cần có mạng để tải lại bộ ứng dụng. Bản đang dùng vẫn giữ nguyên.'; }
  if (await otherBusy()) return 'Một tab khác đang tập. Hãy dừng ở tab đó trước.';
  await reg?.unregister(); for (const k of await caches.keys()) if (k.startsWith('workbox-precache') && k.endsWith(new URL('./', document.baseURI).href) || k === 'demkiano-giong') await caches.delete(k);
  location.reload(); return null;
}

// --- Không đổi bản khi tab khác đang tập ---
let busy = false;
const chan = ON && 'BroadcastChannel' in window ? new BroadcastChannel('demkiano') : null;
if (chan) chan.onmessage = (e) => { if ((e.data as string) === 'ai-dang-tap' && busy) chan.postMessage('dang-tap'); };
export const setBusy = (b: boolean) => { busy = b; };
/** Tab đang tập có thể trả lời chậm khi máy bận, nên chờ đủ lâu rồi mới coi là không có ai. */
async function otherBusy(): Promise<boolean> {
  if (!chan) return false;
  return new Promise((ok) => { const c = new BroadcastChannel('demkiano'), t = setTimeout(() => { c.close(); ok(false); }, 1500); c.onmessage = (e) => { if ((e.data as string) === 'dang-tap') { clearTimeout(t); c.close(); ok(true); } }; c.postMessage('ai-dang-tap'); });
}
/** Trả về lời giải thích nếu chưa đổi bản được. */
export async function applyUpdate(): Promise<string | null> {
  if (state.stale) { location.reload(); return null; }
  if (await otherBusy()) return 'Một tab khác đang tập. Hãy dừng ở tab đó rồi bấm Cập nhật.';
  const w = reg?.waiting; if (!w) { set({ update: false }); return null; }
  accepted = true; w.postMessage({ k: 'doi-ban' }); return null;
}
/** Tệp này có dùng được khi mất mạng không. */
export async function hasOffline(url: string): Promise<boolean> {
  if (url.startsWith('data:')) return true;
  try { return 'caches' in window && !!(await caches.match(new URL(url, document.baseURI).href, { ignoreSearch: true })); } catch { return false; }
}

// --- Cài lên màn hình chính ---
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallEvent | null = null;
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; subs.forEach((f) => f()); });
export const install = {
  standalone: () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  canPrompt: () => !!deferred,
  prompt: async () => { const d = deferred; deferred = null; await d?.prompt(); subs.forEach((f) => f()); },
};
