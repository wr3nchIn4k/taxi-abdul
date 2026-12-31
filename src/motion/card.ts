/** Tarjeta de visita: se inclina con el cursor y se gira con el botón o al tocarla. */
import { $, calm } from './util';

export function initCard(): void {
  const scene = $<HTMLElement>('.card-scene');
  const card = $<HTMLElement>('.card');
  const button = $<HTMLButtonElement>('#girar');
  const front = $<HTMLElement>('.front', card);
  const back = $<HTMLElement>('.back', card);

  const flip = (): void => {
    const on = card.classList.toggle('flipped');
    button.setAttribute('aria-pressed', String(on));
    front.setAttribute('aria-hidden', String(on));
    back.setAttribute('aria-hidden', String(!on));
  };
  button.addEventListener('click', flip);
  card.addEventListener('click', flip);

  if (calm.matches) return;
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = card.parentElement!.getBoundingClientRect();
    card.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - 0.5) * 22}deg`);
    card.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty('--rx', `${(((e.clientY - r.top) / r.height) - 0.5) * -16}deg`);
  });
  scene.addEventListener('pointerleave', () => {
    card.style.removeProperty('--ry');
    card.style.removeProperty('--rx');
  });
}
