// Dựng public/brand/maskable-512.png từ icon-512.png chính thức: node scripts/make-icons.mjs (cần Chrome, đặt CHROME_PATH)
// Chỉ thu còn 86% trên nền #080B12 để cả hình nằm trong vòng tròn an toàn 80%, không vẽ lại.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const src = readFileSync('public/brand/icon-512.png').toString('base64');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }), p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.setContent(`<style>*{margin:0}body{background:#080B12;display:grid;place-items:center;height:512px}</style><img width="440" height="440" src="data:image/png;base64,${src}">`);
await p.locator('img').evaluate((i) => i.decode()); await p.screenshot({ path: 'public/brand/maskable-512.png' }); await b.close();
