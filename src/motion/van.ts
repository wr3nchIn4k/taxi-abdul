/**
 * La furgoneta 3D: carga el visor cuando hace falta, lo mueve entre la portada y
 * el explorador y conecta los botones. Hasta que carga (o si falla) se ve la imagen fija.
 */
import type { Seat, Viewer } from '../van3d/viewer';
import { content } from '../content';
import { honk } from './horn';
import { $, $$, approach, calm, clamp, loopWhileVisible } from './util';

let viewer: Viewer | null = null;
let loading: Promise<Viewer | null> | null = null;

function ready(): Promise<Viewer | null> {
  loading ??= import('../van3d/viewer')
    .then(async (m) => {
      const v = new m.Viewer(calm.matches);
      await v.load();
      viewer = v;
      return v;
    })
    .catch((e: unknown) => {
      $('#claxon').textContent = 'Tócala y pita.';
      console.warn('Sin visor 3D, se queda la imagen fija.', e);
      return null;
    });
  return loading;
}

/** Arrastrar, pellizcar y tocar sobre un muelle. */
function gestures(dock: HTMLElement, onTap: () => void, onUse: () => void): void {
  const down = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let pinch = 0;
  dock.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button')) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dock.setPointerCapture(e.pointerId);
    if (down.size === 1) moved = 0;
    pinch = 0;
  });
  dock.addEventListener('pointermove', (e) => {
    const p = down.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (down.size === 2) {
      const [a, b] = [...down.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) viewer?.scaleBy(pinch / d);
      pinch = d;
    } else if (moved > 5) {
      dock.classList.add('grabbing');
      viewer?.rotate(dx, dy);
      onUse();
    }
  });
  const up = (e: PointerEvent): void => {
    if (!down.delete(e.pointerId)) return;
    dock.classList.remove('grabbing');
    pinch = 0;
    if (e.type === 'pointerup' && moved <= 5) onTap();
  };
  dock.addEventListener('pointerup', up);
  dock.addEventListener('pointercancel', up);
}

export function initVan(): void {
  const hero = $<HTMLElement>('.hero');
  const stage = $<HTMLElement>('.stage');
  const home = $<HTMLElement>('[data-dock=portada]');
  const lab = $<HTMLElement>('[data-dock=explorador]');

  // El lienzo va al muelle que esté a la vista (o a punto).
  let current: HTMLElement | null = null;
  const place = async (dock: HTMLElement): Promise<void> => {
    current = dock;
    const v = await ready();
    if (!v || current !== dock) return;
    v.attach(dock, { disc: dock === lab });
    home.classList.toggle('live', dock === home);
    lab.classList.toggle('live', dock === lab);
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) void place(e.target as HTMLElement);
  }, { rootMargin: '25% 0px' });
  // Con ahorro de datos no se baja el modelo hasta que alguien lo toca.
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const start = (): void => { io.observe(home); io.observe(lab); };
  if (saving) [home, lab].forEach((d) => d.addEventListener('pointerdown', start, { once: true }));
  else if (document.readyState === 'complete') setTimeout(start, 200);
  else addEventListener('load', () => setTimeout(start, 200), { once: true });

  const beep = (): void => {
    home.classList.remove('honk');
    void home.offsetWidth;
    home.classList.add('honk');
    viewer?.lights();
    try { honk(); } catch { /* sin audio, quedan las luces */ }
  };
  $('#claxon').addEventListener('click', beep);
  gestures(home, beep, () => undefined);
  initExplorer(lab, ready);

  if (calm.matches) return;
  let x = 0;
  loopWhileVisible(hero, (_t, dt) => {
    const gone = clamp(scrollY / hero.offsetHeight);
    const next = approach(x, -gone * gone * innerWidth * 1.25, 9, dt);
    if (Math.abs(next - x) > 0.3) viewer?.spin(((x - next) / innerWidth) * 6);
    x = next;
    stage.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  });
}

