import { defineConfig } from 'vite';

// Relative base so the build works on any host or sub-path (GitHub Pages, Netlify, cPanel…)
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
});
