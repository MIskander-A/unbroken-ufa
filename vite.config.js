import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base keeps the built site portable: a domain root, a subfolder or a CDN path all work.
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
  },
});
