/**
 * La carretera roja: un trazo SVG que baja por los márgenes, cruza la página en
 * los huecos entre secciones (los <i class="turn">) y se dibuja al hacer scroll,
 * con una furgoneta en la punta. Va siempre por fuera del texto.
 */
import { $, $$, approach, calm, clamp, loopWhileVisible } from './util';

function buildPath(points: [number, number][], radius: number): string {
  const [first, ...rest] = points;
  let d = `M${first![0]} ${first![1]}`;
  rest.forEach(([x, y], i) => {
    const prev = points[i]!;
    const next = points[i + 2];
    if (!next) { d += `L${x} ${y}`; return; }
    const inLen = Math.hypot(x - prev[0], y - prev[1]);
    const outLen = Math.hypot(next[0] - x, next[1] - y);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    if (r < 1) return;
    const a = [x - ((x - prev[0]) / inLen) * r, y - ((y - prev[1]) / inLen) * r];
    const b = [x + ((next[0] - x) / outLen) * r, y + ((next[1] - y) / outLen) * r];
    d += `L${a[0]} ${a[1]}Q${x} ${y} ${b[0]} ${b[1]}`;
  });
  return d;
}

function initRoad(area: HTMLElement): void {
  const svg = $<SVGSVGElement>('.road', area);
  const bed = $<SVGPathElement>('.road-bed', svg);
  const line = $<SVGPathElement>('.road-line', svg);
  const mini = $<SVGGElement>('.mini', svg);
  const turns = $$<HTMLElement>('.turn', area);
  let length = 0;
  let table: number[] = []; // y máxima alcanzada en cada tramo
  let at = 0;
  const STEP = 12;

  const layout = (): void => {
    const W = area.clientWidth;
    const H = area.clientHeight;
    const edge = W < 700 ? 13 : Math.max(26, (W - 1180) / 4);
    const xOf = (side: string | undefined): number => (side === 'right' ? W - edge : edge);
    let x = xOf(turns[0]?.dataset.x === 'right' ? 'left' : 'right');
    const points: [number, number][] = [[x, 0]];
    for (const t of turns) {
      const y = t.offsetTop + t.offsetHeight / 2;
      points.push([x, y]);
      x = xOf(t.dataset.x);
      points.push([x, y]);
    }
    points.push([x, H]);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const d = buildPath(points, W < 700 ? 34 : 70);
    bed.setAttribute('d', d);
    line.setAttribute('d', d);
    length = line.getTotalLength();
    line.style.strokeDasharray = `${length}`;
    table = [];
    for (let s = 0; s <= length; s += STEP) table.push(line.getPointAtLength(s).y);
  };

  const draw = (s: number): void => {
    line.style.strokeDashoffset = `${length - s}`;
    const p = line.getPointAtLength(s);
    const q = line.getPointAtLength(Math.max(0, s - 6));
    const r = line.getPointAtLength(Math.min(length, s + 6));
    const angle = (Math.atan2(r.y - q.y, r.x - q.x) * 180) / Math.PI;
    mini.style.opacity = s < 26 ? '0' : '1'; // no asoma sobre la sección de arriba
    mini.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle}) scale(${area.clientWidth < 700 ? 0.62 : 1})`);
  };

  layout();
  new ResizeObserver(layout).observe(area);
  if (calm.matches) { mini.remove(); return; }

  loopWhileVisible(area, (_t, dt) => {
    const y = innerHeight * 0.62 - area.getBoundingClientRect().top;
    let lo = 0;
    let hi = table.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (table[mid]! <= y) lo = mid; else hi = mid - 1;
    }
    const next = approach(at, clamp(lo * STEP, 0, length), 6, dt);
    if (Math.abs(next - at) < 0.05) return;
    at = next;
    draw(at);
  });
  draw(0);
}

export const initRoads = (): void => $$<HTMLElement>('.road-area').forEach(initRoad);
