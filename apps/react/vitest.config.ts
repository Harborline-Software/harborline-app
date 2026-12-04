import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // The shared nav.rail snapshot (tests/fixtures/nav-rail.html) is read with ?raw, which Vite refuses outside the allowed roots.
  server: { fs: { allow: ['.', '../../tests/fixtures'] } },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: './src/test-setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
