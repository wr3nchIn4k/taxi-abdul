/** Mete el contenido en index.html al compilar y genera abdul.vcf. */
import type { Plugin } from 'vite';
import { content, missing } from '../src/content.ts';
import { renderBody, renderHead, renderVcf } from '../src/render.ts';

export function contentPlugin(publishing: boolean): Plugin {
  const pending = missing(content);
  return {
    name: 'abdul-content',
    buildStart() {
      if (!pending.length) return;
      const list = pending.map((p) => `  - ${p}`).join('\n');
      if (publishing) this.error(`No se puede publicar, faltan datos:\n${list}`);
      this.warn(`Vista previa. Faltan datos:\n${list}`);
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html
        .replace('<!--app-head-->', () => renderHead(content, publishing))
        .replace('<!--app-body-->', () => renderBody(content)),
    },
    configureServer(server) {
      server.middlewares.use('/abdul.vcf', (_req, res) => {
        res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
        res.end(renderVcf(content));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'abdul.vcf', source: renderVcf(content) });
    },
  };
}
