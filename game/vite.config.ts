import { defineConfig } from 'vite';
import { stage } from './tools/stage.ts';
import pkg from './package.json' with { type: 'json' };

// base './' keeps every asset URL relative, which Capacitor's Android/iOS web
// root and a future Steam (Electron/Tauri) wrapper both require.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },   // the game's version, from package.json
  server: { port: 5173, strictPort: true },
  // The dev server serves all of public/; a build gets only what the game loads.
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000, copyPublicDir: false },
  plugins: [{
    name: 'stage-assets', apply: 'build',
    writeBundle(o) { const r = stage(o.dir!); console.log(`staged ${r.files} assets, ${(r.bytes / 1e6).toFixed(1)} MB`); },
  }],
});
