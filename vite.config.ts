/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import pkg from './package.json' with { type: 'json' }

const here = (p: string) => path.resolve(import.meta.dirname, p)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: {
    alias: { '@': here('src') },
  },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.js'],
    // Backend tests run tgcloud/ modules through the Cloudflare adapter on a local SQLite D1.
    alias: [
      { find: /^sdk\/db$/, replacement: here('cloudflare/sdk/db.js') },
      { find: /^sdk$/, replacement: here('cloudflare/sdk/index.js') },
    ],
  },
})
