// Kiểm tra DemKIANO.bat vừa chạy xong: trang mở được, Audiveris được tìm thấy và đọc được một trang nhạc in thật.
import { readFileSync } from 'node:fs';
const U = 'http://localhost:8765/', H = { 'x-demkiano': '1' }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const live = () => { if (process.argv[3]) try { process.kill(Number(process.argv[3]), 0); } catch { throw new Error('Tệp .bat đã thoát sớm'); } };
const until = async (name, min, f) => { const end = Date.now() + min * 60_000; for (;;) { live(); const r = await f().catch(() => null); if (r) { console.log(`Đạt: ${name}`); return r; } if (Date.now() > end) throw new Error(`Hết giờ: ${name}`); await wait(3000); } };
await until('trang chính', 9, async () => (await (await fetch(U)).text()).includes('<title>DemKIANO'));
const s = await (await fetch(`${U}api/omr/status`, { headers: H })).json(); console.log(s); if (!s.found) throw new Error('Không thấy Audiveris');
const jpg = readFileSync(process.argv[2]), n = Buffer.alloc(4); n.writeUInt32BE(jpg.length);
const j = await (await fetch(`${U}api/omr/jobs`, { method: 'POST', headers: H, body: Buffer.concat([n, jpg]) })).json(); console.log(j);
const r = await until('đọc xong trang nhạc', 6, async () => { const v = await (await fetch(`${U}api/omr/jobs/${j.id}`, { headers: H })).json(); return v.state === 'done' || v.state === 'failed' ? v : null; });
console.log(r); if (r.state !== 'done') throw new Error(r.error);
