/**
 * ABDUL gigante. Cada letra se ensancha (eje `wdth` de la fuente) cuando el
 * cursor o el dedo pasa cerca y las demás se encogen, así el total siempre mide
 * lo mismo que la pantalla.
 */
import { $, $$, approach, calm, clamp, loopWhileVisible } from './util';

const MIN = 50;
const MAX = 150;

export function initWord(): void {
  const word = $<HTMLElement>('.word');
  const hero = $<HTMLElement>('.hero');
  const spans = $$<HTMLElement>('span', word);
  let widths: [number, number, number][] = []; // ancho por letra a wdth 50, 100 y 150, en em
  let base = 100;
  let size = 0;
  let W = 0;
  let pointer: number | null = null;
  const now = spans.map(() => 100);

  const widthAt = (i: number, a: number): number => {
    const [n, m, x] = widths[i] ?? [1, 1, 1];
    return a < 100 ? n + ((m - n) * (a - MIN)) / 50 : m + ((x - m) * (a - 100)) / 50;
  };
  const total = (axes: number[]): number => axes.reduce((s, a, i) => s + widthAt(i, a), 0);
  const paint = (): void => spans.forEach((s, i) => { s.style.fontVariationSettings = `"wdth" ${now[i]!.toFixed(1)}`; });

  const measure = (): void => {
    word.style.fontSize = '200px';
    widths = spans.map(() => [0, 0, 0]);
    [MIN, 100, MAX].forEach((axis, k) => {
      spans.forEach((s) => { s.style.fontVariationSettings = `"wdth" ${axis}`; });
      spans.forEach((s, i) => { widths[i]![k as 0 | 1 | 2] = s.getBoundingClientRect().width / 200; });
    });
    W = word.clientWidth;
    // En móvil, letras estrechas y altas; en pantallas anchas, al revés.
    base = clamp(58 + (W / hero.clientHeight) * 34, 60, 118);
    size = W / total(spans.map(() => base));
    word.style.fontSize = `${size}px`;
    // En vertical sobra alto: la palabra se estira hasta media distancia con la furgoneta.
    const portrait = hero.clientHeight / W;
    word.style.transform = `scaleY(${clamp(portrait * 0.92, 1, 1.9).toFixed(2)})`;
    now.fill(base);
    paint();
  };

  /** Busca cuánto hay que encoger el conjunto para que quepa exacto. */
  const fit = (raw: number[]): number[] => {
    let lo = -120;
    let hi = 120;
    let out = raw;
    for (let n = 0; n < 14; n++) {
      const d = (lo + hi) / 2;
      out = raw.map((a) => clamp(a - d, MIN, MAX));
      if (total(out) * size > W) lo = d;
      else hi = d;
    }
    return out;
  };

  const start = (): void => {
    measure();
    new ResizeObserver(() => { if (word.clientWidth !== W) measure(); }).observe(hero);
    if (calm.matches) return;
    hero.addEventListener('pointermove', (e) => { pointer = e.clientX; });
    hero.addEventListener('pointerleave', () => { pointer = null; });

    loopWhileVisible(hero, (t, dt) => {
      // Sin cursor, una ola lenta recorre la palabra.
      const x = pointer ?? W * (0.5 + 0.55 * Math.sin(t / 2400));
      const force = pointer === null ? 38 : 85;
      let left = 0;
      const raw = spans.map((_, i) => {
        const w = widthAt(i, now[i]!) * size;
        const d = (left + w / 2 - x) / (W * 0.16);
        left += w;
        return base + force * Math.exp(-d * d);
      });
      fit(raw).forEach((target, i) => { now[i] = approach(now[i]!, target, 7, dt); });
      paint();
    });
  };
  document.fonts.load('800 100px "Anybody Variable"', 'ABDUL').then(start, start);
}
