import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, extname } from 'node:path';

const DIST = 'node_modules/.demo';
/** Junta la compilación en un único HTML (demo/index.html) para enseñar la web sin hosting. */
const mime = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const dataUri = async (path) =>
  `data:${mime[extname(path)]};base64,${(await readFile(join(DIST, path))).toString('base64')}`;

const replaceAsync = async (text, re, fn) => {
  const parts = await Promise.all([...text.matchAll(re)].map((m) => fn(...m)));
  return text.replace(re, () => parts.shift());
};

let html = await readFile(`${DIST}/index.html`, 'utf8');
const js = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/);
const css = html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/);

let styles = await readFile(join(DIST, css[1]), 'utf8');
// Solo los alfabetos que usa la web en español.
styles = styles.replace(/@font-face\s*{[^}]*(vietnamese|cyrillic|extra|latin-ext)[^}]*}/g, '');
styles = await replaceAsync(styles, /url\((?:"|')?\.\/([^)"']+)(?:"|')?\)/g, async (_, f) => `url(${await dataUri(join('assets', f))})`);
const code = (await readFile(join(DIST, js[1]), 'utf8')).replace(/<\/script/g, '<\\/script');

html = html.replace(js[0], '').replace(css[0], () => `<style>${styles}</style>`)
  .replace('</body>', () => `<script type="module">${code}</script>\n</body>`)
  .replace(/ srcset="[^"]*"\s*sizes="[^"]*"/g, '');
html = await replaceAsync(html, /(src|href)="(?:\.\/)?((?:img\/)?[\w-]+\.(?:webp|svg))"/g, async (_, a, f) => `${a}="${await dataUri(f)}"`);
await mkdir('demo', { recursive: true });
await writeFile('demo/index.html', html);
console.log(`demo/index.html, ${Math.round(html.length / 1024)} KB`);
