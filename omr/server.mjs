// Dịch vụ local nối app với Audiveris. Chỉ dùng thư viện có sẵn của Node.
//   node omr/server.mjs            chỉ máy này mở được
//   node omr/server.mjs --lan      điện thoại cùng Wi-Fi mở được, có mã trên địa chỉ
// Audiveris (AGPL-3.0) do người dùng tự cài và chạy thành tiến trình riêng; app không đóng gói kèm.
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(process.env.DEMKIANO_DIST ?? join(HERE, '..', 'dist'));
const PORT = Number(process.env.DEMKIANO_PORT ?? 8765);
const LAN = process.argv.includes('--lan');
const OPEN = process.argv.includes('--open');
const CODE = LAN ? randomBytes(4).toString('hex') : '';
/** Dấu của mã nguồn do DemKIANO.bat truyền vào, để lần bấm sau biết bản đang chạy có cũ không */
const BAN = /^[0-9a-f]{16}$/.test(process.env.DEMKIANO_DAU ?? '') ? process.env.DEMKIANO_DAU : '';
const MAX = 60_000_000, TIMEOUT = Number(process.env.DEMKIANO_OMR_TIMEOUT ?? 15 * 60_000);
/** Bản đã thử thật với app */
const TESTED = '5.11.0', MINIMUM = [5, 6];

function findAudiveris() {
  const env = process.env.AUDIVERIS_PATH;
  const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const list = [env, ...pf.flatMap((p) => [join(p, 'Audiveris', 'Audiveris.exe'), join(p, 'Audiveris', 'bin', 'Audiveris.exe')]),
    '/opt/audiveris/bin/Audiveris', '/Applications/Audiveris.app/Contents/MacOS/Audiveris'];
  return list.find((p) => p && existsSync(p) && statSync(p).isFile()) ?? null;
}
function versionOf(exe) {
  const d = dirname(exe);
  for (const f of [join(d, 'app', 'Audiveris.cfg'), join(d, '..', 'lib', 'app', 'Audiveris.cfg'), join(d, '..', 'app', 'Audiveris.cfg')])
    try { const v = /app-version=([\d.]+)/.exec(readFileSync(f, 'utf8'))?.[1]; if (v) return v; } catch { /* thử chỗ khác */ }
  return null;
}
function status() {
  const path = findAudiveris(), version = path && versionOf(path);
  const v = version?.split('.').map(Number);
  return { found: !!path, version, tested: TESTED, tooOld: !!v && (v[0] < MINIMUM[0] || (v[0] === MINIMUM[0] && v[1] < MINIMUM[1])) };
}

/** Gói các trang JPEG thành PDF, 300 điểm ảnh mỗi inch để Audiveris dựng lại đúng từng điểm ảnh. */
export function jpegsToPdf(pages) {
  const parts = [Buffer.from('%PDF-1.4\n')], off = []; let len = parts[0].length;
  const obj = (head, body) => { const n = off.length + 1; const b = Buffer.concat([Buffer.from(`${n} 0 obj\n${head}`), ...(body ? [Buffer.from('\nstream\n'), body, Buffer.from('\nendstream')] : []), Buffer.from('\nendobj\n')]); off.push(len); len += b.length; parts.push(b); return n; };
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj('<</Type/Catalog/Pages 2 0 R>>'); obj(`<</Type/Pages/Count ${n}/Kids[${kids}]>>`);
  pages.forEach((jpg, i) => {
    const { w, h, comps } = jpegSize(jpg), W = (w * 72) / 300, H = (h * 72) / 300, k = 3 + i * 3;
    obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${k + 1} 0 R>>>>/Contents ${k + 2} 0 R>>`);
    obj(`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/${comps === 1 ? 'DeviceGray' : 'DeviceRGB'}/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
    const c = Buffer.from(`${W} 0 0 ${H} 0 0 cm /I Do`); obj(`<</Length ${c.length}>>`, c);
  });
  parts.push(Buffer.from(`xref\n0 ${off.length + 1}\n0000000000 65535 f \n${off.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${off.length + 1}/Root 1 0 R>>\nstartxref\n${len}\n%%EOF`));
  return Buffer.concat(parts);
}
export function jpegSize(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Không phải JPEG');
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) throw new Error('JPEG hỏng');
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), comps: b[i + 9] };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('JPEG hỏng');
}

