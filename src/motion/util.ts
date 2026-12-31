export const $ = <T extends Element>(sel: string, root: ParentNode = document): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`No existe ${sel}`);
  return el;
};
export const $$ = <T extends Element>(sel: string, root: ParentNode = document): T[] =>
  [...root.querySelectorAll<T>(sel)];

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Bucle que solo gasta batería mientras `el` se ve y la pestaña está activa. */
export function loopWhileVisible(el: Element, frame: (t: number, dt: number) => void): void {
  let id = 0;
  let last = 0;
  const tick = (t: number): void => {
    const dt = Math.min(50, t - last || 16);
    last = t;
    frame(t, dt);
    id = requestAnimationFrame(tick);
  };
  new IntersectionObserver((entries) => {
    cancelAnimationFrame(id);
    if (entries.at(-1)?.isIntersecting) id = requestAnimationFrame(tick);
  }).observe(el);
}

/** Suavizado que da lo mismo a 60 que a 120 Hz. */
export const approach = (from: number, to: number, speed: number, dt: number): number =>
  from + (to - from) * (1 - Math.exp((-speed * dt) / 1000));
