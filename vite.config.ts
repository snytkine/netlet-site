import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { minifyIndexHtml, obfuscateAppChunks } from './build/plugins.ts'

/**
 * Vite + Vitest configuration.
 *
 * Production builds are minified (JS/CSS by Vite, HTML by `minifyIndexHtml`) and our own code is
 * obfuscated (`obfuscateAppChunks`). Source maps stay off so nothing un-does the obfuscation, and
 * `console.*` calls are stripped. Vendor code lives in separate chunks (`vendor`, `three`) so the
 * obfuscator can leave it alone.
 *
 * `base` is the site root because the site is served from the custom domain https://netlet.app/.
 */
export default defineConfig(({ isSsrBuild }) => ({
  base: '/',
  // The static pages and the browser must agree on it; see the footer in Layout.tsx.
  define: { __BUILD_YEAR__: String(new Date().getFullYear()) },
  build: {
    chunkSizeWarningLimit: 700, // three.js is lazy loaded and inherently large
    sourcemap: false,
    rolldownOptions: {
      output: {
        minify: { compress: { dropConsole: true }, mangle: true },
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 20 },
            { name: 'vendor', test: /node_modules/, priority: 10 },
          ],
        },
      },
    },
  },
  // The build for Node only renders the static pages (build/prerender.ts) and is never published.
  plugins: [react(), ...(isSsrBuild ? [] : [minifyIndexHtml(), obfuscateAppChunks()])],
  test: {
    environment: 'jsdom',
    globals: false,
    globalSetup: './build/testSite.ts',
    setupFiles: ['./src/test/polyfills.ts', './src/test/setup.ts'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'build/**/*.ts'],
      exclude: ['src/main.tsx', 'src/test/**', 'src/**/*.test.{ts,tsx}', 'build/**/*.test.ts', 'build/testSite.ts', 'src/vite-env.d.ts'],
      reporter: ['text', 'html'],
    },
  },
}))
