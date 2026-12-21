import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  esbuild: {
    legalComments: 'none',
    drop: ['console', 'debugger']
  },
  build: {
    target: 'es2022',
    minify: 'esbuild',
    cssMinify: 'esbuild',
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/build/')) return 'three';
        }
      }
    }
  },
  server: {
    port: 5173,
    open: false
  }
});
