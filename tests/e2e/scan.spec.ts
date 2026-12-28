import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const URL8 = 'http://127.0.0.1:8770/', PRINT = 'tests/fixtures/omr/tiet-tau-tong-hop.png';
test.skip(process.platform === 'win32' && !process.env.AUDIVERIS_PATH, 'Windows không chạy trực tiếp được tệp .mjs đóng vai Audiveris');
async function openScan(p: Page, file?: string) {
  await p.goto(`${URL8}#tap`); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click();
  if (file) { await p.getByTestId('scanfile').setInputFiles(file); await expect(p.locator('.prepbox canvas')).toBeVisible(); await expect(p.getByRole('button', { name: /^Nhận dạng/ })).toBeEnabled(); }
}
async function recognise(p: Page) { await openScan(p, PRINT); await p.getByRole('button', { name: /^Nhận dạng/ }).click(); await expect(p.getByTestId('left')).toHaveText(/Còn 6\/6 ô chưa duyệt, 1 ô nghi sai/, { timeout: 50_000 }); }

test('ảnh in: nhận dạng, sửa chùm ba, thêm ô bị sót, duyệt hết rồi mới tập được', async ({ page: p }) => {
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await recognise(p);
  const use = p.getByRole('button', { name: 'Dùng bản này để tập' }), ok = p.getByRole('button', { name: 'Ô này đúng' }), cur = p.getByTestId('cur');
  await expect(use).toBeDisabled(); await expect(p.locator('.gap')).toContainText('Máy bỏ sót 1 khuông nhạc');
  await p.getByRole('button', { name: 'Cả trang' }).click(); await expect(p.locator('.missed')).toHaveCount(1); await p.getByRole('button', { name: 'Cả trang' }).click();
  // "Cả dòng đúng" không được duyệt hộ ô đang nghi sai
  await p.getByRole('button', { name: 'Cả dòng đúng' }).click(); await expect(p.getByTestId('left')).toHaveText(/Còn 1\/6/); await expect(cur).toHaveText('Ô 1');
  await expect(p.getByTestId('doubt')).toContainText('dài hơn số chỉ nhịp');
  for (const i of [0, 1, 2]) { await p.locator('.chips [role=option]').nth(i).click(); await p.getByRole('button', { name: 'chùm 3' }).click(); }
  await expect(p.getByTestId('doubt')).toHaveCount(0); await ok.click(); await expect(p.getByTestId('left')).toHaveText('Đã duyệt mọi ô');
  await expect(use).toBeDisabled(); // còn khuông bị sót chưa xác nhận
  for (let i = 0; i < 6; i++) if (await p.getByRole('button', { name: 'Ô sau' }).isEnabled()) await p.getByRole('button', { name: 'Ô sau' }).click();
  await p.getByText('Sửa cả ô, cả bè').click(); await p.getByRole('button', { name: 'Thêm ô trống sau ô này' }).click(); await expect(cur).toHaveText('Ô 6');
  await p.getByRole('button', { name: 'Đổi thành nốt' }).click(); await p.getByRole('button', { name: 'Lên bậc' }).click(); await p.getByRole('button', { name: 'tròn', exact: true }).click();
  await expect(p.locator('.chips [role=option]')).toHaveText(/Đô5.*tròn/); await ok.click();
  await p.getByLabel('Tôi đã xem chỗ bị sót').check(); await p.getByLabel('Tên bài').fill('Bài từ ảnh');
  await use.click();
  await expect(p.locator('.scan')).toHaveCount(0); await expect(p.getByTestId('range')).toContainText('Ô 0–6');
  await expect(p.getByText('Đã lưu bài trên máy này.')).toBeVisible();
  // Tải lại trang vẫn còn bài, khỏi phải duyệt lại
  await p.reload(); await expect(p.getByTestId('range')).toContainText('Ô 0–6'); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await expect(p.getByRole('button', { name: /^Bài từ ảnh/ })).toBeVisible();
  await p.getByRole('button', { name: 'Xóa Bài từ ảnh' }).click(); await p.getByRole('button', { name: 'Xóa Bài từ ảnh' }).click(); await expect(p.getByText('Bài đã lưu trên máy')).toHaveCount(0);
  await expect(p.locator('.osmd svg').first()).toBeVisible(); expect(errs).toEqual([]);
});
test('sửa một ô đã duyệt thì phải duyệt lại, hoàn tác trả về như cũ', async ({ page: p }) => {
  await recognise(p); await p.getByRole('button', { name: 'Ô này đúng' }).click(); await expect(p.getByTestId('left')).toHaveText(/Còn 5\/6/);
  await p.getByRole('button', { name: 'Ô trước' }).click(); await expect(p.getByTestId('cur')).toHaveText(/đã duyệt/); await expect(p.locator('.chips [role=option]')).toHaveText(/Sol4/);
  await p.getByRole('button', { name: 'Lên bậc' }).click(); await expect(p.locator('.chips [role=option]')).toHaveText(/La4/); await expect(p.getByTestId('left')).toHaveText(/Còn 6\/6/);
  await p.getByRole('button', { name: 'Hoàn tác' }).click(); await expect(p.locator('.chips [role=option]')).toHaveText(/Sol4/); await expect(p.getByTestId('cur')).toHaveText(/đã duyệt/);
});
test('nghe một ô phát ra tiếng thật', async ({ page: p }) => {
  await p.addInitScript(() => { const o = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { (window as unknown as { nghe: string }).nghe = this.src; return o.call(this); }; });
  await recognise(p); await p.getByRole('button', { name: 'Nghe ô này' }).click(); await p.waitForFunction(() => 'nghe' in window);
  const r = await p.evaluate(async () => { const b = await (await fetch((window as unknown as { nghe: string }).nghe)).arrayBuffer(), a = await new AudioContext().decodeAudioData(b), d = a.getChannelData(0); return { peak: d.reduce((m, x) => Math.max(m, Math.abs(x)), 0), sec: a.duration }; });
  expect(r.peak).toBeGreaterThan(0.05); expect(r.sec).toBeGreaterThan(0.5); expect(r.sec).toBeLessThan(8);
});
test('tải MusicXML về, chỉnh ở ngoài rồi nhập lại, phải duyệt lại từ đầu', async ({ page: p }) => {
  await recognise(p); await p.getByRole('button', { name: 'Ô này đúng' }).click(); await p.getByText('Sửa cả ô, cả bè').click();
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Tải MusicXML' }).click()]);
  const xml = readFileSync((await d.path())!, 'utf8'); expect(xml).toContain('<score-partwise');
  await p.getByTestId('reup').setInputFiles({ name: 'sua.musicxml', mimeType: 'application/xml', buffer: Buffer.from(xml.replace('<step>G</step>', '<step>B</step>')) });
  await expect(p.locator('.chips [role=option]').first()).toHaveText(/Si4/); await expect(p.locator('.chips [role=option]')).toHaveCount(1); await expect(p.getByTestId('left')).toHaveText(/Còn 6\/6/);
  await p.getByTestId('reup').setInputFiles({ name: 'hong.musicxml', mimeType: 'application/xml', buffer: Buffer.from('<score-partwise><part') });
  await expect(p.locator('.fix .hint[role=status]')).not.toBeEmpty(); await expect(p.locator('.chips [role=option]')).toHaveText(/Si4/);
});
test('xoay, chỉnh nghiêng, cắt và dừng giữa chừng', async ({ page: p }) => {
  await openScan(p, PRINT); const c = p.locator('.prepbox canvas'), box = async () => (await c.boundingBox())!;
  await expect.poll(async () => { const a = await box(); return a.height > a.width; }).toBe(true);
  await p.getByRole('button', { name: 'Xoay phải' }).click(); await expect.poll(async () => { const b = await box(); return b.width > b.height; }).toBe(true); await p.getByRole('button', { name: 'Xoay trái' }).click(); await expect.poll(async () => { const b = await box(); return b.width < b.height; }).toBe(true);
  const h = p.getByRole('button', { name: 'Góc dưới phải vùng cắt' }), b = (await h.boundingBox())!, v = await box();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(v.x + v.width * 0.9, v.y + v.height / 2, { steps: 5 }); await p.mouse.up();
  const r = (await p.locator('.croprect').boundingBox())!; expect(r.height / v.height).toBeCloseTo(0.5, 1);
  await p.getByRole('button', { name: /^Nhận dạng/ }).click(); await p.getByRole('button', { name: 'Dừng' }).click(); await expect(c).toBeVisible(); await expect(p.locator('.gap[role=alert]')).toHaveCount(0);
});
test('không chạy từ dịch vụ local thì nói rõ cách mở, không có nút bấm giả', async ({ page: p }) => {
  await p.goto('/#tap'); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click();
  await p.getByTestId('scanfile').setInputFiles(PRINT); await expect(p.getByRole('note')).toContainText('DemKIANO.bat'); await expect(p.getByRole('button', { name: /^Nhận dạng/ })).toBeDisabled();
});
test('trang web lạ không gọi được dịch vụ', async ({ request: q }) => {
  const st = async (h: Record<string, string>) => (await q.get(`${URL8}api/omr/status`, { headers: h })).status();
  expect(await st({ 'x-demkiano': '1' })).toBe(200); expect(await st({})).toBe(403); expect(await st({ 'x-demkiano': '1', origin: 'http://la.example' })).toBe(403); expect(await st({ 'x-demkiano': '1', host: 'la.example:8770' })).toBe(403);
  expect((await q.get(`${URL8}..%2fpackage.json`)).status()).toBe(404);
});
