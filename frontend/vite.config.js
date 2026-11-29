import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    react(),
    tailwindcss(),
  ],

  // When running the SSR build (`vite build --ssr`), direct output to dist/server/
  // so the client bundle in dist/ is not overwritten.
  ...(isSsrBuild && {
    build: {
      outDir: 'dist/server',
      // Emit CommonJS-compatible output so Node can import it with dynamic import()
      rollupOptions: {
        output: {
          format: 'es',
        },
      },
    },
  }),

  // Guard browser-only globals that GSAP / Framer Motion access at module
  // evaluation time (e.g. `window`, `document`, `navigator`).
  // `ssr.noExternal` bundles them so Vite can apply the define transforms.
  ssr: {
    noExternal: ['framer-motion', 'gsap', '@gsap/react'],
  },

  define: {
    // Provide safe stubs only during SSR so animation libraries don't crash.
    // During the client build these are real browser globals — do NOT replace them.
    ...(isSsrBuild && {
      'typeof window': '"undefined"',
      'typeof document': '"undefined"',
      'typeof navigator': '"undefined"',
      'typeof performance': '"undefined"',
    }),
  },
}))
