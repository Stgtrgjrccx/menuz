import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { defineConfig } from 'vite';

// The clickable live-floor preview with sample data: npx vite build -c vite.floor-demo.config.ts
export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: false,
  build: { outDir: 'dist-floor-demo', emptyOutDir: true, rollupOptions: { input: resolve(__dirname, 'floor-demo.html') } },
});
