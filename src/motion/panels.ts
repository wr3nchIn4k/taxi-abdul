/** Puntos sobre el coche y carrusel de reseñas. */
import { $, $$, calm } from './util';

export function initCar(): void {
  const spots = $$<HTMLButtonElement>('.spot');
  const notes = $$<HTMLElement>('[data-note]');
  const show = (i: number): void => {
    spots.forEach((s, n) => s.setAttribute('aria-pressed', String(n === i)));
    notes.forEach((el, n) => { el.hidden = n !== i; });
  };
  spots.forEach((s, i) => {
    s.addEventListener('click', () => show(i));
    s.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(i); });
  });
}

export function initRail(): void {
  const rail = $<HTMLElement>('.rail');
  const buttons = $$<HTMLButtonElement>('.arrows button');
  const move = (dir: number): void => {
    const step = rail.firstElementChild?.getBoundingClientRect().width ?? 300;
    rail.scrollBy({ left: dir * step, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const sync = (): void => {
    const max = rail.scrollWidth - rail.clientWidth;
    $<HTMLElement>('.arrows').hidden = max < 8;
    buttons[0]!.disabled = rail.scrollLeft < 8;
    buttons[1]!.disabled = rail.scrollLeft > max - 8;
  };
  buttons.forEach((b) => b.addEventListener('click', () => move(Number(b.dataset.dir))));
  rail.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(rail);
}
