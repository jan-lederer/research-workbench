import { defineConfig } from '@playwright/test';

// Start the Rust adapter and Vite first. Point the Rust adapter at a disposable DB.
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:1420', viewport: { width: 1440, height: 1000 }, trace: 'retain-on-failure' },
  reporter: 'list',
});
