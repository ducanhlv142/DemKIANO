import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "npm run build" ra bản web thường; "npm run build:mot-tep" ra một tệp HTML mở được bằng cách bấm đúp.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react()],
  build: mode === 'single' ? { outDir: 'dist-single', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 20_000 } : { outDir: 'dist', chunkSizeWarningLimit: 3000 },
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'] },
}));
