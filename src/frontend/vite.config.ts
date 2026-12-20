import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    // Scan only the app entry; by default Vite crawls every *.html under the root,
    // which picks up the built Storybook in storybook-static/.
    entries: ['index.html'],
  },
  server: {
    // The realm's redirect URIs name this port exactly, so Vite must not fall back to another one.
    // Aspire passes PORT for its unproxied endpoint; outside Aspire the default applies.
    port: Number(process.env.PORT ?? 5173),
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.SERVER_HTTPS ?? process.env.SERVER_HTTP,
        // The host header stays localhost:5173 and X-Forwarded-* carry the scheme.
        // The server then builds OIDC redirect URIs and sets cookies for the browser's origin, not its own.
        changeOrigin: false,
        secure: false,
        xfwd: true,
      },
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Lets modules write `@use 'mixins' as *;` without relative paths
        loadPaths: ['src/styles'],
      },
    },
  },
});
