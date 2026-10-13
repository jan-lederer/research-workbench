import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 1420, strictPort: true, proxy: { '/api': { target: 'http://127.0.0.1:4318', changeOrigin: true } } },
  clearScreen: false,
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'], setupFiles: ['./tests/setup.ts'], restoreMocks: true },
});
