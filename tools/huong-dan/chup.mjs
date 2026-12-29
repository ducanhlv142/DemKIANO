// Chụp hình cho sách hướng dẫn: node chup.mjs tap | node chup.mjs anh. Kèm tọa độ các chỗ cần đánh dấu.
import { createRequire } from 'node:module'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const U = process.env.APP ?? 'http://127.0.0.1:4173/', which = process.argv[2], out = {}; mkdirSync('hinh', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
const c = await b.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'vi-VN', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
const btn = (n, o = {}) => p.getByRole('button', { name: n, ...o }), T = (t) => p.getByTestId(t), h = (x) => p.locator(`[data-h=${x}]`), W = (ms) => p.waitForTimeout(ms);
async function shot(name, marks = {}) { const m = {}; for (const [k, l] of Object.entries(marks)) { const r = await l.first().boundingBox(); if (!r) console.log('THIẾU', name, k); else m[k] = [r.x, r.y, r.width, r.height].map(Math.round); } await p.screenshot({ path: `hinh/${name}.jpg`, quality: 88, type: 'jpeg' }); out[name] = m; }
const turn = (t) => p.waitForFunction((x) => document.querySelector('[data-h=turn]')?.textContent === x, t, { timeout: 60000, polling: 30 });
const sheet = () => p.locator('.sheet').last();
try {
  await p.goto(U); await p.evaluate(() => document.fonts.ready);
  if (which === 'tap') {
    await p.getByText('Sẵn sàng tập ngoại tuyến').first().waitFor({ timeout: 60000 }).catch(() => 0); await W(500);
    await shot('dau', { thu: btn(/^Tập thử ngay/), anh: btn('Mở ảnh hoặc PDF bản in'), mau: btn(/^Gió qua đồi/), help: btn(/^Trợ giúp/) });
    await btn(/^Trợ giúp/).click(); await W(500); await shot('trogiup'); await btn('Xong').click(); await W(400);
    await btn(/^Tập thử ngay/).click();
    await turn('Đếm lấy đà'); await W(1500); await shot('dem', { hud: T('hud') });
    await turn('Nghe mẫu'); await W(1400); await shot('mau', { hud: T('hud') });
    await turn('Đến bạn chơi'); await W(1300); await shot('ban', { hud: T('hud') });
    await btn('Tạm dừng').click(); await W(500);
    await btn(/^Bài nhạc/).click(); await W(500); await shot('baimau', { hai: btn(/^Bài kiểm tra nhịp/) }); await T('file').setInputFiles('khuc-hoan-ca.musicxml'); await btn('Lưu trên máy này').click(); await p.getByText('Đã lưu bài trên máy này.').waitFor(); await p.getByText('Đã lưu bài trên máy này.').waitFor({ state: 'detached' });
    await p.waitForFunction(() => document.querySelector('.osmd svg')); await W(800);
    const key = { phat: btn('Phát', { exact: true }), doan: T('range'), tocdo: T('tempo'), cach: T('mode'), am: T('sound'), dau: btn('Về đầu đoạn A'), lap: btn('Lặp', { exact: true }), ve: btn('Về màn hình đầu'), ten: btn(/^Bài nhạc/), chinh: btn('Tùy chỉnh') };
    await shot('sansang', key);
    await key.phat.click(); await turn('Chơi cùng'); await W(1700);
    await shot('dangtap', { turn: h('turn'), note: h('main'), den: h('lamps'), dung: btn('Tạm dừng'), ve: key.ve, vach: h('track') });
    await btn('Tạm dừng').click(); await W(500); await shot('dung', { tiep: btn('Tiếp tục', { exact: true }), dau: key.dau });
    await T('tempo').click(); await W(500); await shot('tocdo0'); await btn('75%').click(); await W(300);
    await shot('tocdo', { cham: btn('Chậm hơn'), nhanh: btn('Nhanh hơn'), muc: btn('75%'), goc: btn('Gốc'), xong: btn('Xong') }); await btn('Gốc').click(); await btn('Xong').click(); await W(400);
    await T('range').click(); await W(400); for (let i = 0; i < 12; i++) await btn('Lùi ô cuối').click(); await W(400);
    await shot('doan', { tu: p.getByRole('textbox', { name: 'Ô đầu' }), tubox: p.locator('.field').nth(0), denbox: p.locator('.field').nth(1), ca: btn('Tập cả bài'), xong: btn('Xong') });
    await btn('Xong').click(); await W(500); await shot('doanxong', { lap: key.lap, doan: T('range') });
    await T('range').click(); await btn('Tập cả bài').click(); await btn('Xong').click(); await W(400);
    await T('mode').click(); await W(500); await shot('cach', { dan: btn('Dẫn nhịp', { exact: true }), mau: btn('Mẫu rồi tập', { exact: true }), xong: btn('Xong') }); await btn('Xong').click(); await W(400);
    await T('sound').click(); await W(500); await shot('am', { hat: btn('Tắt Xướng âm'), dan: btn('Tắt Đàn mẫu phần tôi'), dem: btn('Tắt Bè đệm'), phach: btn('Tắt Tiếng phách'), gdem: btn('Tắt Giọng đếm'), keo: p.getByRole('slider', { name: 'Âm lượng Xướng âm' }), giong: btn(/^Giọng xướng âm/), xong: btn('Xong') });
    await btn(/^Giọng xướng âm/).click(); await W(700); await shot('giong'); await btn('Xong').click(); await W(500);
    await btn('Tùy chỉnh').click(); await W(400); await btn('Hiển thị').click(); await W(300); await p.getByRole('group', { name: 'Cỡ khuông nhạc' }).getByRole('button', { name: 'Lớn', exact: true }).click(); await W(1200);
    await shot('chinh', { tab: btn('Hiển thị'), co: p.getByRole('group', { name: 'Cỡ khuông nhạc' }), nhe: p.getByRole('group', { name: 'Chuyển động nền' }), luu: btn('Lưu và đóng') });
    await btn('Lưu và đóng').click(); await W(900); await shot('chulon');
    await btn('Về màn hình đầu').click(); await W(900); await shot('dau2', { tiep: btn(/^Tập tiếp/) });
  } else {
    await btn('Mở ảnh hoặc PDF bản in').click(); await p.getByText('Chọn ảnh hoặc PDF').waitFor(); await W(900); await shot('chon', { chon: p.locator('.dropbox') });
    await T('scanfile').setInputFiles({ name: 'Khúc hoan ca.png', mimeType: 'image/png', buffer: readFileSync('nhac.png') }); const nd = btn(/^Nhận dạng/); await p.locator('.prepbox canvas').waitFor(); await p.waitForFunction(() => ![...document.querySelectorAll('.rfoot .gold')].some((x) => x.disabled)); await W(800);
    await shot('trang', { nhan: nd, them: btn('Thêm trang'), xoay: btn('Xoay phải') }); const t = Date.now(); await nd.click();
    await p.getByText(/^Đang đọc trang/).waitFor({ timeout: 90000 }); await W(800); await shot('doc');
    await T('scan-note').waitFor({ timeout: 280000 }); console.log('đọc', (Date.now() - t) / 1000, 'giây:', await T('scan-note').innerText()); await W(1200);
    await shot('docxong', { bao: T('scan-note'), phat: btn('Phát', { exact: true }), xem: btn('Xem và sửa') });
    await btn('Đóng', { exact: true }).click(); await btn('Về màn hình đầu').click(); await W(900);
    const s = p.locator('.songs.mine'); await s.scrollIntoViewIfNeeded(); await p.locator('.home').evaluate((e) => e.scrollTo(0, 210)).catch(() => 0); await W(400); await shot('daluu', { bai: p.locator('.songs.mine .song'), xoa: p.locator('.songs.mine .del') });
  }
} catch (e) { console.log(e.message.slice(0, 900)); await p.screenshot({ path: 'hinh/loi.jpg', type: 'jpeg' }); }
writeFileSync(`hinh/${which}.json`, JSON.stringify(out)); await b.close();