function initExplorer(dock: HTMLElement, load: () => Promise<Viewer | null>): void {
  const root = $<HTMLElement>('.explorer');
  const bar = $<HTMLElement>('.ex-bar', root);
  const spots = $$<HTMLButtonElement>('.spot', root);
  const notes = $$<HTMLElement>('[data-note]', root);
  const views = $$<HTMLButtonElement>('[data-view]', root);
  const seats = $$<HTMLButtonElement>('[data-seat]', root);
  const doors = $<HTMLButtonElement>('#puertas', root);
  const RAD = Math.PI / 180;

  const note = (id: string): void => {
    notes.forEach((n) => { n.hidden = n.dataset.note !== id; });
    spots.forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.spot === id)));
  };
  const setDoors = (open: boolean): void => {
    viewer?.setDoors(open);
    doors.setAttribute('aria-pressed', String(open));
    doors.textContent = open ? 'Cerrar puertas' : 'Abrir puertas';
  };
  const press = (list: HTMLButtonElement[], on: (b: HTMLButtonElement) => boolean): void =>
    list.forEach((b) => b.setAttribute('aria-pressed', String(on(b))));

  void (async () => {
    // Los controles salen cuando el modelo ya responde.
    await new Promise<void>((ok) => {
      const seen = new IntersectionObserver((e) => { if (e.some((i) => i.isIntersecting)) { seen.disconnect(); ok(); } }, { rootMargin: '25% 0px' });
      seen.observe(dock);
    });
    const v = await load();
    if (!v) { root.classList.add('static'); return; }
    bar.hidden = false;
    v.onFrame = () => {
      if (!dock.classList.contains('live')) return;
      spots.forEach((s, i) => {
        const p = v.project(content.hotspots[i]!);
        s.hidden = !p;
        if (p) s.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      });
    };
    v.render();
  })();

  spots.forEach((s, i) => s.addEventListener('click', () => {
    const h = content.hotspots[i]!;
    note(String(i));
    viewer?.setBoot(h.action === 'maletero');
    if (h.action === 'puertas') setDoors(true);
    if (h.action === 'maletero') viewer?.face(146 * RAD, 9 * RAD);
  }));
  doors.addEventListener('click', () => setDoors(!viewer?.doorsOpen));
  $$<HTMLButtonElement>('[data-zoom]', root).forEach((b) => b.addEventListener('click', () => viewer?.scaleBy(Number(b.dataset.zoom))));

  // Si pulsan durante un viaje de cámara, la orden espera su turno.
  let queue = Promise.resolve();
  const go = (inside: boolean, seat: Seat = 'delante'): void => {
    if (!viewer) return;
    press(views, (b) => (b.dataset.view === 'dentro') === inside);
    press(seats, (b) => b.dataset.seat === seat);
    $<HTMLElement>('.ex-out', root).hidden = inside;
    $<HTMLElement>('.ex-in', root).hidden = !inside;
    root.classList.toggle('inside', inside);
    note(inside ? 'dentro' : 'hola');
    setDoors(false);
    const v = viewer;
    queue = queue.then(() => (inside ? v.enter(seat) : v.leave()));
  };
  views.forEach((b) => b.addEventListener('click', () => go(b.dataset.view === 'dentro')));
  seats.forEach((b) => b.addEventListener('click', () => go(true, b.dataset.seat as Seat)));

  gestures(dock, () => undefined, () => { if (!root.classList.contains('inside')) viewer?.setBoot(false); });
  dock.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[e.key];
    if (!step || e.target !== dock) return;
    e.preventDefault();
    viewer?.rotate(step[0]!, step[1]!);
  });
  // Al salir de pantalla se vuelve fuera, para que el siguiente que baje la vea entera.
  new IntersectionObserver((e) => {
    if (!e.at(-1)?.isIntersecting && root.classList.contains('inside')) go(false);
  }).observe(root);
}
