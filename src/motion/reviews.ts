/** Mazo de reseñas: la de delante se aparta con el dedo, las flechas o el teclado. */
import { $, $$, calm } from './util';

export function initReviews(): void {
  const deck = $<HTMLElement>('.deck');
  const arrows = $<HTMLElement>('.arrows');
  const cards = $$<HTMLElement>('.review', deck);
  if (cards.length < 2) return;
  deck.classList.add('stacked');
  arrows.hidden = false;
  let top = 0;

  const paint = (): void => cards.forEach((c, i) => {
    const depth = (i - top + cards.length) % cards.length;
    c.style.setProperty('--d', String(Math.min(depth, 3)));
    c.style.zIndex = String(cards.length - depth);
    c.inert = depth > 0;
    c.classList.toggle('front-card', depth === 0);
  });

  let busy = false;
  const move = (dir: number, side = -dir): void => {
    if (busy) return;
    const out = cards[dir > 0 ? top : (top - 1 + cards.length) % cards.length]!;
    top = (top + dir + cards.length) % cards.length;
    if (calm.matches) { paint(); return; }
    busy = true;
    const away = `translateX(${side * 115}%) rotate(${side * 9}deg)`;
    const from = getComputedStyle(out).transform;
    if (dir < 0) { out.style.zIndex = '99'; paint(); out.style.zIndex = '99'; }
    const a = out.animate(dir > 0 ? [{ transform: from }, { transform: away }] : [{ transform: away }, { transform: 'none' }], { duration: dir > 0 ? 260 : 420, easing: dir > 0 ? 'ease-in' : 'cubic-bezier(.16,1,.3,1)' });
    a.onfinish = () => { out.style.transform = ''; paint(); busy = false; };
  };

  $$<HTMLButtonElement>('button', arrows).forEach((b) => b.addEventListener('click', () => move(Number(b.dataset.dir))));
  deck.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') move(1);
    if (e.key === 'ArrowLeft') move(-1);
  });

  let start: number | null = null;
  let dx = 0;
  deck.addEventListener('pointerdown', (e) => {
    if (busy) return;
    start = e.clientX;
    dx = 0;
    deck.setPointerCapture(e.pointerId);
  });
  deck.addEventListener('pointermove', (e) => {
    if (start === null) return;
    dx = e.clientX - start;
    const c = cards[top]!;
    c.style.transition = 'none';
    c.style.transform = `translateX(${dx}px) rotate(${dx * 0.03}deg)`;
  });
  const end = (): void => {
    if (start === null) return;
    start = null;
    const c = cards[top]!;
    c.style.transition = '';
    if (Math.abs(dx) > 70) move(1, Math.sign(dx));
    else c.style.transform = '';
  };
  deck.addEventListener('pointerup', end);
  deck.addEventListener('pointercancel', end);
  paint();
}
