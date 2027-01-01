import { defineConfig } from 'vite';

export default defineConfig({
  base: './',                                   // works from any folder on a server
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
