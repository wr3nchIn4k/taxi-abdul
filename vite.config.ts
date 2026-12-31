import { defineConfig } from 'vite';
import { contentPlugin } from './plugins/content.ts';

export default defineConfig(({ mode }) => ({
  // Rutas relativas: funciona en cualquier hosting, también dentro de una subcarpeta.
  base: './',
  plugins: [contentPlugin(mode === 'publicar')],
  // La demo va en un solo archivo: sin trozos de JS sueltos y con el modelo 3D dentro.
  ...(mode === 'demo' && {
    build: {
      outDir: 'node_modules/.demo',
      emptyOutDir: true,
      assetsInlineLimit: (file: string) => file.endsWith('.bin'),
      rolldownOptions: { output: { codeSplitting: false } },
    },
  }),
}));
