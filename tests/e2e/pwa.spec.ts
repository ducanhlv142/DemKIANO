import { execFileSync, spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial', timeout: 90_000 });
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
/** Máy chủ tệp tĩnh đổi được thư mục, làm hỏng được một loại tệp, và tắt hẳn được. */
class Site {
  hits: string[] = []; bad: RegExp | null = null; private s: Server | null = null; port = 0;
  constructor(public dir: string) {}
  async up() {
    this.s = createServer((q, r) => {
      const u = decodeURIComponent(new URL(q.url!, 'http://x').pathname), f = join(this.dir, u === '/' ? 'index.html' : u); this.hits.push(`${q.method} ${q.url}`);
      if (this.bad?.test(u) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(this.bad?.test(u) ? 503 : 404); r.end(); return; }
      r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); createReadStream(f).pipe(r);
    });
    await new Promise<void>((ok) => this.s!.listen(this.port, '127.0.0.1', ok)); this.port = (this.s.address() as AddressInfo).port;
  }
  async down() { this.s?.closeAllConnections(); await new Promise((ok) => (this.s ? this.s.close(ok) : ok(null))); this.s = null; }
  get url() { return `http://127.0.0.1:${this.port}/`; }
}
let root = '', A = '', B = '';
test.beforeAll(() => {
  test.setTimeout(120_000); root = mkdtempSync(join(tmpdir(), 'demkiano-pwa-')); A = join(root, 'a'); B = join(root, 'b');
  for (const [d, v] of [[A, 'thử A'], [B, 'thử B']] as const) execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', d, '--logLevel', 'error'], { env: { ...process.env, DEMKIANO_BAN: v, NODE_ENV: 'production' }, stdio: 'ignore' });
});
test.afterAll(() => { rmSync(root, { recursive: true, force: true }); });
/** Hồ sơ trình duyệt thật trên đĩa, đóng rồi mở lại vẫn là cùng một người dùng. */
async function profile(name: string) {
  const dir = join(root, name);
  return async (offline = false) => {
    const c: BrowserContext = await chromium.launchPersistentContext(dir, { executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
    if (offline) await c.setOffline(true);
    return { c, p: c.pages()[0] ?? (await c.newPage()) };
  };
}
const ready = (p: Page) => expect(p.getByTestId('offline').first()).toContainText('Sẵn sàng tập ngoại tuyến', { timeout: 30_000 });
const help = async (p: Page) => { await p.getByRole('button', { name: 'Tùy chỉnh', exact: true }).click(); await p.getByRole('button', { name: 'Thiết bị', exact: true }).click(); await p.getByRole('button', { name: 'Trợ giúp và thêm vào màn hình chính' }).click(); };
const shut = async (p: Page, name: string) => { await p.getByRole('button', { name, exact: true }).click(); await expect(p.locator('.sheet')).toHaveCount(0); };
const fill = async (p: Page, sheet: 'range' | 'tempo', label: string, v: string) => { await p.getByTestId(sheet).click(); await p.getByLabel(label, { exact: true }).fill(v); await p.getByLabel(label, { exact: true }).press('Enter'); await shut(p, 'Xong'); };
const turn = (p: Page) => p.locator('[data-h=turn]');
/** Đo mức tiếng thật đi ra loa */
const listen = (c: BrowserContext) => c.addInitScript(() => {
  const w = window as unknown as { an?: AnalyserNode }, k = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
  AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) { if (a[0] === this.context.destination) { w.an = this.context.createAnalyser(); w.an.fftSize = 32768; k.call(this, w.an); } return k.apply(this, a); } as typeof AudioNode.prototype.connect;
});
const level = (p: Page) => p.evaluate(() => { const an = (window as unknown as { an?: AnalyserNode }).an; if (!an) return 0; const x = new Float32Array(an.fftSize); an.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); });
const MXL = { name: 'bai-rieng-cua-toi.mxl', mimeType: 'application/zip', buffer: readFileSync('tests/fixtures/kiem-tra-nhip.mxl') };
const PIANO = readFileSync('src/samples/piano-hai-khuong.musicxml', 'utf8').replace(/<work-title>[^<]*/, '<work-title>Ban nhac bi mat');

