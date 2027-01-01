import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const URL8 = 'http://127.0.0.1:8770/', PRINT = 'tests/fixtures/omr/tiet-tau-tong-hop.png';
test.skip(process.platform === 'win32' && !process.env.AUDIVERIS_PATH, 'Windows không chạy trực tiếp được tệp .mjs đóng vai Audiveris');
async function openScan(p: Page, file?: string) {
  await p.goto(`${URL8}#tap`); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click();
  if (file) { await p.getByTestId('scanfile').setInputFiles(file); await expect(p.locator('.prepbox canvas')).toBeVisible(); await expect(p.getByRole('button', { name: /^Nhận dạng/ })).toBeEnabled(); }
}
/** Nhận dạng xong là đứng ở màn hình tập */
async function toPractice(p: Page) { await openScan(p, PRINT); await p.getByRole('button', { name: /^Nhận dạng/ }).click(); await expect(p.getByTestId('scan-note')).toContainText('Đã đọc xong 6 ô', { timeout: 50_000 }); await expect(p.locator('.scan')).toHaveCount(0); }
async function recognise(p: Page) { await toPractice(p); await p.getByRole('button', { name: 'Xem và sửa' }).click(); await expect(p.getByTestId('left')).toHaveText('6 ô, 1 ô nghi sai'); }

