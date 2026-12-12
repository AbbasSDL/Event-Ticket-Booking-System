import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  const { EVENTIDE_API_TARGET } = loadEnv(mode, process.cwd(), 'EVENTIDE_')
  const backend = EVENTIDE_API_TARGET || 'http://127.0.0.1:8000'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: { '/api': backend, '/media': backend },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/tests/setup.ts',
    },
  }
})
