import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// pdf.js cần các tệp giải mã JBIG2/JPEG2000 (hay gặp trong PDF quét) ở địa chỉ cố định.
for (const d of ['wasm', 'cmaps', 'standard_fonts']) if (!existsSync(`public/pdfjs/${d}`)) cpSync(`node_modules/pdfjs-dist/${d}`, `public/pdfjs/${d}`, { recursive: true });

const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
/** Mã bản dựng: DEMKIANO_BAN nếu có, không thì mã commit, không có git thì chỉ còn số phiên bản. */
function build(): string {
  if (process.env.DEMKIANO_BAN) return process.env.DEMKIANO_BAN;
  try { return `${version} (${execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()})`; } catch { return version; }
}
/** Bản một tệp không có manifest hay biểu tượng đi kèm, nên bỏ các thẻ trỏ tới chúng. */
const bare: Plugin = { name: 'bo-the-pwa', transformIndexHtml: { order: 'pre', handler: (h) => h.replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\n/g, '') } };
const pwa = () => VitePWA({
  strategies: 'injectManifest', srcDir: 'src/pwa', filename: 'sw.ts', injectRegister: false, includeManifestIcons: false, manifestFilename: 'manifest.webmanifest',
  manifest: {
    id: '/', name: 'DemKIANO', short_name: 'DemKIANO', description: 'Trợ lý bắt nhịp và xướng âm', lang: 'vi', dir: 'ltr', start_url: './', scope: './', display: 'standalone',
    background_color: '#330812', theme_color: '#4a0718', categories: ['music', 'education'],
    icons: [{ src: 'brand/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'brand/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'brand/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  },
  injectManifest: {
    globPatterns: ['index.html', 'assets/*.{js,css,woff2}', 'giong/{nu,nam,dem,dem_nam}-*.bin', 'brand/*.{png,svg,ico}'],
    // Phần đọc ảnh nặng nên không nằm trong bộ ngoại tuyến; sw.ts giữ lại khi được dùng tới
    globIgnores: ['assets/ScanFlow-*', 'assets/pdf*', 'assets/worker-*', 'assets/opencv-*', 'assets/ort*'],
    maximumFileSizeToCacheInBytes: 5_000_000, dontCacheBustURLsMatching: /(assets|giong)\//,
  },
});

// "npm run build" ra bản web; "npm run build:mot-tep" ra một tệp HTML mở được bằng cách bấm đúp.
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'single' ? false : 'public',
  define: { __BAN_DUNG__: JSON.stringify(build()) },
  // Bản WebGPU của onnxruntime nặng 28 MB, quá cỡ Cloudflare nhận; app chỉ dùng bản WebAssembly
  resolve: { alias: { 'onnxruntime-web/webgpu': 'onnxruntime-web/wasm' } },
  worker: { format: 'es' },
  plugins: mode === 'single' ? [react(), bare, viteSingleFile()] : [react(), pwa()],
  build: mode === 'single' ? { outDir: 'dist-single', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 20_000 }
    : { outDir: 'dist', chunkSizeWarningLimit: 3000, rolldownOptions: { output: { assetFileNames: (a) => (a.names[0]?.endsWith('.bin') ? 'giong/[name]-[hash][extname]' : 'assets/[name]-[hash][extname]') } } },
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'] },
}));
