import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const LAND = { width: 844, height: 390 };
const hud = (p: Page, k: string) => p.locator(`[data-h=${k}]`);
async function openSample(p: Page, name: string) {
  await p.getByRole('button', { name: 'Bài nhạc' }).click();
  await p.locator('.songs').getByText(name, { exact: true }).click();
  await expect(p.locator('.hits button').first()).toBeVisible();
}
const setBpm = async (p: Page, v: number) => { const i = p.getByLabel('Số phách mỗi phút'); await i.fill(String(v)); await i.press('Enter'); };
const play = (p: Page) => p.getByRole('button', { name: 'Phát', exact: true }).click();

test('nghiệm thu mục 1: nghe mẫu, đếm, tự chơi, nghỉ hai ô rồi vào lại, lặp không chạm máy', async ({ page }) => {
  await page.setViewportSize(LAND); await page.goto('/#tap');
  // Chọn ô 9–12 bằng cách chạm
  await page.getByTestId('range').click();
  await page.locator('[data-measure="8"]').click(); await page.locator('[data-measure="11"]').click();
  await expect(page.getByTestId('range')).toContainText('Ô 9–12');
  await page.getByRole('button', { name: 'Mẫu rồi tập' }).click();
  await setBpm(page, 144); // chạy nhanh cho bài thử; người dùng thật sẽ để chậm
  await page.evaluate(() => {
    const w = window as unknown as { log: string[] }; w.log = [];
    const g = (k: string) => document.querySelector(`[data-h=${k}]`)!.textContent;
    const tick = () => { const s = `${g('turn')} | ${g('main')} | ${g('sub')} | ${document.querySelector('[data-testid=hud]')!.getAttribute('data-state')}`; if (w.log.at(-1) !== s) w.log.push(s); requestAnimationFrame(tick); }; tick();
  });
  await play(page);
  const turns = () => page.evaluate(() => (window as unknown as { log: string[] }).log.map((l) => l.split(' | ')[0]!).filter((t, i, a) => t !== a[i - 1] && t !== 'SẴN SÀNG'));
  await expect.poll(async () => (await turns()).length, { timeout: 40_000 }).toBeGreaterThanOrEqual(7);
  expect((await turns()).slice(0, 7)).toEqual(['ĐẾM LẤY ĐÀ', 'NGHE MẪU', 'ĐẾM LẤY ĐÀ', 'ĐẾN BẠN CHƠI', 'ĐẾM LẤY ĐÀ', 'NGHE MẪU', 'ĐẾM LẤY ĐÀ']);
  const log = await page.evaluate(() => (window as unknown as { log: string[] }).log);
  const mine = log.filter((l) => l.startsWith('ĐẾN BẠN'));
  for (const k of [8, 7, 6, 5]) expect(mine).toContain(`ĐẾN BẠN CHƠI | Rê5 | Nghỉ, vào lại sau ${k} phách | rest`);
  for (const k of [4, 3, 2, 1]) expect(mine).toContain(`ĐẾN BẠN CHƠI | Rê5 | Chuẩn bị! Vào lại sau ${k} phách | ready`);
});
test('mọi bài mẫu vẽ được, tô đúng nốt, không gọi ra ngoài', async ({ page }) => {
  const outside: string[] = [], errors: string[] = [];
  page.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url())) outside.push(r.url()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/#tap');
  await page.getByRole('button', { name: 'Bài nhạc' }).click();
  const names = await page.locator('.songs b').allTextContents(); await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(names).toHaveLength(9);
  for (const n of names) {
    await openSample(page, n); await play(page);
    await expect(page.locator('.overlay .now').first()).toBeVisible({ timeout: 9000 });
    await page.getByRole('button', { name: 'Tạm dừng' }).click();
  }
  expect(outside).toEqual([]); expect(errors).toEqual([]);
});
test('dừng, tiếp tục, về A, bàn phím; gõ số không bị chiếm phím', async ({ page }) => {
  await page.goto('/#tap'); await openSample(page, 'Bài kiểm tra nhịp');
  await page.keyboard.press('Space'); await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG', { timeout: 8000 });
  await page.waitForTimeout(700); await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeVisible();
  await page.waitForTimeout(150); // cho khung hình cuối vẽ xong
  const at = await page.locator('.overlay .head').getAttribute('style'); await page.waitForTimeout(300);
  expect(await page.locator('.overlay .head').getAttribute('style')).toBe(at);
  await page.keyboard.press('Space'); await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible(); await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG');
  await page.keyboard.press('KeyA'); await expect(hud(page, 'turn')).toHaveText('ĐẾM LẤY ĐÀ');
  await page.keyboard.press('Space');
  const bpm = page.getByLabel('Số phách mỗi phút'); await bpm.click(); await page.keyboard.type('48'); await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeVisible(); await page.keyboard.press('Enter'); await expect(bpm).toHaveValue('48');
  await page.keyboard.press('Equal'); await expect(bpm).toHaveValue('51');
});
test('chạm một ô để phát từ đó', async ({ page }) => {
  await page.goto('/#tap'); await openSample(page, 'Hai khuông trò chuyện'); await page.locator('[data-measure="4"]').click(); await expect(hud(page, 'bar')).toHaveText('Ô 5');
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click(); await expect(page.locator('.overlay .now').first()).toBeVisible(); await expect(hud(page, 'bar')).toHaveText('Ô 5');
});
test('xoay màn hình giữa chừng vẫn chạy và tô đúng chỗ', async ({ page }) => {
  await page.setViewportSize(LAND); await page.goto('/#tap'); await play(page); await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG', { timeout: 8000 });
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(700);
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  const w = await page.locator('.osmd svg').evaluate((e) => e.getBoundingClientRect().width); expect(w).toBeLessThanOrEqual(390);
  const head = (await page.locator('.overlay .head').boundingBox())!; expect(head.x).toBeGreaterThan(0); expect(head.x).toBeLessThan(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('bị gián đoạn thì dừng, tiếp tục có đếm lại một ô', async ({ page }) => {
  await page.goto('/#tap'); await openSample(page, 'Hai khuông trò chuyện'); await page.locator('[data-measure="2"]').click(); await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click(); await page.waitForTimeout(600);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { value: false }); });
  await expect(page.getByRole('status')).toContainText('Đang dừng giữa bài');
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click(); await expect(hud(page, 'turn')).toHaveText('ĐẾM LẤY ĐÀ');
  await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG', { timeout: 6000 }); await expect(hud(page, 'bar')).toHaveText('Ô 3');
});
test('nhập tệp: mxl chạy, tệp lỗi báo rõ và giữ bài cũ', async ({ page }) => {
  await page.goto('/#tap'); const f = page.getByTestId('file');
  await f.setInputFiles({ name: 'a.musicxml', mimeType: 'text/xml', buffer: Buffer.from('<score-partwise><part') }); await expect(page.getByRole('alert')).toContainText('lỗi cú pháp');
  await f.setInputFiles({ name: 'ban-nhac.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }); await expect(page.getByRole('alert')).toContainText('PDF bị hỏng'); await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.locator('.hits button')).toHaveCount(12);
  await f.setInputFiles({ name: 'k.mxl', mimeType: 'application/zip', buffer: readFileSync('tests/fixtures/kiem-tra-nhip.mxl') });
  await expect(page.getByRole('alert')).toHaveCount(0); await expect(page.locator('.hits button')).toHaveCount(4);
});
test('nhớ tùy chọn theo bài, xóa được', async ({ page }) => {
  await page.goto('/#tap'); await setBpm(page, 54); await page.getByRole('button', { name: 'Tùy chỉnh' }).click();
  await page.getByLabel('Ô đầu').fill('10'); await page.getByLabel('Ô đầu').press('Enter'); await page.reload();
  await expect(page.getByTestId('range')).toContainText('Ô 10–12'); await expect(page.getByLabel('Số phách mỗi phút')).toHaveValue('54');
  await page.getByRole('button', { name: 'Tùy chỉnh' }).click(); await page.getByRole('button', { name: 'Xóa dữ liệu đã lưu' }).click(); await page.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.getByLabel('Số phách mỗi phút')).toHaveValue('72'); await expect(page.getByTestId('range')).toContainText('Ô 1–12');
});
test('trình duyệt chặn lưu trữ vẫn tập được', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('chặn'); } }));
  await page.goto('/#tap'); await play(page); await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG', { timeout: 8000 }); expect(errors).toEqual([]);
});
for (const [n, width, height] of [['điện thoại ngang', 844, 390], ['điện thoại dọc', 390, 844], ['tablet', 1024, 768], ['desktop', 1440, 900]] as const)
  test(`bố cục ${n}: nhìn thấy khuông đang chơi và nút chính`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await page.goto('/#tap'); await openSample(page, 'Gió qua đồi'); await play(page); await expect(page.locator('.overlay .now').first()).toBeInViewport({ timeout: 9000 });
    for (const b of ['Tạm dừng', 'Về đầu đoạn A', 'Tùy chỉnh', 'Bài nhạc', 'Lặp']) await expect(page.getByRole('button', { name: b, exact: true })).toBeInViewport({ ratio: 0.95 });
    const s = (await page.getByTestId('score').boundingBox())!; expect(s.height / height).toBeGreaterThan(0.5);
  });