test('máy mới: Tập thử ngay chạy ngay, ô 9–12, đếm rồi nghe mẫu', async () => {
  const s = new Site(A); await s.up(); const open = await profile('moi'), { c, p } = await open(); await listen(c);
  await p.goto(s.url); await p.getByRole('button', { name: /^Tập thử ngay/ }).click();
  await expect(turn(p)).toHaveText('Đếm lấy đà'); await expect(p.getByTestId('range')).toContainText('Ô 9–12'); await expect(turn(p)).toHaveText('Nghe mẫu', { timeout: 8000 });
  await expect.poll(() => level(p)).toBeGreaterThan(0.05);
  await p.goBack(); await expect(p.getByRole('button', { name: /^Tập tiếp/ })).toContainText('Gió qua đồi, Ô 9–12'); await p.waitForTimeout(900); expect(await level(p)).toBeLessThan(1e-3);
  await p.getByRole('button', { name: /^Tập tiếp/ }).click(); await expect(p.getByText('Tiếp tục có đếm vào')).toBeVisible(); expect(await level(p)).toBeLessThan(1e-3);
  await p.getByText('Tiếp tục có đếm vào').click(); await expect(turn(p)).toHaveText('Đếm lấy đà');
  await c.close(); await s.down();
});
test('chưa từng bấm phát: báo sẵn sàng, tắt mạng và máy chủ, mở lại rồi mới phát', async () => {
  const s = new Site(A); await s.up(); const open = await profile('ngoai-tuyen'); let { c, p } = await open();
  await p.goto(s.url); await ready(p); const size = await p.getByTestId('offline').first().textContent(); console.log(size);
  await c.close(); await s.down(); ({ c, p } = await open(true)); await listen(c); const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(s.url); await ready(p); await p.getByRole('button', { name: /^Tập thử ngay/ }).click(); await expect(turn(p)).toHaveText('Nghe mẫu', { timeout: 9000 }); await expect.poll(() => level(p)).toBeGreaterThan(0.05);
  await expect(p.getByTestId('notes')).toHaveCount(0);
  for (const n of ['Bốn hợp âm mở', 'Trống cơ bản', 'Clarinet Si giáng']) {
    await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.locator('.songs').getByText(n, { exact: true }).click(); await p.getByRole('button', { name: 'Phát', exact: true }).click();
    await expect(p.locator('.overlay .now').first()).toBeVisible({ timeout: 9000 }); await expect.poll(() => level(p)).toBeGreaterThan(0.03); await p.getByRole('button', { name: 'Tạm dừng' }).click();
  }
  // Giọng chưa tải thì nói thật và vẫn chơi bằng giọng có sẵn
  await p.getByTestId('sound').click(); await p.getByRole('button', { name: /^Giọng xướng âm/ }).click();
  await p.getByRole('button', { name: 'Nghe Nam 2' }).click(); await expect(p.getByRole('alert')).toContainText('mất mạng'); await p.getByRole('button', { name: 'Nghe Nữ 1' }).click(); await expect(p.getByRole('button', { name: 'Dừng Nữ 1' })).toBeVisible();
  expect(errs).toEqual([]); await c.close();
});
test('giọng tùy chọn đã tải thì dùng được khi mất mạng', async () => {
  const s = new Site(A); await s.up(); const open = await profile('giong'); let { c, p } = await open();
  await p.goto(s.url); await ready(p); await p.goto(`${s.url}#tap`); await p.reload();
  await p.getByTestId('sound').click(); await p.getByRole('button', { name: /^Giọng xướng âm/ }).click();
  await p.getByRole('button', { name: 'Nghe Nam trầm' }).click(); await expect(p.getByRole('button', { name: 'Dừng Nam trầm' })).toBeVisible(); await p.getByRole('button', { name: 'Chọn Nam trầm' }).click(); await expect(p.getByText('Đã tải về máy')).toBeVisible();
  await c.close(); await s.down(); ({ c, p } = await open(true));
  await p.goto(`${s.url}#tap`); await p.getByRole('button', { name: 'Phát', exact: true }).click(); await expect(p.locator('.overlay .now').first()).toBeVisible({ timeout: 9000 }); await p.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(p.getByText(/chưa có tệp giọng/)).toHaveCount(0); await c.close();
});
test('bài riêng: lưu, đóng, mất mạng, mở lại đúng thiết lập, không tự phát, không gửi gì ra ngoài', async () => {
  const s = new Site(A); await s.up(); const open = await profile('bai-rieng'); let { c, p } = await open(); const sent: string[] = [];
  const watch = (x: BrowserContext) => x.on('request', (r) => { sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`); }); watch(c);
  await p.goto(`${s.url}#tap`); await p.getByTestId('file').setInputFiles({ name: 'bai-mat.musicxml', mimeType: 'text/xml', buffer: Buffer.from(PIANO) });
  await p.getByRole('button', { name: 'Lưu trên máy này' }).click(); await expect(p.getByText('Đã lưu bài trên máy này.')).toBeVisible();
  await fill(p, 'range', 'Ô đầu', '3'); await p.getByRole('button', { name: 'Tùy chỉnh' }).click(); await p.getByRole('combobox', { name: /^Khuông\s*Khuông còn lại/ }).selectOption('1'); await shut(p, 'Lưu và đóng');
  await fill(p, 'tempo', 'Số phách mỗi phút', '50');
  await p.getByRole('button', { name: 'Phát', exact: true }).click(); await expect(p.locator('[data-h=bar]')).toHaveText('Ô 4', { timeout: 20_000 }); await p.getByRole('button', { name: 'Tạm dừng' }).click();
  const range = await p.getByTestId('range').textContent();
  await p.goto(s.url); await ready(p); await c.close(); await s.down(); ({ c, p } = await open(true)); watch(c); await listen(c);
  await p.goto(s.url); await p.getByRole('button', { name: /^Tập tiếp/ }).click(); await expect(p.getByTestId('range')).toHaveText(range!); await expect(p.getByTestId('tempo')).toContainText('50');
  await expect(p.locator('[data-h=bar]')).toHaveText('Ô 4'); await p.waitForTimeout(500); expect(await level(p)).toBe(0);
  await p.getByRole('button', { name: 'Tùy chỉnh' }).click(); await expect(p.getByRole('combobox', { name: /^Khuông\s*Khuông còn lại/ })).toHaveValue('1'); await shut(p, 'Lưu và đóng');
  // Nhập thêm tệp nén khi đang mất mạng, rồi tải lại trang giữa lúc tập bài đã lưu
  await p.getByTestId('file').setInputFiles(MXL); await expect(p.locator('.hits button')).toHaveCount(4); await p.getByRole('button', { name: 'Lưu trên máy này' }).click(); await expect(p.getByText('Đã lưu bài trên máy này.')).toBeVisible();
  await p.reload(); await expect(p.locator('.hits button')).toHaveCount(4);
  // Xóa một bài thì bài kia còn; làm mới app không xóa bài
  await p.getByRole('button', { name: 'Bài nhạc' }).click(); await expect(p.locator('.mine li')).toHaveCount(2); await p.getByRole('button', { name: 'Xóa Bài kiểm tra nhịp' }).click(); await p.getByRole('button', { name: 'Xóa thật Bài kiểm tra nhịp' }).click(); await expect(p.locator('.mine li')).toHaveCount(1); await expect(p.locator('.mine')).toContainText('Ban nhac bi mat');
  await c.close();
  for (const r of sent) { expect(r).toMatch(/^GET (http:\/\/127\.0\.0\.1:\d+\/|blob:|data:)/); expect(r).not.toMatch(/bi.?mat|bai-rieng|kiem-tra/i); }
  for (const h of s.hits) expect(h).not.toMatch(/^(?!GET)|bi.?mat|bai-rieng|\?/i);
});
test('bản mới khi đang tập: không đứt nhịp, tải lỗi giữ bản cũ, để sau, rồi cập nhật giữ nguyên bài', async () => {
  const s = new Site(A); await s.up(); const open = await profile('cap-nhat'), { c, p } = await open();
  const ver = async () => { await help(p); const t = await p.getByText(/^Phiên bản/).textContent(); await p.getByRole('button', { name: 'Xong', exact: true }).click(); return t; };
  await p.goto(s.url); await ready(p); await p.goto(`${s.url}#tap`); await p.reload();
  await p.getByTestId('file').setInputFiles(MXL); await p.getByRole('button', { name: 'Lưu trên máy này' }).click(); await fill(p, 'tempo', 'Số phách mỗi phút', '90');
  await p.evaluate(() => { const w = window as unknown as { gaps: number[]; mark: string }; w.mark = 'cu'; w.gaps = []; let last = performance.now(); const f = () => { const n = performance.now(); w.gaps.push(n - last); last = n; requestAnimationFrame(f); }; f(); });
  await p.getByRole('button', { name: 'Phát', exact: true }).click(); await expect(turn(p)).toHaveText('Chơi cùng', { timeout: 8000 });
  const poke = () => p.evaluate(async () => { await (await navigator.serviceWorker.ready).update().catch(() => undefined); });
  // Bản B tải hỏng một tệp
  s.dir = B; s.bad = /assets\/index-.*\.js$/; await poke(); await p.waitForTimeout(2500);
  await expect(p.getByRole('button', { name: 'Tạm dừng' })).toBeVisible(); expect(await p.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting)).toBe(false);
  // Bản B tải đủ, vẫn đang phát thì không hỏi
  s.bad = null; await poke(); await expect.poll(() => p.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), { timeout: 20_000 }).toBe(true);
  await p.waitForTimeout(600); await expect(p.getByTestId('update')).toHaveCount(0); expect(await p.evaluate(() => (window as unknown as { mark: string }).mark)).toBe('cu');
  await expect(p.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await p.getByRole('button', { name: 'Tạm dừng' }).click(); await expect(p.getByTestId('update')).toBeVisible(); await p.getByTestId('update').getByRole('button', { name: 'Để sau' }).click(); await expect(p.getByTestId('update')).toHaveCount(0); expect(await ver()).toContain('thử A');
  // Tab khác đang tập thì chưa cho đổi
  const q = await c.newPage(); await q.goto(`${s.url}#tap`); await q.getByRole('button', { name: 'Phát', exact: true }).click(); await expect(turn(q)).toHaveText('Chơi cùng', { timeout: 9000 });
  await p.reload(); await p.getByRole('button', { name: 'Cập nhật', exact: true }).click(); await expect(p.getByTestId('update')).toContainText('Một tab khác đang tập'); await expect(q.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await q.getByRole('button', { name: 'Tạm dừng' }).click(); await expect(q.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeVisible();
  // Đợi trang tự tải lại xong rồi mới mở bảng, nếu không lần bấm rơi vào trang cũ và chờ mãi
  await Promise.all([p.waitForEvent('load', { timeout: 15_000 }), p.getByRole('button', { name: 'Cập nhật', exact: true }).click()]);
  await expect.poll(async () => { try { return await ver(); } catch { return ''; } }, { timeout: 20_000 }).toContain('thử B');
  await expect(p.locator('.hits button')).toHaveCount(4); await expect(p.getByTestId('tempo')).toContainText('90'); await expect(q.getByTestId('update')).toBeVisible();
  await c.close(); await s.down();
});
test('lần đầu tải thiếu: nói thiếu gì, vẫn tập được, thử lại thì đủ', async () => {
  const s = new Site(A); s.bad = /giong\/nam-/; await s.up(); const open = await profile('thieu'), { c, p } = await open();
  await p.goto(s.url); await expect(p.getByTestId('offline')).toContainText('còn thiếu giọng xướng âm', { timeout: 20_000 });
  await p.getByRole('button', { name: /^Tập thử ngay/ }).click(); await expect(turn(p)).toHaveText('Nghe mẫu', { timeout: 9000 }); await p.goBack();
  s.bad = null; await p.getByRole('button', { name: 'Thử lại' }).click(); await ready(p); await c.close(); await s.down();
});
test('hết chỗ lưu: báo thật, vẫn tập; làm mới bộ ứng dụng không mất bài', async () => {
  const s = new Site(A); await s.up(); const open = await profile('day'), { c, p } = await open(); await p.goto(s.url); await ready(p); await p.goto(`${s.url}#tap`); await p.reload();
  await p.getByTestId('file').setInputFiles(MXL); await p.getByRole('button', { name: 'Lưu trên máy này' }).click(); await expect(p.getByText('Đã lưu bài trên máy này.')).toBeVisible();
  await p.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('đầy', 'QuotaExceededError'); }; });
  await p.getByTestId('file').setInputFiles({ name: 'b.musicxml', mimeType: 'text/xml', buffer: Buffer.from(PIANO) }); await p.getByRole('button', { name: 'Lưu trên máy này' }).click();
  await expect(p.getByRole('alert')).toContainText('không còn đủ chỗ'); await p.getByRole('button', { name: 'Đóng', exact: true }).click(); await p.getByRole('button', { name: 'Phát', exact: true }).click(); await expect(p.locator('.overlay .now').first()).toBeVisible({ timeout: 9000 }); await p.getByRole('button', { name: 'Tạm dừng' }).click();
  await help(p);
  await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: /^Làm mới bộ ứng dụng/ }).click()]);
  await p.getByRole('button', { name: 'Bài nhạc' }).click(); await expect(p.locator('.mine li')).toHaveCount(1); await shut(p, 'Đóng'); await help(p); await ready(p); await c.close(); await s.down();
});

