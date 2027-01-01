import { restoreInk } from '../../importer/contrast';
import { ImportError } from '../../importer/loadFile';
import { skewOf } from '../../importer/omr';

export interface ScanPage { enhance?: boolean; id: number; name: string; blob: Blob; w: number; h: number; quarter: 0 | 1 | 2 | 3; tilt: number; crop: { l: number; t: number; r: number; b: number } }
export interface FinalPage { blob: Blob; url: string; w: number; h: number }
/** Audiveris từ chối ảnh trên 20 triệu điểm ảnh; Safari trên iPhone không vẽ được khung quá 16,7 triệu. */
const MAX_PIXELS = 16_000_000, MAX_PAGES = 40;
let nextId = 1;
export const FULL = { l: 0, t: 0, r: 1, b: 1 };

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Trình duyệt không xuất được ảnh.'))), 'image/jpeg', 0.93));
function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
/** Trả bộ nhớ của khung vẽ ngay; để Safari tự dọn thì mỗi trang giữ lại vài chục MB. */
const drop = (...cs: HTMLCanvasElement[]) => { for (const c of cs) c.width = c.height = 0; };
const grayPixels = (c: HTMLCanvasElement) => { const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = (d[i * 4]! * 77 + d[i * 4 + 1]! * 150 + d[i * 4 + 2]! * 29) >> 8; return o; };
/** Tạo trang và tự chỉnh nghiêng: Audiveris bỏ mất nhiều ô khi dòng kẻ lệch từ khoảng 3 độ. */
async function page(name: string, c: HTMLCanvasElement): Promise<ScanPage> {
  const k = Math.min(1, 1600 / Math.max(c.width, c.height)), s = canvas(c.width * k, c.height * k), g = s.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height);
  const preview = grayPixels(s);
  const enhance = restoreInk(preview, s.width, s.height);
  const a = skewOf(preview, s.width, s.height);
  const { width: w, height: h } = c, blob = await toBlob(c); drop(c, s);
  return { enhance, id: nextId++, name, blob, w, h, quarter: 0, tilt: Math.abs(a) < 0.3 ? 0 : a, crop: FULL };
}

export async function readPages(file: File, onProgress: (t: string) => void): Promise<ScanPage[]> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...head).startsWith('%PDF')) return readPdf(file, onProgress);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new ImportError(`Không mở được ảnh "${file.name}".`, /\.hei[cf]$/i.test(file.name) ? 'Ảnh HEIC của iPhone cần đổi sang JPG trước.' : 'App đọc được JPG, PNG và PDF.'); }
  const k = Math.min(1, Math.sqrt(MAX_PIXELS / (bmp.width * bmp.height))), c = canvas(bmp.width * k, bmp.height * k), g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return [await page(file.name, c)];
}
async function readPdf(file: File, onProgress: (t: string) => void): Promise<ScanPage[]> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const base = new URL('pdfjs/', document.baseURI).href;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: `${base}wasm/`, cMapUrl: `${base}cmaps/`, cMapPacked: true, standardFontDataUrl: `${base}standard_fonts/` });
  try {
    const doc = await task.promise.catch((e: unknown) => { throw new ImportError(e instanceof Error && e.name === 'PasswordException' ? 'PDF có mật khẩu. Hãy bỏ mật khẩu rồi thử lại.' : 'PDF bị hỏng, không mở được.'); });
    if (doc.numPages > MAX_PAGES) throw new ImportError(`PDF có ${doc.numPages} trang, app nhận tối đa ${MAX_PAGES}.`, 'Hãy tách phần cần tập ra tệp riêng.');
    const out: ScanPage[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      onProgress(`Đang mở trang ${i}/${doc.numPages}`);
      const p = await doc.getPage(i), one = p.getViewport({ scale: 1 });
      const vp = p.getViewport({ scale: Math.min(300 / 72, Math.sqrt(MAX_PIXELS / (one.width * one.height))) }), c = canvas(vp.width, vp.height);
      await p.render({ canvas: c, viewport: vp, background: '#fff' }).promise;
      out.push(await page(doc.numPages > 1 ? `${file.name}, trang ${i}` : file.name, c)); p.cleanup();
    }
    return out;
  } finally { void task.destroy(); }
}
/** Vẽ trang đã xoay (chưa cắt), thu nhỏ tối đa `limit` điểm ảnh mỗi cạnh nếu có. */
export async function drawRotated(p: ScanPage, limit = Infinity): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(p.blob), a = ((p.quarter * 90 + p.tilt) * Math.PI) / 180, s = Math.abs(Math.sin(a)), k = Math.abs(Math.cos(a));
  const W = p.w * k + p.h * s, H = p.w * s + p.h * k, z = Math.min(1, limit / Math.max(W, H)), c = canvas(W * z, H * z), g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
  g.translate(c.width / 2, c.height / 2); g.rotate(a); g.scale(z, z); g.drawImage(bmp, -p.w / 2, -p.h / 2); bmp.close(); return c;
}
export async function finalPage(p: ScanPage): Promise<FinalPage> {
  const full = await drawRotated(p), { l, t, r, b } = p.crop, w = (r - l) * full.width, h = (b - t) * full.height, k = Math.min(1, Math.sqrt(MAX_PIXELS / (w * h)));
  const c = canvas(w * k, h * k); c.getContext('2d')!.drawImage(full, l * full.width, t * full.height, w, h, 0, 0, c.width, c.height);
  drop(full);
  const { width, height } = c;
  // Giữ ảnh chưa tăng tương phản cho màn hình đối chiếu. Không nén JPEG lần hai nếu không biến đổi.
  const original = !p.quarter && !p.tilt && !l && !t && r === 1 && b === 1 ? p.blob : await toBlob(c);
  let blob = original;
  if (p.enhance) {
    const ctx = c.getContext('2d')!, image = ctx.getImageData(0, 0, width, height);
    if (restoreInk(image.data, width, height, 4)) { ctx.putImageData(image, 0, 0); blob = await toBlob(c); }
  }
  drop(c);
  return { blob, url: URL.createObjectURL(original), w: width, h: height };
}
export async function grayOf(p: FinalPage): Promise<Uint8Array> {
  const bmp = await createImageBitmap(p.blob), c = canvas(p.w, p.h), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(bmp, 0, 0); bmp.close();
  const o = grayPixels(c); drop(c); return o;
}
