/** Thử đọc các trang như nhạc số (1 2 3). Bộ đọc nhỏ, có sẵn trong app, không phải tải mô hình và ảnh không rời máy. */
import type { Gray } from '../../importer/nhacso/anh';
import { pageFit } from '../../importer/nhacso/nhip';
import type { JianpuPage } from '../../importer/nhacso/types';
import { grayOf, type FinalPage } from './pages';

/** Đủ dấu hiệu là nhạc số: nhiều chữ số có vạch nhịp, và các ô chia ra đúng phách chứ không phải số lẫn trong chữ. */
export function numbered(pages: (JianpuPage | null)[]): boolean {
  let nums = 0, ok = 0, all = 0; for (const p of pages) if (p) { nums += p.rows.reduce((s, r) => s + r.nums.length, 0); const f = pageFit(p); ok += f.ok; all += f.all; }
  return nums >= 8 && all >= 2 && ok >= Math.max(2, all * 0.3);
}
/** null: không phải nhạc số. Trang không có nhạc số trả về null tại chỗ của nó. */
export async function readNumbers(pages: FinalPage[], say: (text: string, p: number) => void, signal: AbortSignal): Promise<(JianpuPage | null)[] | null> {
  const w = new Worker(new URL('../../importer/nhacso/doc-so.ts', import.meta.url), { type: 'module' }), stop = () => w.terminate(); signal.addEventListener('abort', stop);
  const one = (g: Gray) => new Promise<JianpuPage | null>((ok, bad) => {
    signal.addEventListener('abort', () => bad(new DOMException('Dừng', 'AbortError')), { once: true });
    w.onmessage = (e: MessageEvent<{ page?: JianpuPage | null; error?: string }>) => (e.data.error ? bad(new Error(e.data.error)) : ok(e.data.page ?? null)); w.onerror = (e) => { e.preventDefault(); bad(new Error('Bộ đọc nhạc số không chạy được.')); };
    w.postMessage(g, [g.d.buffer as ArrayBuffer]);
  });
  try {
    const out: (JianpuPage | null)[] = [];
    for (const [i, p] of pages.entries()) {
      signal.throwIfAborted(); say(i && out.some((x) => x) ? `Đang đọc nhạc số, trang ${i + 1}/${pages.length}` : 'Đang xem trang nhạc', i / pages.length);
      const d = await grayOf(p); out.push(await one({ w: p.w, h: p.h, d: new Uint8Array(d) }));
      // Hai trang đầu không thấy nhạc số thì là bản khuông năm dòng, khỏi thử các trang sau
      if (i === 1 && !numbered(out)) return null;
    }
    return numbered(out) ? out : null;
  } finally { signal.removeEventListener('abort', stop); w.terminate(); }
}
