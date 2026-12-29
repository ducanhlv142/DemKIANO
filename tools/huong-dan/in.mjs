import { createRequire } from 'node:module'; import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }), p = await b.newPage();
await p.goto('file://' + resolve('sach.html')); await p.evaluate(() => document.fonts.ready);
// Trang nào có chữ tràn xuống chân trang thì báo
console.log(await p.evaluate(() => [...document.querySelectorAll('.pg')].map((s, i) => { const t = s.getBoundingClientRect(), f = s.querySelector('footer')?.getBoundingClientRect().top ?? t.bottom; const low = Math.max(...[...s.querySelectorAll(':scope>*:not(footer),:scope>*:not(footer) *')].filter((e) => !e.closest('.phone,.crop')).map((e) => e.getBoundingClientRect().bottom)); return `${i + 1}:${Math.round((f - low) / 3.78)}mm`; }).join(' ')));
await p.pdf({ path: process.argv[2], preferCSSPageSize: true, printBackground: true, tagged: true, outline: true }); await b.close();
