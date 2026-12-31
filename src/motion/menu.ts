/** Menú a pantalla completa en móvil. */
import { $ } from './util';

export function initMenu(): void {
  const button = $<HTMLButtonElement>('.menu');
  const nav = $<HTMLElement>('#menu');
  const set = (open: boolean): void => {
    button.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('menu-open', open);
  };
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); button.focus(); } });
  matchMedia('(min-width: 861px)').addEventListener('change', () => set(false));
}
