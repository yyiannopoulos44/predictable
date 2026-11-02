import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative asset paths, so the built `dist/` folder opens by double-click
  // from anywhere — a USB stick, a shared drive, a machine without Node.
  base: './',
  plugins: [react(), tailwindcss()],
})
