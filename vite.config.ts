import { cpSync, existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// pdf.js cần các tệp giải mã JBIG2/JPEG2000 (hay gặp trong PDF quét) ở địa chỉ cố định.
for (const d of ['wasm', 'cmaps', 'standard_fonts']) if (!existsSync(`public/pdfjs/${d}`)) cpSync(`node_modules/pdfjs-dist/${d}`, `public/pdfjs/${d}`, { recursive: true });

// "npm run build" ra bản web thường; "npm run build:mot-tep" ra một tệp HTML mở được bằng cách bấm đúp.
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'single' ? false : 'public',
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react()],
  build: mode === 'single' ? { outDir: 'dist-single', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 20_000 } : { outDir: 'dist', chunkSizeWarningLimit: 3000 },
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'] },
}));
