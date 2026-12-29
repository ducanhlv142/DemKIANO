/** Đọc bản nhạc ngay trong trình duyệt bằng homr-web, khi trang không chạy từ dịch vụ trên máy tính. Ảnh không rời thiết bị. */
import { createReader, ReadError, type Reader, type ReadResult } from '../../../vendor/homr-web/index.js';
import type { ScanInfo, ScanMeasure } from '../../importer/omr';

interface Models { models: { name: string; bytes: number; parts: string[] }[] }
export interface BrowserOmr { list: Models; /** Số byte còn phải tải */ need: number }
const CACHE = 'demkiano-mo-hinh', MARK = 'demkiano-dang-doc', at = (n: string) => new URL(`doc-nhac/${n}`, document.baseURI).href;
const kept = async () => { try { return await caches.open(CACHE); } catch { return null; } };

/** null: nơi này không kèm mô hình đọc nhạc */
export async function browserOmr(): Promise<BrowserOmr | null> {
  if (!location.protocol.startsWith('http') || typeof WebAssembly === 'undefined') return null;
  const c = await kept(), url = at('danh-sach.json'); let list: Models | null = null;
  try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok && r.headers.get('content-type')?.includes('json')) { await c?.put(url, r.clone()).catch(() => undefined); list = (await r.json()) as Models; } else if (r.status === 404) return null; } catch { /* mất mạng: dùng bản đã giữ */ }
  list ??= ((await (await c?.match(url))?.json()) as Models | undefined) ?? null; if (!list) return null;
  let need = 0; for (const m of list.models) for (const p of m.parts) if (!(await c?.match(at(p)))) { need += m.bytes; break; }
  return { list, need };
}
/** Lần đọc trước làm trang bị tắt giữa chừng, thường vì điện thoại hết bộ nhớ */
export const diedLastTime = () => { try { const d = !!localStorage.getItem(MARK); localStorage.removeItem(MARK); return d; } catch { return false; } };
const mark = (on: boolean) => { try { if (on) localStorage.setItem(MARK, '1'); else localStorage.removeItem(MARK); } catch { /* chế độ riêng tư */ } };

