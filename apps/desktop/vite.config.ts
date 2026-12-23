import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite serves and bundles the interface that the Tauri shell renders.
//   - base './': relative asset URLs, as loaded from the app bundle;
//   - clearScreen false: keep Rust compiler output visible during `tauri dev`;
//   - fixed port + strictPort: must match `build.devUrl` in src-tauri/tauri.conf.json;
//   - src-tauri is not watched, so Rust edits never trigger a frontend reload.
export default defineConfig({
  plugins: [react()],
  base: './',
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
    fs: {
      // Bundled data lives in the repository-level data/ folder.
      allow: ['../..'],
    },
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Keep the entry chunk small: React and the pure TS engine get their own long-lived chunks.
        manualChunks(id) {
          if (
            id.includes('/node_modules/') &&
            (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/'))
          ) {
            return 'react-vendor';
          }
          if (id.includes('/packages/core/')) return 'core-engine';
          if (id.includes('/data/keyboards/')) return 'keyboard-data';
          return undefined;
        },
      },
    },
  },
});
