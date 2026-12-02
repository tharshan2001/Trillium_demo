import { copyFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * GitHub Pages serves no fallback for client-side routes, so a copy of
 * index.html is published as 404.html to make deep links and refreshes work.
 */
const spaFallback = () => ({
  name: 'spa-404-fallback',
  apply: 'build',
  closeBundle() {
    const index = path.resolve(import.meta.dirname, 'dist/index.html')
    if (existsSync(index)) copyFileSync(index, path.resolve(import.meta.dirname, 'dist/404.html'))
  },
})

export default defineConfig({
  // Set BASE_PATH (e.g. /Trillium_demo/) when hosting under a sub-path such as GitHub Pages.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss(), spaFallback()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: { port: 5173 },
})