test('ảnh in vào thẳng màn hình tập, phát được cả bài, không phải duyệt', async ({ page: p }) => {
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await toPractice(p); await expect(p.getByTestId('scan-note')).toContainText('Có gợi ý chưa áp dụng ở ô 1.'); await expect(p.getByTestId('scan-note')).toContainText('Máy bỏ sót 1 khuông nhạc');
  await expect(p.getByTestId('range')).toContainText('Ô 0–5'); await expect(p.getByTestId('sound')).not.toContainText('Không hát');
  await p.getByRole('button', { name: 'Phát', exact: true }).click(); await expect(p.getByTestId('hud')).toHaveAttribute('data-kind', 'count', { timeout: 15_000 }); await expect(p.getByTestId('hud')).toHaveAttribute('data-kind', 'play', { timeout: 15_000 });
  await p.getByRole('button', { name: 'Tạm dừng' }).click(); await p.getByRole('button', { name: 'Đóng', exact: true }).click(); await expect(p.getByTestId('scan-note')).toHaveCount(0);
  // Tải lại trang vẫn còn bài
  await p.reload(); await expect(p.getByTestId('range')).toContainText('Ô 0–5'); await expect(p.getByTestId('notes')).toContainText('Máy bỏ sót 1 khuông nhạc'); expect(errs).toEqual([]);
});
test('PDF có trang trống ở giữa vẫn thành một bài liền', async ({ page: p }) => {
  await openScan(p, PRINT); for (const n of [2, 3]) { await p.getByTestId('scanfile').setInputFiles(PRINT); await expect(p.getByRole('button', { name: `Trang ${n}`, exact: true })).toBeVisible({ timeout: 15000 }); }
  await p.getByRole('button', { name: 'Nhận dạng 3 trang' }).click(); await expect(p.getByTestId('scan-note')).toContainText('Đã đọc xong 14 ô', { timeout: 50_000 }); await expect(p.getByTestId('scan-note')).toContainText('Trang 2 không có nhạc');
  await expect(p.getByTestId('range')).toContainText('Ô 1–14');
});
test('xem lại: sửa chùm ba, thêm ô bị sót rồi tập bằng bản đã sửa', async ({ page: p }) => {
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await recognise(p); const cur = p.getByTestId('cur');
  await p.getByRole('button', { name: 'Cả trang' }).click(); await expect(p.locator('.missed')).toHaveCount(1); await p.getByRole('button', { name: 'Cả trang' }).click();
  // Chỉ sửa khi được duyệt. Hoàn tác và giữ nguyên phải bảo toàn cảnh báo.
  await expect(cur).toHaveText('Ô 1'); await expect(p.getByTestId('guess')).toContainText('Đô5, Rê5, Mi5 là chùm ba'); await expect(p.locator('.strip .mbox.cur')).toHaveText('?');
  await p.getByRole('button', { name: 'Áp dụng cho ô này' }).click();
  await expect(p.getByTestId('doubt')).toHaveCount(0);
  await p.getByRole('button', { name: 'Hoàn tác' }).click();
  await p.getByRole('button', { name: 'Giữ nguyên', exact: true }).click(); await expect(p.getByTestId('guess')).toHaveCount(0); await expect(p.getByTestId('doubt')).toContainText('dài hơn số chỉ nhịp'); await expect(p.getByTestId('left')).toHaveText('6 ô, 1 ô nghi sai');
  for (const i of [0, 1, 2]) { await p.locator('.chips [role=option]').nth(i).click(); await p.getByRole('button', { name: 'chùm 3' }).click(); }
  await expect(p.getByTestId('doubt')).toHaveCount(0); await expect(p.getByTestId('left')).toHaveText('6 ô, không có ô nghi sai');
  // Khung đánh dấu chỉ nằm ở các ô của dòng đang xem
  await expect(p.locator('.engr .mbox')).toHaveCount(await p.locator('.strip .mbox').count());
  for (let i = 0; i < 6; i++) if (await p.getByRole('button', { name: 'Ô sau' }).isEnabled()) await p.getByRole('button', { name: 'Ô sau' }).click();
  await p.getByText('Sửa cả ô, cả bè').click(); await p.getByRole('button', { name: 'Thêm ô trống sau ô này' }).click(); await expect(cur).toHaveText('Ô 6');
  await p.getByRole('button', { name: 'Đổi thành nốt' }).click(); await p.getByRole('button', { name: 'Lên bậc' }).click(); await p.getByRole('button', { name: 'tròn', exact: true }).click();
  await expect(p.locator('.chips [role=option]')).toHaveText(/Đô5.*tròn/); await p.getByLabel('Tên bài').fill('Bài từ ảnh');
  await p.getByRole('button', { name: 'Dùng bản này để tập' }).click();
  await expect(p.locator('.scan')).toHaveCount(0); await expect(p.getByTestId('range')).toContainText('Ô 0–6');
  await expect(p.getByText('Đã lưu bài trên máy này.')).toBeVisible();
  // Bản đã sửa thay bản cũ trong kho, không để lại hai bài
  await p.getByRole('button', { name: 'Bài nhạc' }).click(); await expect(p.locator('.songs.mine li')).toHaveCount(1); await expect(p.getByRole('button', { name: 'Xem và sửa bản máy đọc' })).toBeVisible();
  await p.reload(); await expect(p.getByTestId('range')).toContainText('Ô 0–6'); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await expect(p.getByRole('button', { name: /^Bài từ ảnh/ })).toBeVisible();
  await p.getByRole('button', { name: 'Xóa Bài từ ảnh' }).click(); await p.getByRole('button', { name: 'Xóa thật Bài từ ảnh' }).click(); await expect(p.getByText('Bài của bạn')).toHaveCount(0);
  await expect(p.locator('.osmd svg').first()).toBeVisible(); expect(errs).toEqual([]);
});
test('sửa rồi hoàn tác trả về như cũ', async ({ page: p }) => {
  await recognise(p); await p.getByRole('button', { name: 'Ô trước' }).click(); await expect(p.locator('.chips [role=option]')).toHaveText(/Sol4/);
  await p.getByRole('button', { name: 'Lên bậc' }).click(); await expect(p.locator('.chips [role=option]')).toHaveText(/La4/);
  await p.getByRole('button', { name: 'Hoàn tác' }).click(); await expect(p.locator('.chips [role=option]')).toHaveText(/Sol4/);
});
test('nghe một ô có đếm vào nhịp và đọc nốt, tắt đếm vẫn đọc đúng nốt', async ({ page: p }) => {
  await p.addInitScript(() => { const o = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { const s = this.src; void fetch(s).then((r) => r.arrayBuffer()).then(async (b) => { const a = await new AudioContext().decodeAudioData(b), d = a.getChannelData(0); (window as unknown as { nghe: object[] }).nghe.push({ peak: d.reduce((m, x) => Math.max(m, Math.abs(x)), 0), sec: a.duration }); }); return o.call(this); }; (window as unknown as { nghe: object[] }).nghe = []; });
  await recognise(p); const heard = (n: number) => p.waitForFunction((n) => { const w = (window as unknown as { nghe: { peak: number; sec: number }[] }).nghe; return w.length >= n && w[n - 1]; }, n).then((h) => h.jsonValue() as Promise<{ peak: number; sec: number }>);
  await p.getByRole('button', { name: 'Nghe ô này' }).click(); const a = await heard(1); expect(a.peak).toBeGreaterThan(0.05);
  await p.getByRole('button', { name: 'Dừng nghe' }).click(); await p.getByLabel('Đếm vào trước khi đọc').uncheck(); await p.getByRole('button', { name: 'Nghe ô này' }).click(); const b = await heard(2);
  expect(b.peak).toBeGreaterThan(0.05); expect(b.sec).toBeGreaterThan(0.5); expect(a.sec - b.sec).toBeGreaterThan(1.2); // dài thêm đúng một ô đếm vào
});
test('tải MusicXML về, chỉnh ở ngoài rồi nhập lại', async ({ page: p }) => {
  await recognise(p); await p.getByRole('button', { name: 'Ô trước' }).click(); await p.getByText('Sửa cả ô, cả bè').click();
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Tải MusicXML' }).click()]);
  const xml = readFileSync((await d.path())!, 'utf8'); expect(xml).toContain('<score-partwise');
  await p.getByTestId('reup').setInputFiles({ name: 'sua.musicxml', mimeType: 'application/xml', buffer: Buffer.from(xml.replace('<step>G</step>', '<step>B</step>')) });
  await expect(p.locator('.chips [role=option]').first()).toHaveText(/Si4/); await expect(p.locator('.chips [role=option]')).toHaveCount(1);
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
test('không chạy từ dịch vụ local thì nói rõ cách mở, bản khuông năm dòng báo lý do', async ({ page: p }) => {
  await p.goto('/#tap'); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click();
  await p.getByTestId('scanfile').setInputFiles(PRINT); await expect(p.getByRole('note')).toContainText('DemKIANO.bat'); await p.getByRole('button', { name: /^Nhận dạng/ }).click();
  await expect(p.getByRole('alert')).toContainText('App không thấy nhạc số trong ảnh này', { timeout: 30_000 }); await expect(p.getByRole('note')).toContainText('DemKIANO.bat');
});
const SO = 'tests/fixtures/omr/nhac-so.png';
for (const [where, url] of [['bản web không có bộ đọc nào khác', '/'], ['dịch vụ trên máy tính', URL8]] as const) test(`nhạc số: tự nhận ra rồi vào tập ngay, ${where}`, async ({ page: p }) => {
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); const jobs: string[] = []; p.on('request', (r) => { if (r.method() === 'POST') jobs.push(r.url()); });
  await p.goto(`${url}#tap`); await p.getByRole('button', { name: 'Bài nhạc' }).click(); await p.getByRole('button', { name: 'Mở ảnh hoặc PDF bản in' }).click(); await p.getByTestId('scanfile').setInputFiles(SO);
  await p.getByRole('button', { name: /^Nhận dạng/ }).click(); await expect(p.getByTestId('scan-note')).toContainText('Đã đọc xong 17 ô', { timeout: 40_000 }); await expect(p.getByTestId('scan-note')).not.toContainText('nên xem lại');
  expect(jobs).toEqual([]); // không gửi ảnh đi đâu
  // Mặc định đọc Đồ Rê Mi với 1 là Đồ, dù bài ở giọng Si giáng
  await expect(p.getByTestId('hud')).toContainText('Sol3'); await expect(p.locator('.osmd svg').first()).toBeVisible();
  await p.getByRole('button', { name: 'Tùy chỉnh', exact: true }).click(); await p.getByRole('button', { name: 'Xướng âm', exact: true }).click(); await p.getByRole('button', { name: 'Số 1 2 3' }).click(); await expect(p.getByTestId('hud')).toContainText('5\u0323');
  await p.reload(); await expect(p.getByTestId('hud')).toContainText('5\u0323'); expect(errs).toEqual([]);
});
test('trang web lạ không gọi được dịch vụ', async ({ request: q }) => {
  const st = async (h: Record<string, string>) => (await q.get(`${URL8}api/omr/status`, { headers: h })).status();
  expect(await st({ 'x-demkiano': '1' })).toBe(200); expect(await st({})).toBe(403); expect(await st({ 'x-demkiano': '1', origin: 'http://la.example' })).toBe(403); expect(await st({ 'x-demkiano': '1', host: 'la.example:8770' })).toBe(403);
  expect((await q.get(`${URL8}..%2fpackage.json`)).status()).toBe(404);
});

test('PDF hai trang bìa rồi tới nhạc số mờ vẫn đọc đủ 17 ô', async ({ page: p }) => {
  const server = '../../omr/server.mjs';
  const { jpegsToPdf } = await import(server);
  const [blank, faint] = await p.evaluate(async (png) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d')!;
    const jpeg = () => c.toDataURL('image/jpeg', 0.98).split(',')[1]!;
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, c.width, c.height);
    const cover = jpeg();
    ctx.globalAlpha = 0.15; ctx.drawImage(img, 0, 0);
    return [cover, jpeg()] as const;
  }, readFileSync(SO).toString('base64'));
  const buffer = jpegsToPdf([blank, blank, faint].map((x) => Buffer.from(x, 'base64')));
  await openScan(p);
  await p.getByTestId('scanfile').setInputFiles({ name: 'mo.pdf', mimeType: 'application/pdf', buffer });
  await p.getByRole('button', { name: 'Nhận dạng 3 trang' }).click();
  await expect(p.getByTestId('scan-note')).toContainText('Đã đọc xong 17 ô', { timeout: 30000 });
  await expect(p.getByTestId('scan-note')).toContainText('Trang 1, 2');
  await expect(p.getByTestId('hud')).toContainText('Sol3');
});

test('hết dung lượng khi sửa bài quét vẫn giữ bản đã lưu', async ({ page: p }) => {
  await recognise(p);
  const titles = () => p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('demkiano');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise<string[]>((resolve, reject) => {
        const req = db.transaction('bai').objectStore('bai').getAll();
        req.onsuccess = () => resolve(req.result.map((x) => x.title));
        req.onerror = () => reject(req.error);
      });
    } finally { db.close(); }
  });
  await expect.poll(titles).toEqual(['tiet-tau-tong-hop']);
  await p.getByLabel('Tên bài').fill('Bản sửa chưa lưu');
  await p.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const req = put.apply(this, args);
      // Hủy giao dịch sau khi đã xếp lệnh ghi và xóa, trước khi commit.
      req.addEventListener('success', () => this.transaction.abort());
      return req;
    };
  });
  await p.getByRole('button', { name: 'Dùng bản này để tập' }).click();
  await expect(p.getByText(/Chưa lưu được bài/)).toBeVisible();
  await expect.poll(titles).toEqual(['tiet-tau-tong-hop']);
});
