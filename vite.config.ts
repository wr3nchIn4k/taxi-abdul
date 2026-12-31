import { defineConfig } from 'vite';
import { contentPlugin } from './plugins/content.ts';

export default defineConfig(({ mode }) => ({
  // Rutas relativas: funciona en cualquier hosting, también dentro de una subcarpeta.
  base: './',
  plugins: [contentPlugin(mode === 'publicar')],
}));
