import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: 3, fullyParallel: true, reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4173', launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] } },
  webServer: [{ command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: true },
    { command: 'npx vite --host 127.0.0.1 --port 5173 --strictPort', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
    // AUDIVERIS_PATH trỏ tới Audiveris thật thì kiểm thử chạy thật; không có thì dùng kết quả thật đã lưu
    { command: 'node omr/server.mjs', url: 'http://127.0.0.1:8770', reuseExistingServer: false, env: { DEMKIANO_PORT: '8770', AUDIVERIS_PATH: process.env.AUDIVERIS_PATH ?? 'tests/fixtures/omr/audiveris-gia.mjs' } }],
});
