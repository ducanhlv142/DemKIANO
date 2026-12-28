// Dựng lại các biểu tượng PNG từ public/icons/bieu-tuong.svg: node scripts/make-icons.mjs (cần Chrome, đặt CHROME_PATH)
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const svg = readFileSync('public/icons/bieu-tuong.svg', 'utf8'), square = svg.replace(' rx="112"', '');
// Biểu tượng che: nội dung nằm gọn trong vòng tròn an toàn 80%
const safe = square.replace('<g fill', '<g transform="translate(256 256) scale(.78) translate(-256 -240)" fill');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
for (const [name, size, s] of [['icon-192', 192, svg], ['icon-512', 512, svg], ['icon-che-512', 512, safe], ['apple-touch-icon', 180, square]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${s}`);
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await b.close();