const STEPS = ['LOAD', 'BINARY', 'SCALE', 'GRID', 'HEADERS', 'STEM_SEEDS', 'BEAMS', 'LEDGERS', 'HEADS', 'STEMS', 'REDUCTION', 'CUE_BEAMS', 'TEXTS', 'MEASURES', 'CHORDS', 'CURVES', 'SYMBOLS', 'LINKS', 'RHYTHMS', 'PAGE'];
let work = '';
const jobs = new Map(); let running = null; const queue = [];

function addJob(pages) {
  work ||= mkdtempSync(join(tmpdir(), 'demkiano-omr-'));
  const id = randomBytes(8).toString('hex'), dir = join(work, id), out = join(dir, 'out');
  mkdirSync(out, { recursive: true });
  const input = join(dir, 'ban-nhac.pdf');
  writeFileSync(input, jpegsToPdf(pages));
  const job = { id, dir, out, input, pages: pages.length, state: 'queued', error: null, proc: null, files: [] };
  jobs.set(id, job); queue.push(job);
  while (jobs.size > 6) { const old = [...jobs.values()].find((j) => j.state !== 'queued' && j.state !== 'running'); if (!old) break; drop(old); }
  next(); return job;
}
function next() {
  if (running) return;
  const job = queue.shift(); if (!job) return;
  const exe = findAudiveris();
  if (!exe) { job.state = 'failed'; job.error = 'Không tìm thấy Audiveris.'; next(); return; }
  running = job; job.state = 'running';
  // Dòng nhạc lùi đầu dòng không có nghĩa là sang bài khác, nên tắt cách cắt bài theo lề
  const p = job.proc = spawn(exe, ['-batch', '-export', '-constant', 'org.audiveris.omr.sheet.ProcessingSwitches.indentations=false', '-output', job.out, '--', job.input], { stdio: 'ignore', windowsHide: true, detached: process.platform !== 'win32' });
  const timer = setTimeout(() => { job.error = 'Nhận dạng quá lâu nên đã dừng.'; kill(job); }, TIMEOUT);
  let ended = false;
  const done = async (why) => {
    if (ended) return; ended = true; job.proc = null;
    if (!why && job.state === 'running' && !job.error) await exportAround(job, exe);
    clearTimeout(timer); running = null; job.proc = null;
    if (job.state === 'cancelled') { rmSync(job.dir, { recursive: true, force: true }); jobs.delete(job.id); }
    else {
      job.files = walk(job.out).filter((f) => /\.(mxl|omr)$/i.test(f));
      const ok = job.files.some((f) => /\.mxl$/i.test(f)) && job.files.some((f) => /\.omr$/i.test(f));
      job.state = ok && !job.error ? 'done' : 'failed';
      if (!ok) job.error ??= explain(readLog(job)) ?? (why ? `Không chạy được Audiveris: ${why}` : 'Audiveris không nhận ra bản nhạc nào trong ảnh.');
    }
    next();
  };
  p.on('error', (e) => void done(e.message)); p.on('exit', () => void done());
}
/**
 * Có trang bìa hoặc trang trống thì Audiveris đọc xong các trang khác nhưng không chịu xuất MusicXML.
 * Xuất lại từng cụm trang liền nhau, mỗi cụm một thư mục vì Audiveris đặt trùng tên các phần.
 */
