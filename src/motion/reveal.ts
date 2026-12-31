/** Frase que se enciende al bajar y cifras del taxímetro que cuentan. */
import { $, $$, calm, clamp } from './util';

export function initStatement(): void {
  const el = $<HTMLElement>('.statement');
  if (calm.matches) return;
  const words = (el.textContent ?? '').trim().split(/\s+/);
  el.replaceChildren(...words.flatMap((w) => {
    const s = document.createElement('span');
    s.textContent = w;
    return [s, ' '];
  }));
  const spans = $$<HTMLElement>('span', el);
  let queued = false;
  const update = (): void => {
    queued = false;
    const r = el.getBoundingClientRect();
    const p = clamp((innerHeight * 0.88 - r.top) / (innerHeight * 0.42 + r.height * 0.5));
    spans.forEach((s, i) => s.classList.toggle('on', p * spans.length > i));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

export function initMeter(): void {
  if (calm.matches) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const el = e.target as HTMLElement;
      const end = Number(el.dataset.count);
      const t0 = performance.now();
      const run = (t: number): void => {
        const p = clamp((t - t0) / 900);
        el.textContent = String(Math.round(end * (1 - (1 - p) ** 3)));
        if (p < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    }
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => io.observe(el));
}
