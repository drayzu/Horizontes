import { defineConfig } from 'vite';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/Horizontes/' : '/', // it lives at drayzu.github.io/Horizontes/
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700, // three.js is most of it, and it is one piece anyway
  },
}));
