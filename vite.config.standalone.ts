import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

/**
 * Builds one self-contained HTML file that opens by double-click.
 *
 * The ordinary build cannot: a browser refuses to fetch a `type="module"`
 * script over `file://`, whatever the paths look like. Inlining the script
 * into the page sidesteps the fetch entirely.
 */
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: { outDir: 'standalone', assetsInlineLimit: 100_000_000 },
})