test('bản một tệp mở bằng file:// chạy được', async ({ page }) => {
  await page.goto(`file://${process.cwd()}/dist-single/index.html#tap`); await play(page); await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG', { timeout: 10_000 }); await expect(page.locator('.notes')).toHaveCount(0);
});
test('đường phát trực tiếp có tiếng, dừng thì im, đổi tốc độ không vỡ', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { an?: AnalyserNode }, c = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) { if (a[0] === this.context.destination) { w.an = this.context.createAnalyser(); w.an.fftSize = 32768; c.call(this, w.an); } return c.apply(this, a); } as typeof AudioNode.prototype.connect;
  });
  const peak = () => page.evaluate(() => { const an = (window as unknown as { an: AnalyserNode }).an, x = new Float32Array(an.fftSize); an.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); });
  await page.goto('/#tap'); await openSample(page, 'Hai khuông trò chuyện'); await play(page); await expect(hud(page, 'turn')).toHaveText('CHƠI CÙNG', { timeout: 8000 });
  await page.waitForTimeout(800); expect(await peak()).toBeGreaterThan(0.05);
  for (let i = 0; i < 6; i++) { await page.getByRole('button', { name: i % 2 ? 'Nhanh hơn' : 'Chậm hơn' }).click(); await page.waitForTimeout(120); expect(await peak()).toBeLessThan(1); }
  await page.getByRole('button', { name: 'Tạm dừng' }).click(); await page.waitForTimeout(1000); expect(await peak()).toBeLessThan(1e-4);
});
test('đổi sân khấu khi đang phát: không ngắt nhịp, tải lại vẫn nhớ, tắt chuyển động được', async ({ page: p }) => {
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('/'); await expect(p.locator('.app')).toHaveAttribute('data-stage', 'nhung');
  await p.getByRole('button', { name: /^Tập thử ngay/ }).click(); await expect(p.getByTestId('hud')).toHaveAttribute('data-kind', 'demo', { timeout: 15_000 });
  await p.getByRole('button', { name: 'Tùy chỉnh' }).click(); await p.getByRole('button', { name: 'Đổi sân khấu' }).click();
  for (const [name, id] of [['Câu lạc bộ jazz', 'jazz'], ['Nhà hát ban ngày', 'nhahat'], ['Đêm trăng', 'trang'], ['Phố đèn lồng', 'denlong'], ['Múa rối nước', 'roinuoc']] as const) {
    await p.getByRole('button', { name: `Sân khấu ${name}` }).click(); await expect(p.locator('.app')).toHaveAttribute('data-stage', id);
    await expect(p.getByRole('button', { name: 'Tạm dừng' })).toBeVisible(); await expect(p.locator('.osmd svg').first()).toBeVisible();
  }
  await p.getByRole('button', { name: 'Xong' }).click(); await p.getByLabel('Chuyển động nền').selectOption('nhe'); await expect(p.locator('.app')).toHaveAttribute('data-motion', 'nhe');
  await p.reload(); await expect(p.locator('.app')).toHaveAttribute('data-stage', 'roinuoc'); await expect(p.locator('.app')).toHaveAttribute('data-motion', 'nhe'); expect(errs).toEqual([]);
});
test('đổi giọng trong Tùy chỉnh có tác dụng ngay khi đang phát, báo đã lưu và còn sau khi tải lại', async ({ page: p }) => {
  // Ghi lại độ dài mẫu âm đang được phát: mỗi giọng có bộ mẫu riêng
  await p.addInitScript(() => { const w = window as unknown as { mau: number[] }; w.mau = []; const o = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...a: [number?, number?, number?]) { if (this.loop && this.context instanceof AudioContext) w.mau.push(this.buffer!.length); return o.apply(this, a); }; });
  await p.goto('/#tap'); await p.getByRole('button', { name: 'Phát', exact: true }).click(); const mau = () => p.evaluate(() => (window as unknown as { mau: number[] }).mau); await expect.poll(async () => (await mau()).length, { timeout: 15_000 }).toBeGreaterThan(2);
  await p.getByRole('button', { name: 'Tùy chỉnh' }).click(); const say = p.getByTestId('sings'); await expect(say).toContainText('Đang dùng Nữ 1');
  await p.getByLabel(/^Giọng\s*Dùng cho mọi bài/).selectOption({ label: 'Nam trầm' }); await expect(say).toContainText(/Đang dùng Nam trầm, hát thấp hơn bản nhạc (một|hai) quãng tám/); await expect(p.locator('.apply')).toContainText('Đã áp dụng và lưu');
  const len = JSON.parse(readFileSync('src/voice/tram.json', 'utf8')).items.map((i: { main: number[] }) => i.main[1]) as number[];
  await expect.poll(async () => (await mau()).slice(-2).every((x) => len.some((l) => Math.abs(l - x) < 2)), { timeout: 15_000 }).toBe(true); await expect(p.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await p.getByRole('button', { name: 'Lưu và đóng' }).click(); await p.reload(); await p.getByRole('button', { name: 'Tùy chỉnh' }).click(); await expect(p.getByTestId('sings')).toContainText('Đang dùng Nam trầm');
});
