// Lấy mô hình đọc bản nhạc của homr cho trang web: node scripts/lay-mo-hinh.mjs [thư mục dist]
// Tải từ trang phát hành của homr, kiểm SHA-256, cắt thành phần 20 MB (Cloudflare nhận tối đa 25 MiB mỗi tệp). Chỉ dùng thư viện có sẵn của Node.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const PART = 20_000_000, list = JSON.parse(readFileSync(new URL('../vendor/homr-web/models.json', import.meta.url), 'utf8'));
const kho = process.env.DEMKIANO_MO_HINH ?? '.mo-hinh', out = join(process.argv[2] ?? 'dist', 'doc-nhac');
const sha = (b) => createHash('sha256').update(b).digest('hex');
/** Lấy một tệp trong ZIP theo mục lục ở cuối tệp */
function unzip(b, name) {
  const end = b.lastIndexOf(Buffer.from('504b0506', 'hex')); let p = b.readUInt32LE(end + 16);
  for (let i = b.readUInt16LE(end + 10); i > 0; i--) {
    const n = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42), size = b.readUInt32LE(p + 20);
    if (b.toString('utf8', p + 46, p + 46 + n).split('/').pop() === name) { const s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), d = b.subarray(s, s + size); return b.readUInt16LE(p + 10) === 8 ? inflateRawSync(d) : d; }
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  throw new Error(`Trong tệp tải về không có ${name}`);
}
async function get(m) {
  const f = join(kho, m.onnx);
  if (existsSync(f)) { const b = readFileSync(f); if (sha(b) === m.sha256) return b; }
  console.log(`Đang tải mô hình ${m.name} (${Math.round(m.bytes / 1e6)} MB)...`);
  for (let i = 1; ; i++) try {
    const r = await fetch(list.release + m.release); if (!r.ok) throw new Error(`máy chủ trả ${r.status}`);
    const z = Buffer.from(await r.arrayBuffer()); if (sha(z) !== m.releaseSha256) throw new Error('tệp không khớp mã kiểm tra');
    const b = unzip(z, m.onnx); if (sha(b) !== m.sha256) throw new Error('mô hình không khớp mã kiểm tra');
    mkdirSync(kho, { recursive: true }); writeFileSync(`${f}.tam`, b); renameSync(`${f}.tam`, f); return b;
  } catch (e) { if (i >= 3) throw new Error(`Không tải được mô hình ${m.name}: ${e.message}`, { cause: e }); await new Promise((r) => setTimeout(r, 3000)); }
}
/** Dựng mô hình đã sửa từ mô hình gốc: công thức là các đoạn chép nguyên [vị trí, độ dài] và vài đoạn byte mới (base64). Xem tools/mo-hinh. */
function sua(m, b) {
  if (!m.recipe) return { b, sha256: m.sha256 };
  const ops = JSON.parse(readFileSync(new URL(`../vendor/homr-web/${m.recipe.file}`, import.meta.url), 'utf8'));
  const r = Buffer.concat(ops.map((o) => (typeof o === 'string' ? Buffer.from(o, 'base64') : b.subarray(o[0], o[0] + o[1]))));
  if (sha(r) !== m.recipe.sha256) throw new Error(`Không dựng được mô hình ${m.name}`);
  return { b: r, sha256: m.recipe.sha256 };
}
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const models = [];
for (const m of list.models) {
  const { b, sha256 } = sua(m, await get(m)), parts = [];
  for (let i = 0; i < b.length; i += PART) { const n = `${m.name}-${sha256.slice(0, 12)}-${parts.length}.bin`; writeFileSync(join(out, n), b.subarray(i, i + PART)); parts.push(n); }
  models.push({ name: m.name, bytes: b.length, parts });
}
writeFileSync(join(out, 'danh-sach.json'), JSON.stringify({ models }));
console.log(`Đã có bộ đọc bản nhạc trong ${out}`);
