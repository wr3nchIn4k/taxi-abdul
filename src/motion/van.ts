/** Furgoneta de la portada: entra, sigue al cursor, se marcha al bajar y pita. */
import { $, approach, calm, clamp, loopWhileVisible } from './util';

let audio: AudioContext | undefined;

/** Claxon de dos notas generado al vuelo, sin archivo de sonido. */
function honk(): void {
  audio ??= new AudioContext();
  const ctx = audio;
  void ctx.resume();
  [0, 0.2].forEach((delay, n) => {
    const t = ctx.currentTime + delay;
    const len = n ? 0.32 : 0.12;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1900;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
    gain.gain.setValueAtTime(0.09, t + len);
    gain.gain.linearRampToValueAtTime(0, t + len + 0.06);
    gain.connect(filter).connect(ctx.destination);
    for (const hz of [415, 523]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + len + 0.1);
    }
  });
}

export function initVan(): void {
  const hero = $<HTMLElement>('.hero');
  const stage = $<HTMLElement>('.stage');
  const van = $<HTMLButtonElement>('.van');

  van.addEventListener('click', () => {
    van.classList.remove('honk');
    void van.offsetWidth; // reinicia la animación si se pulsa varias veces
    van.classList.add('honk');
    try { honk(); } catch { /* sin audio, quedan las luces */ }
  });

  if (calm.matches) return;
  let mx = 0;
  let x = 0;
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') mx = (e.clientX / innerWidth - 0.5) * -26;
  });
  loopWhileVisible(hero, (_t, dt) => {
    const gone = clamp(scrollY / hero.offsetHeight);
    x = approach(x, mx - gone * gone * innerWidth * 1.25, 9, dt);
    stage.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  });
}
