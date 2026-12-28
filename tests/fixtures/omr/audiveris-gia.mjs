#!/usr/bin/env node
// Đóng vai Audiveris khi máy kiểm thử không cài: trả lại kết quả thật đã lưu.
// Một trang: bản in "Tiết tấu tổng hợp". Ba trang: "Piano hai khuông", trang trống, "Piano hai khuông";
// giống bản thật, gặp trang trống thì chỉ ghi .omr, phải gọi lại với -sheets mới có MusicXML.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const a = process.argv, dir = a[a.indexOf('-output') + 1], out = join(dir, 'ban-nhac'), here = dirname(fileURLToPath(import.meta.url)), input = a.at(-1);
if (basename(input) === 'ban-nhac.omr') { copyFileSync(join(here, `hai-phan-${a[a.indexOf('-sheets') + 1]}.mxl`), join(dir, 'ban-nhac.mxl')); process.exit(0); }
if (basename(input) !== 'ban-nhac.pdf' || a.at(-2) !== '--') process.exit(2);
const three = readFileSync(input, 'latin1').includes('/Count 3/');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'ban-nhac.log'), `INFO StepMonitoring 100 | GRID\n${three ? 'INFO SheetStub 1194 | Sheet ban-nhac#2 flagged as invalid.\n' : ''}`);
setTimeout(() => {
  if (three) { copyFileSync(join(here, 'hai-phan.omr'), join(out, 'ban-nhac.omr')); process.exitCode = 1; return; }
  for (const x of ['mxl', 'omr']) copyFileSync(join(here, `tiet-tau-tong-hop.${x}`), join(out, `ban-nhac.${x}`));
}, Number(process.env.GIA_CHAM ?? 1200));
