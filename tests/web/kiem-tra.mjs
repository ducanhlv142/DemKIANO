// Kiểm tra trang công khai bằng hồ sơ trình duyệt mới tinh: node tests/web/kiem-tra.mjs https://... [số phút chờ chứng chỉ]
import { mkdtempSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { jpegsToPdf } from '../../omr/server.mjs';
const U = process.argv[2].replace(/\/?$/, '/'), WAIT = Number(process.argv[3] ?? 0) * 60_000, ok = (t) => console.log(`Đạt: ${t}`);
const must = (c, t) => { if (!c) throw new Error(`Hỏng: ${t}`); ok(t); };
mkdirSync('test-results', { recursive: true });

// 1. HTTPS và tệp
for (const end = Date.now() + WAIT; ;) {
  const e = await fetch(U).then(() => null, (x) => x.cause?.code ?? x.cause?.message ?? x.message);
  if (!e) break; console.log(`${new Date().toISOString().slice(11, 19)} chưa kết nối được: ${e}`);
  if (Date.now() > end) throw new Error(`Chưa mở được qua HTTPS: ${e}`); await new Promise((r) => setTimeout(r, 15_000));
}
const head = async (p) => { const r = await fetch(new URL(p, U)); return { s: r.status, t: r.headers.get('content-type') ?? '', c: r.headers.get('cache-control') ?? '', x: await r.text() }; };
const h = await head(''), js = /<script type="module"[^>]*src="([^"]+)"/.exec(h.x)?.[1];
must(h.s === 200 && h.t.includes('text/html') && !/immutable/.test(h.c), `trang chính 200, ${h.t}, ${h.c}`);
const a = await head(js); must(a.s === 200 && /javascript/.test(a.t) && /immutable/.test(a.c), `${js}: ${a.t}, ${a.c}`);
const w = await head('sw.js'); must(w.s === 200 && /javascript/.test(w.t) && !/immutable/.test(w.c), `sw.js: ${w.t}, ${w.c}`);
const m = await head('manifest.webmanifest'); must(m.s === 200 && /manifest\+json|application\/json/.test(m.t), `manifest: ${m.t}`);
for (const p of ['khong-co.js', '.env', 'ban-dung.txt', 'package.json']) must((await head(p)).s === 404, `${p} trả 404`);

// 2. Trình duyệt mới, chưa đăng nhập, không cache
const dir = mkdtempSync(join(tmpdir(), 'demkiano-web-'));
const open = async (offline) => {
  const c = await chromium.launchPersistentContext(dir, { channel: process.env.CHROME_PATH ? undefined : 'chrome', executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
  await c.addInitScript(() => { const k = AudioNode.prototype.connect; AudioNode.prototype.connect = function (...x) { if (x[0] === this.context.destination) { window.an = this.context.createAnalyser(); window.an.fftSize = 32768; k.call(this, window.an); } return k.apply(this, x); }; });
  if (offline) await c.setOffline(true); const p = c.pages()[0] ?? (await c.newPage()); p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/api/omr/status')) errs.push(`${r.status()} ${r.url()}`); });
  p.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(U)) errs.push(`gọi ra ngoài: ${r.url()}`); }); return { c, p };
};
const errs = [], level = (p) => p.evaluate(() => { if (!window.an) return 0; const x = new Float32Array(window.an.fftSize); window.an.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); });
const loud = (p) => expect.poll(() => level(p), { timeout: 15_000 }).toBeGreaterThan(0.03);
const tryNow = async (p) => { await p.getByRole('button', { name: /^Tập thử ngay/ }).click(); await expect(p.locator('[data-h=turn]')).toHaveText('NGHE MẪU', { timeout: 15_000 }); await loud(p); };
let { c, p } = await open();
await p.goto(U); await expect(p.getByTestId('offline').first()).toContainText('Sẵn sàng tập ngoại tuyến', { timeout: 60_000 }); ok('mở trang và tải đủ bộ ngoại tuyến'); await p.reload();
await p.screenshot({ path: 'test-results/trang-chinh.png' }); await tryNow(p); ok('Tập thử ngay: có đếm và có tiếng'); await p.screenshot({ path: 'test-results/dang-tap.png' });
await p.goto(`${U}#tap`); await p.reload(); await p.getByRole('button', { name: 'Bài nhạc' }).click();
await p.locator('input[type=file]').first().setInputFiles('tests/fixtures/kiem-tra-nhip.mxl'); await expect(p.locator('svg').first()).toBeVisible();
await p.getByRole('button', { name: 'Phát', exact: true }).click(); await loud(p); ok('mở tệp MusicXML riêng và phát được');
// Đọc PDF ngay trong trình duyệt, chỉ khi bản phát hành có kèm mô hình
const scan = async (p, text) => {
  await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click();
  await p.getByTestId('scanfile').setInputFiles({ name: 'thu.pdf', mimeType: 'application/pdf', buffer: jpegsToPdf([readFileSync('tests/fixtures/omr/tiet-tau-tong-hop.jpg')]) });
  await expect(p.getByRole('button', { name: /^Nhận dạng/ })).toBeEnabled({ timeout: 30_000 }); const t = Date.now(); await p.getByRole('button', { name: /^Nhận dạng/ }).click();
  await expect(p.getByTestId('scan-note').or(p.getByRole('alert'))).toBeVisible({ timeout: 400_000 }); await expect(p.getByTestId('scan-note')).toContainText('Đã đọc xong'); console.log(await p.getByTestId('scan-note').innerText());
  await p.getByRole('button', { name: 'Phát', exact: true }).click(); await loud(p); await p.screenshot({ path: `test-results/doc-pdf${text ? '-mat-mang' : ''}.png` }); ok(`đọc PDF ngay trong trình duyệt${text} rồi phát được, ${Math.round((Date.now() - t) / 1000)} giây, cô lập: ${await p.evaluate(() => crossOriginIsolated)}`);
};
const hasScan = (await head('doc-nhac/danh-sach.json')).s === 200; if (hasScan) { await p.getByRole('button', { name: 'Tạm dừng' }).click(); await scan(p, ''); } else console.log('Bản này chưa kèm phần đọc ảnh và PDF');
const fonts = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].map((f) => `${f.family} ${f.status}`); }); console.log('Phông:', fonts); must(!fonts.some((f) => f.endsWith('error')), 'phông không lỗi');
await c.close(); must(!errs.length, `không có lỗi trang, tệp thiếu hay kết nối ra ngoài ${errs.join('; ')}`);
({ c, p } = await open(true)); await p.goto(U); await tryNow(p); ok('ngắt mạng, mở lại vẫn tập được, có tiếng'); if (hasScan) { await p.goto(`${U}#tap`); await p.reload(); await scan(p, ' khi mất mạng'); } await c.close();
console.log(`Bản đang công khai: ${/\d+\.\d+\.\d+ \([0-9a-f]{7,}\)/.exec(a.x)?.[0] ?? 'không rõ mã'}`);
