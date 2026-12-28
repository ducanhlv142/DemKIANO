#!/usr/bin/env node
// Đóng vai Audiveris khi máy kiểm thử không cài: trả lại kết quả thật đã lưu của bản in "Tiết tấu tổng hợp".
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const a = process.argv, out = join(a[a.indexOf('-output') + 1], 'ban-nhac'), here = dirname(fileURLToPath(import.meta.url));
if (basename(a.at(-1)) !== 'ban-nhac.pdf') process.exit(2);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'ban-nhac.log'), 'INFO StepMonitoring 100 | GRID\n');
setTimeout(() => { for (const x of ['mxl', 'omr']) copyFileSync(join(here, `tiet-tau-tong-hop.${x}`), join(out, `ban-nhac.${x}`)); }, Number(process.env.GIA_CHAM ?? 1200));
