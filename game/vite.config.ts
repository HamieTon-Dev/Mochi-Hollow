import { defineConfig } from 'vite';

// base './' keeps every asset URL relative, which Capacitor's Android/iOS web
// root and a future Steam (Electron/Tauri) wrapper both require.
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 }
});