test('mở lại bằng DemKIANO.bat sau khi có bản mới: vào thẳng bản mới; tab khác đang tập thì chưa đổi', async () => {
  const port = '8771', url = `http://127.0.0.1:${port}/`;
  const serve = async (dir: string, dau: string) => {
    const s = spawn(process.execPath, ['omr/server.mjs'], { env: { ...process.env, DEMKIANO_PORT: port, DEMKIANO_DIST: dir, DEMKIANO_DAU: dau }, stdio: 'ignore' });
    await expect.poll(() => fetch(url).then((r) => r.headers.get('x-demkiano-ban'), () => null)).toBe(dau);
    return () => new Promise((ok) => { s.once('exit', ok); s.kill(); });
  };
  const script = (p: Page) => p.locator('script[type=module][src]').first().getAttribute('src'), src = (d: string) => /<script type="module"[^>]*src="([^"]+)"/.exec(readFileSync(join(d, 'index.html'), 'utf8'))![1]!;
  expect(src(A)).not.toBe(src(B));
  const open = await profile('mo-lai'), { c, p } = await open(); let stop = await serve(A, 'a'.repeat(16));
  try {
    await p.goto(`${url}mo`); await p.waitForURL(url); await ready(p); await p.reload(); expect(await script(p)).toBe(src(A));
    await stop(); stop = await serve(B, 'b'.repeat(16));
    // Đúng lỗi người dùng gặp: tải lại trang thường vẫn ra bản cũ
    await p.reload(); expect(await script(p)).toBe(src(A));
    await p.getByRole('button', { name: /^Tập thử ngay/ }).click(); await expect(turn(p)).toHaveText('Nghe mẫu', { timeout: 15_000 });
    const q = await c.newPage(); await q.goto(`${url}mo`); await q.waitForURL(url); expect(await script(q)).toBe(src(A)); await expect(turn(p)).not.toHaveText('Sẵn sàng');
    await p.close(); await q.goto(`${url}mo`); await q.waitForURL(url, { timeout: 40_000 }); expect(await script(q)).toBe(src(B)); await ready(q);
  } finally { await c.close(); await stop(); }
});
