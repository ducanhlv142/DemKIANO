import { unzipSync } from 'fflate';
import { LIMITS } from '../config';

export class ImportError extends Error {
  constructor(message: string, readonly hint?: string) { super(message); this.name = 'ImportError'; }
}
const AUDIVERIS = 'Bản này không đọc được ảnh hay PDF. Hãy chạy app từ thư mục đầy đủ bằng DemKIANO.bat, hoặc tự mở tệp bằng Audiveris (miễn phí), sửa nốt sai, xuất MusicXML rồi nhập vào đây.';

function decode(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  const head = new TextDecoder('latin1').decode(b.subarray(0, 200));
  const enc = /encoding\s*=\s*["']([\w-]+)["']/.exec(head)?.[1] ?? 'utf-8';
  try { return new TextDecoder(enc.toLowerCase().startsWith('utf-16') ? 'utf-8' : enc).decode(b); }
  catch { throw new ImportError(`Bảng mã "${enc}" không được hỗ trợ.`, 'Hãy xuất lại tệp bằng bảng mã UTF-8.'); }
}

/** Đọc tệp theo nội dung thực, không tin vào phần mở rộng. Trả về chuỗi MusicXML chưa phân tích. */
export function extractXml(bytes: Uint8Array, name = ''): string {
  if (bytes.length === 0) throw new ImportError('Tệp rỗng.');
  if (bytes.length > LIMITS.fileBytes) throw new ImportError(`Tệp lớn hơn ${LIMITS.fileBytes / 1e6} MB.`, 'Hãy tách bản nhạc thành các phần nhỏ hơn.');
  const magic = String.fromCharCode(...bytes.subarray(0, 8));
  if (magic.startsWith('%PDF') || magic.startsWith('\x89PNG') || magic.startsWith('\xff\xd8\xff')) throw new ImportError('Đây là ảnh hoặc PDF, chưa phải bản nhạc dạng dữ liệu.', AUDIVERIS);
  if (magic.startsWith('MThd')) throw new ImportError('Đây là tệp MIDI, chưa được hỗ trợ.', 'Mở tệp bằng MuseScore, kiểm tra lại khuông rồi xuất MusicXML.');
  if (magic.startsWith('PK')) return fromMxl(bytes, name);
  const text = decode(bytes);
  if (!/^\uFEFF?\s*</.test(text)) throw new ImportError('Tệp không phải MusicXML.', 'App đọc được .musicxml, .xml và .mxl.');
  return text;
}

function fromMxl(bytes: Uint8Array, name: string): string {
  let total = 0, count = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => {
        total += f.originalSize; count++;
        if (total > LIMITS.unzippedBytes || count > LIMITS.zipEntries) throw new ImportError(`Tệp nén bung ra quá lớn (giới hạn ${LIMITS.unzippedBytes / 1e6} MB, ${LIMITS.zipEntries} mục).`);
        return /\.(xml|musicxml)$/i.test(f.name);
      },
    });
  } catch (e) {
    if (e instanceof ImportError) throw e;
    throw new ImportError('Tệp .mxl bị hỏng, không giải nén được.', 'Hãy xuất lại tệp từ phần mềm soạn nhạc.');
  }
  if (Object.values(files).reduce((s, f) => s + f.length, 0) > LIMITS.unzippedBytes) throw new ImportError('Tệp nén bung ra quá lớn.');
  const container = files['META-INF/container.xml'];
  if (!container) throw new ImportError(/\.mscz$/i.test(name) ? 'Đây là tệp MuseScore (.mscz).' : 'Tệp nén thiếu META-INF/container.xml nên không phải .mxl hợp lệ.', 'Mở bằng MuseScore rồi chọn xuất MusicXML.');
  const doc = parseXml(decode(container), 'container.xml');
  const root = [...doc.getElementsByTagName('*')].filter((e) => e.localName === 'rootfile')
    .find((e) => { const t = e.getAttribute('media-type'); return !t || t === 'application/vnd.recordare.musicxml+xml' || t === 'application/vnd.recordare.musicxml'; });
  const path = root?.getAttribute('full-path');
  if (!path) throw new ImportError('container.xml không chỉ ra bản nhạc nào.');
  if (/^[a-z]+:|^\/|\.\./i.test(path)) throw new ImportError(`container.xml trỏ ra ngoài tệp ("${path}"), app từ chối mở.`);
  const file = files[path];
  if (!file) throw new ImportError(`container.xml trỏ tới "${path}" nhưng tệp đó không có trong gói.`);
  return decode(file);
}

/** Phân tích XML an toàn: bỏ DOCTYPE chuẩn, từ chối thực thể tự khai báo. */
export function parseXml(text: string, what = 'tệp'): Document {
  if (/<!ENTITY/i.test(text)) throw new ImportError(`Trong ${what} có khai báo thực thể (ENTITY). App từ chối vì lý do an toàn.`);
  const clean = text.replace(/^\uFEFF/, '').replace(/<!DOCTYPE[^>[]*(\[[^\]]*\])?[^>]*>/i, '');
  const doc = new DOMParser().parseFromString(clean, 'application/xml');
  const err = doc.getElementsByTagName('parsererror')[0];
  if (err) throw new ImportError(`XML trong ${what} bị lỗi cú pháp.`, 'Tệp có thể chưa tải đủ hoặc đã bị sửa hỏng. Hãy tải hoặc xuất lại tệp rồi mở lần nữa.');
  return doc;
}