/** Tải trước cho đủ mọi phần. Trình duyệt không cho giữ lại thì giữ tạm trong `held`. */
async function download(list: Models, c: Cache | null, held: Map<string, Blob>, got: (n: number) => void, signal: AbortSignal) {
  for (const m of list.models) for (const p of m.parts) {
    if (await c?.match(at(p))) { got(m.bytes / m.parts.length); continue; }
    const r = await fetch(at(p), { signal }); if (!r.ok) throw new Error('Không tải được bộ đọc bản nhạc. Hãy kiểm tra mạng rồi thử lại.');
    // Ghi thẳng xuống bộ nhớ trang, không gom cả phần trong RAM; bị từ chối thì tải lại để giữ tạm
    try { if (!c) throw new Error('không có Cache'); await c.put(at(p), r); } catch { signal.throwIfAborted(); held.set(p, await (r.bodyUsed ? await fetch(at(p), { signal }) : r).blob()); }
    got(m.bytes / m.parts.length);
  }
}
async function modelBytes(m: Models['models'][number], c: Cache | null, held: Map<string, Blob>) {
  const out = new Uint8Array(m.bytes); let o = 0;
  for (const p of m.parts) {
    const r = held.get(p) ?? (await c?.match(at(p))) ?? (await fetch(at(p)));
    const rd = (r instanceof Blob ? r.stream() : r.body!).getReader();
    for (let x = await rd.read(); !x.done; x = await rd.read()) { if (o + x.value.length > out.length) throw new Error('Bộ đọc bản nhạc tải về bị hỏng. Hãy thử lại.'); out.set(x.value, o); o += x.value.length; }
  }
  return out.buffer;
}
export async function readInBrowser(omr: BrowserOmr, pages: Blob[], say: (text: string, p: number) => void, signal: AbortSignal): Promise<ReadResult> {
  const c = await kept(), total = omr.list.models.reduce((s, m) => s + m.bytes, 0), names = new Set([at('danh-sach.json'), ...omr.list.models.flatMap((m) => m.parts.map(at))]);
  for (const k of (await c?.keys()) ?? []) if (!names.has(k.url)) await c!.delete(k);
  void navigator.storage?.persist?.().catch(() => false);
  let done = 0, reader: Reader | null = null;
  const text = omr.need ? 'Đang tải bộ đọc bản nhạc, chỉ lần đầu' : 'Đang mở bộ đọc bản nhạc'; say(text, 0); mark(true);
  // Điện thoại tự khóa màn hình là việc đọc dừng theo
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const held = new Map<string, Blob>(); await download(omr.list, c, held, (n) => { done += n; say(text, Math.min(1, done / total)); }, signal);
    const read = async (threads?: number) => {
      reader = await createReader({
        // Bản WebGPU tốn thêm khoảng 200 MB bộ nhớ và quá cỡ tệp Cloudflare nhận
        providers: 'wasm', threads,
        // Mở từng mô hình lúc cần rồi bỏ ngay, để hai mô hình lớn không cùng nằm trong bộ nhớ
        lazy: true, loadModel: (m) => modelBytes(omr.list.models.find((x) => x.name === m.name)!, c, held),
        onProgress: (p) => { if (p.step === 'pages') say(p.done < pages.length ? `Đang đọc trang ${p.done + 1}/${pages.length}` : 'Sắp xong', p.done / pages.length); },
      });
      say(`Đang đọc trang 1/${pages.length}`, 0); return await reader.read(pages, { signal });
    };
    try { return await read(); } catch (e) {
      if (!(e instanceof ReadError && e.kind === 'memory')) throw e;
      // Thiếu bộ nhớ: bỏ hẳn lần trước rồi đọc lại bằng một luồng, chậm hơn nhưng nhẹ hơn
      (reader as Reader | null)?.close(); return await read(1);
    }
  } catch (e) {
    if (signal.aborted) throw e;
    if (!(e instanceof ReadError)) throw e instanceof TypeError ? new Error('Mất mạng khi đang tải bộ đọc bản nhạc. Phần đã tải được giữ lại, hãy thử lại.', { cause: e }) : e;
    throw new Error({
      'no-music': 'Không thấy khuông nhạc nào trong ảnh. Hãy chụp thẳng, đủ sáng, thấy rõ dòng kẻ.', unreadable: 'Không mở được ảnh này.', 'too-large': 'Ảnh quá lớn.',
      model: 'Bộ đọc bản nhạc không khởi động được. Hãy tải lại trang rồi thử lại.', memory: 'Máy không đủ bộ nhớ để đọc. Hãy đóng tab và app khác rồi đọc từng trang một.',
    }[e.kind], { cause: e });
  } finally { mark(false); (reader as Reader | null)?.close(); void awake?.release(); }
}
/** homr cho biết mỗi dòng nhạc nằm đâu và bắt đầu từ ô nào, không cho biết chỗ từng ô; nên mỗi ô trỏ tới cả dòng. */
export function linesToInfo(r: Pick<ReadResult, 'layout'>, sizes: { w: number; h: number }[], count: number): { info: ScanInfo; map: (ScanMeasure | null)[] } {
  const info: ScanInfo = { scores: [], systems: [], pagesRead: [], sizes: new Map(sizes.map((s, i) => [i, s])), version: 'homr' }, map: (ScanMeasure | null)[] = Array.from({ length: count }, () => null);
  const lines = r.layout.flatMap((l) => l.lines.map((x) => ({ ...x, page: l.file - 1 }))).filter((l) => sizes[l.page]);
  lines.forEach((l, i) => {
    const { w, h } = sizes[l.page]!, box = { page: l.page, x: l.left * w, y: l.top * h, w: (l.right - l.left) * w, h: (l.bottom - l.top) * h }, system = info.systems.push(box) - 1;
    if (!info.pagesRead.includes(l.page)) info.pagesRead.push(l.page);
    for (let m = l.measure; m < Math.min(count, lines[i + 1]?.measure ?? count); m++) map[m] = { ...box, id: m + 1, system, doubt: null };
  });
  info.scores = [map.filter((m) => m !== null)]; return { info, map };
}