async function exportAround(job, exe) {
  const files = walk(job.out), omr = files.find((f) => /\.omr$/i.test(f)); if (!omr || files.some((f) => /\.mxl$/i.test(f))) return;
  const bad = new Set([...readLog(job).matchAll(/Sheet \S*#(\d+) flagged as invalid/g)].map((m) => Number(m[1]))), runs = [];
  for (let n = 1; n <= job.pages; n++) if (!bad.has(n)) { if (n > 1 && !bad.has(n - 1)) runs.at(-1).push(n); else runs.push([n]); }
  if (!bad.size) return;
  for (const [k, run] of runs.entries()) {
    if (job.state !== 'running' || job.error) return;
    const dir = join(job.dir, `cum-${k}`), to = join(job.out, `phan-${String(k + 1).padStart(3, '0')}`), src = join(dir, 'ban-nhac.omr');
    mkdirSync(dir); mkdirSync(to); copyFileSync(omr, src);
    await new Promise((ok) => { const q = job.proc = spawn(exe, ['-batch', '-export', '-output', dir, '-sheets', ...run.map(String), '--', src], { stdio: 'ignore', windowsHide: true, detached: process.platform !== 'win32' }); q.on('error', ok); q.on('exit', ok); });
    walk(dir).filter((f) => /\.mxl$/i.test(f)).forEach((f, i) => copyFileSync(f, join(to, `phan-${String(k + 1).padStart(3, '0')}-${i + 1}.mxl`)));
  }
}
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
function readLog(job) { try { return walk(job.out).filter((f) => f.endsWith('.log')).map((f) => readFileSync(f, 'utf8')).join('\n'); } catch { return ''; } }
function explain(log) {
  if (/too low|low interline|resolution/i.test(log)) return 'Ảnh có độ phân giải quá thấp. Hãy chụp gần hơn hoặc quét ở 300 DPI.';
  if (/too (large|many) .*pixel|pixels.*(limit|max)/i.test(log)) return 'Ảnh quá lớn. Hãy cắt bớt phần thừa.';
  if (/no staff|no staves|no regularly spaced|not .*(music|score)/i.test(log)) return 'Không tìm thấy khuông nhạc nào trong ảnh. Hãy kiểm tra ảnh đã xoay đúng chiều và đủ nét.';
  return null;
}
function progress(job) {
  const log = readLog(job), seen = [...log.matchAll(/StepMonitoring \d+\s*\|\s*([A-Z_]+)/g)].map((m) => STEPS.indexOf(m[1])).filter((i) => i >= 0);
  let page = 0, last = STEPS.length; for (const s of seen) { if (s < last) page++; last = s; }
  return seen.length ? Math.min(0.99, (Math.max(0, page - 1) + (last + 1) / STEPS.length) / job.pages) : 0;
}
function kill(job) {
  const p = job.proc; if (!p?.pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/t', '/f'], { windowsHide: true });
  else try { process.kill(-p.pid, 'SIGKILL'); } catch { p.kill('SIGKILL'); }
}
function drop(job) {
  if (job.state === 'running') { job.state = 'cancelled'; kill(job); return; }
  const i = queue.indexOf(job); if (i >= 0) queue.splice(i, 1);
  rmSync(job.dir, { recursive: true, force: true }); jobs.delete(job.id);
}
const view = (j) => ({ id: j.id, state: j.state, error: j.error, progress: j.state === 'running' ? progress(j) : j.state === 'done' ? 1 : 0, files: j.files.map((f, i) => ({ i, name: f.split(sep).pop() })) });

function body(req) {
  return new Promise((ok, no) => {
    const c = []; let n = 0;
    req.on('data', (d) => { n += d.length; if (n > MAX) { no(Object.assign(new Error('Các trang quá lớn (giới hạn 60 MB).'), { code: 413 })); req.resume(); } else c.push(d); });
    req.on('end', () => ok(Buffer.concat(c))); req.on('error', no);
  });
}
/** Nhiều trang trong một yêu cầu: [4 byte độ dài][JPEG]… */
export function splitPages(b) {
  const out = [];
  for (let i = 0; i < b.length;) { if (i + 4 > b.length) throw new Error('Dữ liệu trang bị cắt.'); const n = b.readUInt32BE(i); i += 4; if (!n || i + n > b.length) throw new Error('Dữ liệu trang bị cắt.'); const p = b.subarray(i, i + n); jpegSize(p); out.push(p); i += n; }
  if (!out.length || out.length > 40) throw new Error('Cần từ 1 đến 40 trang.');
  return out;
}
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Trang web lạ không được gọi vào đây: kiểm Host (chống DNS rebinding), Origin và tiêu đề riêng. */
function allowed(req) {
  const host = req.headers.host ?? '', origin = req.headers.origin;
  if (!LAN && !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host)) return false;
  if (origin && origin !== `http://${host}`) return false;
  const h = req.headers['x-demkiano']; if (typeof h !== 'string') return false;
  return !LAN || same(h, CODE);
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };

/** Trang mở đầu. Trình duyệt giữ bản cũ để tập ngoại tuyến, nên đổi sang bản mới ở đây trước khi vào app.
 *  Không đổi khi một tab khác đang tập; quá một phút hoặc có lỗi thì vẫn vào app, ở đó còn nút Cập nhật. */
const OPENING = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Đang mở DemKIANO</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17211f;color:#f4f1e8;font:18px system-ui,sans-serif}</style><p id="p">Đang mở DemKIANO...</p>
<script type="module">
const go = () => location.replace('/' + location.search), late = setTimeout(go, 60000);
const busy = () => new Promise((ok) => { const c = new BroadcastChannel('demkiano'); c.onmessage = (e) => { if (e.data === 'dang-tap') { c.close(); ok(true); } }; c.postMessage('ai-dang-tap'); setTimeout(() => { c.close(); ok(false); }, 1500); });
const reach = (w, want) => new Promise((ok) => { const f = () => { if (w.state === want || w.state === 'redundant') ok(w.state === want); }; w.addEventListener('statechange', f); f(); });
try {
  const reg = await navigator.serviceWorker?.getRegistration('/');
  if (reg?.active && !(await busy())) {
    await reg.update();
    const w = reg.installing ?? reg.waiting;
    if (w) { document.getElementById('p').textContent = 'Đang chuyển sang bản mới...'; if (w.state !== 'installing' || await reach(w, 'installed')) { w.postMessage({ k: 'doi-ban' }); await reach(w, 'activated'); } }
  }
} catch { /* vào app với bản đang có */ }
clearTimeout(late); go();
</script></html>`;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://x'), path = decodeURIComponent(url.pathname);
    res.setHeader('x-content-type-options', 'nosniff');
    if (path.startsWith('/api/')) {
      if (!allowed(req)) return json(res, 403, { error: LAN ? 'Sai mã truy cập. Hãy mở đúng địa chỉ mà cửa sổ dịch vụ in ra.' : 'Bị từ chối.' });
      if (path === '/api/omr/status' && req.method === 'GET') return json(res, 200, status());
      if (path === '/api/omr/jobs' && req.method === 'POST') {
        if (!findAudiveris()) return json(res, 409, { error: 'Chưa tìm thấy Audiveris trên máy.' });
        let pages; try { pages = splitPages(await body(req)); } catch (e) { return json(res, e.code ?? 400, { error: e.message }); }
        return json(res, 202, view(addJob(pages)));
      }
      const m = /^\/api\/omr\/jobs\/([0-9a-f]{16})(?:\/files\/(\d+))?$/.exec(path), job = m && jobs.get(m[1]);
      if (!job) return json(res, 404, { error: 'Không còn lượt nhận dạng này.' });
      if (m[2] !== undefined) { const f = job.files[Number(m[2])]; if (!f) return json(res, 404, { error: 'Không có tệp.' }); res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }); return createReadStream(f).pipe(res); }
      if (req.method === 'DELETE') { drop(job); return json(res, 200, { ok: true }); }
      return json(res, 200, view(job));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    if (path === '/mo') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); return res.end(OPENING); }
    if (BAN) res.setHeader('x-demkiano-ban', BAN);
    const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
    if (!file.startsWith(DIST + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end('Không có'); }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': /[\\/](assets|giong)[\\/]/.test(file) ? 'max-age=31536000, immutable' : 'no-cache' });
    return createReadStream(file).pipe(res);
  } catch (e) { if (!res.headersSent) json(res, 500, { error: String(e?.message ?? e) }); else res.end(); }
});
function bye() { for (const j of jobs.values()) kill(j); if (work) rmSync(work, { recursive: true, force: true }); process.exit(0); }

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.on('SIGINT', bye); process.on('SIGTERM', bye); process.on('SIGHUP', bye);
  if (!existsSync(join(DIST, 'index.html'))) { console.error('Chưa có bản dựng trong thư mục dist. Chạy: npm install; npm run build'); process.exit(1); }
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Cổng ${PORT} đang bận. Có thể dịch vụ đã mở sẵn: http://localhost:${PORT}` : e.message); process.exit(1); });
  server.listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => {
    const s = status(), local = `http://localhost:${PORT}/${LAN ? `?ma=${CODE}` : ''}`;
    console.log(`DemKIANO: ${local}`);
    if (LAN) for (const a of Object.values(networkInterfaces()).flat()) if (a && a.family === 'IPv4' && !a.internal) console.log(`Điện thoại cùng Wi-Fi: http://${a.address}:${PORT}/?ma=${CODE}`);
    console.log(!s.found ? 'Chưa thấy Audiveris. Cài từ https://github.com/Audiveris/audiveris/releases hoặc đặt biến AUDIVERIS_PATH.' : `Audiveris ${s.version ?? '(không rõ phiên bản)'}${s.tooOld ? ' quá cũ, cần 5.6 trở lên' : s.version === TESTED ? '' : `, app mới thử với ${TESTED}`}`);
    console.log('Đóng cửa sổ này để tắt.');
    if (OPEN) { const first = local.replace(`:${PORT}/`, `:${PORT}/mo`), [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', first]] : process.platform === 'darwin' ? ['open', [first]] : ['xdg-open', [first]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => undefined).unref(); }
  });
}
