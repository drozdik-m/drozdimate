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
      // which picks up the built Storybook in storybook- static /.
    entries: ['index.html'],
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Lets modules write `@use 'mixins' as *;` without relative paths
        loadPaths: ['src/styles'],
      },
    },
  },
  server: {
    proxy: {
      // Proxy API calls to the app service
      '/api': {
        target: process.env.SERVER_HTTPS || process.env.SERVER_HTTP,
        changeOrigin: true
      }
    }
  }
});
