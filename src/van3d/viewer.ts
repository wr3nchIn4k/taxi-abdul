/**
 * Visor 3D de la furgoneta. Hay un solo lienzo WebGL y se muda entre dos muelles:
 * la portada y el explorador. Solo dibuja cuando algo cambia y se ve.
 *
 * Ejes: x = largo (morro hacia -x), y = alto, z = ancho (+z, lado del conductor). Metros.
 */
import {
  AmbientLight, BackSide, CanvasTexture, CatmullRomCurve3, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Quaternion, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer, Matrix4,
  CylinderGeometry, type Material, type Object3D, type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildMaterials, cabin, GLASS, studio } from './materials';
import modelUrl from './furgo.bin?url';

export type Seat = 'conductor' | 'delante' | 'detras';
export interface Anchor { at: [number, number, number]; out: [number, number, number] }

const rad = Math.PI / 180;
const FRAME_ASPECT = 1.72; // el mismo encuadre que el render de Blender
const TAN_H = Math.tan(20 * rad);
const DIST = 8.4;
const TARGET = new Vector3(0, 0.95, 0);
export const HOME = { yaw: 38 * rad, pitch: 6 * rad };

const SEATS: Record<Seat, { pos: Vector3; yaw: number; pitch: number }> = {
  conductor: { pos: new Vector3(-0.42, 1.44, 0.47), yaw: -6 * rad, pitch: -13 * rad },
  delante: { pos: new Vector3(0.5, 1.45, 0), yaw: 0, pitch: -9 * rad },
  detras: { pos: new Vector3(1.55, 1.52, 0), yaw: 0, pitch: -8 * rad },
};

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const damp = (a: number, b: number, k: number, dt: number): number => a + (b - a) * (1 - Math.exp(-k * dt));
/** Mirando desde dentro: yaw 0 es hacia el morro. */
const lookQuat = (yaw: number, pitch: number, out = new Quaternion()): Quaternion => {
  const d = new Vector3(-Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
  return out.setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), d, new Vector3(0, 1, 0)));
};

async function loadModel(): Promise<ArrayBuffer> {
  let bytes: Blob;
  if (modelUrl.startsWith('data:')) {
    const raw = atob(modelUrl.slice(modelUrl.indexOf(',') + 1));
    bytes = new Blob([Uint8Array.from(raw, (c) => c.charCodeAt(0))]);
  } else {
    const res = await fetch(modelUrl);
    if (!res.ok) throw new Error(`Modelo 3D: ${res.status}`);
    bytes = await res.blob();
  }
  // Algún servidor puede entregarlo ya descomprimido.
  const head = new Uint8Array(await bytes.slice(0, 2).arrayBuffer());
  if (head[0] !== 0x1f || head[1] !== 0x8b) return bytes.arrayBuffer();
  return new Response(bytes.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Cielo, mar y arena: lo que se ve por las ventanillas desde dentro. */
function beach(): Texture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 252);
  sky.addColorStop(0, '#4f9fdb');
  sky.addColorStop(1, '#e4f3fb');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 252);
  const sea = g.createLinearGradient(0, 250, 0, 284);
  sea.addColorStop(0, '#1d6f99');
  sea.addColorStop(1, '#5cc3c6');
  g.fillStyle = sea;
  g.fillRect(0, 250, 1024, 34);
  g.fillStyle = '#ecdcb8';
  g.beginPath();
  g.moveTo(0, 512);
  for (let x = 0; x <= 1024; x += 8) g.lineTo(x, 276 + 5 * Math.sin((x / 1024) * Math.PI * 6));
  g.lineTo(1024, 512);
  g.fill();
  g.filter = 'blur(9px)';
  g.fillStyle = 'rgba(255,255,255,.75)';
  for (const [x, y, w] of [[120, 190, 90], [210, 178, 60], [520, 205, 110], [610, 196, 70], [880, 184, 80]] as const) {
    g.beginPath();
    g.ellipse(x, y, w, 11, 0, 0, 7);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function contactShadow(): Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.filter = 'blur(20px)';
  g.fillStyle = 'rgba(12,0,2,.92)';
  g.fillRect(66, 62, 380, 132);
  const m = new Mesh(new PlaneGeometry(6.9, 3.5), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  m.renderOrder = -1;
  return m;
}

export class Viewer {
  readonly canvas: HTMLCanvasElement;
  onFrame: (() => void) | null = null;
  mode: 'fuera' | 'dentro' | 'viaje' = 'fuera';

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(30, 1, 0.03, 90);
  private mats: Map<string, Material>;
  private envOut: Texture;
  private envIn: Texture;
  private van = new Group();
  private wheels: Object3D[] = [];
  private nodes = new Map<string, { o: Object3D; base: Vector3 }>();
  private dome: Mesh<SphereGeometry, MeshBasicMaterial>;
  private disc = new Group();
  private dock: HTMLElement | null = null;
  private size = { w: 0, h: 0, bx: 0, by: 0, bw: 1, bh: 1 };

  private yaw = HOME.yaw;
  private pitch = HOME.pitch;
  private zoom = 1;
  private goal = { yaw: HOME.yaw, pitch: HOME.pitch, zoom: 1 };
  private look = { yaw: 0, pitch: 0 };
  private lookGoal = { yaw: 0, pitch: 0 };
  private eye = SEATS.delante.pos.clone();
  private doors = 0;
  private doorsGoal = 0;
  private boot = 0;
  private bootGoal = 0;
  private wheelSpin = 0;
  private flash = 0;
  private inside = 0; // 0 fuera, 1 dentro: mezcla el encuadre
  private trip: { t: number; secs: number; step: (k: number) => void; done: () => void } | null = null;
  private dirty = true;
  private visible = false;
  private raf = 0;
  private last = 0;
  private io: IntersectionObserver;
  private ro: ResizeObserver;

  constructor(private calm: boolean) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'van-canvas';
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.envOut = studio(this.renderer);
    this.envIn = cabin(this.renderer);
    this.scene.environment = this.envOut;
    this.mats = buildMaterials();

    const key = new DirectionalLight(0xffffff, 1.1);
    key.position.set(-4, 7, 6);
    this.scene.add(key, new AmbientLight(0xffffff, 0.12));
    this.dome = new Mesh(new SphereGeometry(45, 48, 24), new MeshBasicMaterial({ map: beach(), side: BackSide, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    this.dome.renderOrder = -2;
    this.dome.visible = false;
    const top = new Mesh(new CylinderGeometry(3.35, 3.35, 0.06, 96), new MeshBasicMaterial({ color: 0xdc1420, toneMapped: false }));
    top.position.y = -0.031;
    const rim = new Mesh(new CylinderGeometry(3.4, 3.4, 0.05, 96), new MeshBasicMaterial({ color: 0x7d0a12, toneMapped: false }));
    rim.position.y = -0.07;
    this.disc.add(top, rim);
    this.disc.visible = false;
    this.scene.add(this.dome, this.disc, contactShadow(), this.van);

    this.io = new IntersectionObserver((e) => {
      this.visible = !!e.at(-1)?.isIntersecting;
      if (this.visible) this.wake();
    });
    this.ro = new ResizeObserver(() => this.measure());
  }

  async load(): Promise<void> {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await loadModel(), '');
    gltf.scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const name = (m.material as Material).name;
      m.material = this.mats.get(name) ?? m.material;
      if (GLASS.has(name)) m.renderOrder = 2;
    });
    const take = (n: string): Object3D => {
      const o = gltf.scene.getObjectByName(n);
      if (!o) throw new Error(`Falta ${n} en el modelo`);
      return o;
    };
    const wheel = take('rueda');
    const seat = take('asiento');
    wheel.removeFromParent();
    seat.removeFromParent();
    for (const x of [-1.6365, 1.6365]) for (const z of [1, -1]) {
      const pivot = new Group();
      const w = new Group().add(wheel.clone()); // el nodo trae su propia escala de compresión
      pivot.position.set(x, 0.358, z * 0.855);
      if (z < 0) pivot.rotation.y = Math.PI;
      pivot.add(w);
      this.wheels.push(w);
      this.van.add(pivot);
    }
    for (const [x, z] of [[2.02, 0.47], [2.02, -0.47], ...[3.1, 4.06].flatMap((a) => [0.55, 0, -0.55].map((b) => [a, b]))] as [number, number][]) {
      const s = new Group().add(seat.clone());
      s.position.set(x - 2.5915, 0.4, z);
      this.van.add(s);
    }
    this.van.add(gltf.scene);
    this.van.updateMatrixWorld(true);
    for (const [n, x, y] of [['corredera_i', 0, 0], ['corredera_d', 0, 0], ['porton', 2.4085, 1.86]] as const) {
      const hinge = new Group();
      hinge.position.set(x, y, 0);
      this.van.add(hinge);
      hinge.updateMatrixWorld(true);
      hinge.attach(take(n));
      this.nodes.set(n, { o: hinge, base: hinge.position.clone() });
    }
    // Compila los materiales antes de enseñar nada, para que no haya tirón.
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /** Lleva el lienzo a otro muelle. `frame` marca el hueco donde encaja la furgoneta. */
  attach(dock: HTMLElement, options: { disc: boolean }): void {
    if (this.dock === dock) return;
    if (this.dock) { this.io.unobserve(this.dock); this.ro.unobserve(this.dock); }
    if (this.mode !== 'fuera') this.leaveNow();
    this.dock = dock;
    this.disc.visible = options.disc;
    dock.prepend(this.canvas);
    this.measure();
    this.io.observe(dock);
    this.ro.observe(dock);
    this.render();
  }

  private measure(): void {
    const d = this.dock;
    const f = d?.querySelector<HTMLElement>('.frame');
    if (!d || !f || !d.clientWidth) return;
    this.size = { w: d.clientWidth, h: d.clientHeight, bx: f.offsetLeft, by: f.offsetTop, bw: f.offsetWidth, bh: f.offsetWidth / FRAME_ASPECT };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, d.clientWidth < 700 ? 2 : 1.75));
    this.renderer.setSize(d.clientWidth, d.clientHeight, false);
    this.wake();
  }

  // ---------- órdenes ----------
  rotate(dx: number, dy: number): void {
    if (this.mode === 'dentro') {
      const k = 0.0042;
      this.lookGoal.yaw += dx * k;
      this.lookGoal.pitch = clamp(this.lookGoal.pitch + dy * k, -1.0, 0.75);
    } else if (this.mode === 'fuera') {
      this.goal.yaw += dx * 0.0075;
      this.goal.pitch = clamp(this.goal.pitch + dy * 0.005, -1 * rad, 62 * rad);
    }
    this.wake();
  }

  /** factor < 1 acerca. */
  scaleBy(factor: number): void {
    this.goal.zoom = clamp(this.goal.zoom * factor, 0.55, 1.25);
    this.wake();
  }

  face(yaw: number, pitch = HOME.pitch): void {
    const turn = Math.PI * 2;
    this.goal.yaw = yaw + Math.round((this.goal.yaw - yaw) / turn) * turn;
    this.goal.pitch = pitch;
    this.wake();
  }

  setDoors(open: boolean): void { this.doorsGoal = open ? 1 : 0; this.wake(); }
  setBoot(open: boolean): void { this.bootGoal = open ? 1 : 0; this.wake(); }
  get doorsOpen(): boolean { return this.doorsGoal > 0.5; }
  spin(meters: number): void { this.wheelSpin += meters / 0.358; this.wake(); }
  lights(): void { this.flash = 1; this.wake(); }

  async enter(seat: Seat): Promise<void> {
    if (this.mode === 'dentro') return this.sit(seat);
    if (this.mode === 'viaje') return;
    this.mode = 'viaje';
    this.setBoot(false);
    this.setDoors(true);
    this.face(16 * rad, 5 * rad);
    this.goal.zoom = 1;
    if (!this.calm) await this.wait(0.75);
    const to = SEATS[seat];
    const from = this.outside();
    const path = new CatmullRomCurve3([from.pos, new Vector3(0.36, 1.38, 3.1), new Vector3(0.36, 1.4, 1.05), to.pos.clone()], false, 'centripetal');
    const door = lookQuat(-88 * rad, -4 * rad);
    const end = lookQuat(to.yaw, to.pitch);
    await this.fly(this.calm ? 0 : 2.5, (k) => {
      path.getPoint(k, this.camera.position);
      if (k < 0.55) this.camera.quaternion.slerpQuaternions(from.quat, door, ease(k / 0.55));
      else this.camera.quaternion.slerpQuaternions(door, end, ease((k - 0.55) / 0.45));
      this.setInside(clamp((k - 0.15) / 0.55, 0, 1));
    });
    this.eye.copy(to.pos);
    this.look = { yaw: to.yaw, pitch: to.pitch };
    this.lookGoal = { ...this.look };
    this.mode = 'dentro';
    this.setDoors(false);
  }

  private async sit(seat: Seat): Promise<void> {
    const to = SEATS[seat];
    const a = this.eye.clone();
    // Pasa por encima de los respaldos, no a través.
    const mid = a.clone().lerp(to.pos, 0.5).setY(1.68);
    const path = new CatmullRomCurve3([a, mid, to.pos.clone()]);
    const l0 = { yaw: Math.atan2(Math.sin(this.look.yaw), Math.cos(this.look.yaw)), pitch: this.look.pitch };
    this.mode = 'viaje';
    await this.fly(this.calm ? 0 : 1.2, (k) => {
      path.getPoint(k, this.eye);
      this.look = { yaw: l0.yaw + (to.yaw - l0.yaw) * k, pitch: l0.pitch + (to.pitch - l0.pitch) * k };
      this.camera.position.copy(this.eye);
      lookQuat(this.look.yaw, this.look.pitch, this.camera.quaternion);
    });
    this.lookGoal = { ...this.look };
    this.mode = 'dentro';
    this.wake();
  }

  async leave(): Promise<void> {
    if (this.mode !== 'dentro') return;
    this.mode = 'viaje';
    this.setDoors(true);
    const startPos = this.camera.position.clone();
    const startQ = this.camera.quaternion.clone();
    this.yaw = this.goal.yaw = HOME.yaw;
    this.pitch = this.goal.pitch = HOME.pitch;
    this.zoom = this.goal.zoom = 1;
    if (!this.calm) await this.wait(0.35);
    const to = this.outside();
    const door = lookQuat(-88 * rad, -4 * rad);
    const path = new CatmullRomCurve3([startPos, new Vector3(0.36, 1.4, 1.05), new Vector3(0.36, 1.38, 3.1), to.pos], false, 'centripetal');
    await this.fly(this.calm ? 0 : 2.3, (k) => {
      path.getPoint(k, this.camera.position);
      if (k < 0.4) this.camera.quaternion.slerpQuaternions(startQ, door, ease(k / 0.4));
      else this.camera.quaternion.slerpQuaternions(door, to.quat, ease((k - 0.4) / 0.6));
      this.setInside(1 - clamp((k - 0.3) / 0.55, 0, 1));
    });
    this.mode = 'fuera';
    this.setDoors(false);
  }

  private leaveNow(): void {
    this.trip = null;
    this.mode = 'fuera';
    this.setInside(0);
    this.doors = this.doorsGoal = this.boot = this.bootGoal = 0;
    this.yaw = this.goal.yaw = HOME.yaw;
    this.pitch = this.goal.pitch = HOME.pitch;
    this.zoom = this.goal.zoom = 1;
    this.wake();
  }

  /** Posición en pantalla de un punto del coche; null si queda detrás o de espaldas. */
  project(a: Anchor): { x: number; y: number } | null {
    if (this.mode !== 'fuera') return null;
    const p = new Vector3(...a.at);
    if (new Vector3(...a.out).dot(this.camera.position.clone().sub(p).normalize()) < 0.18) return null;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.w, y: ((1 - p.y) / 2) * this.size.h };
  }

  // ---------- interno ----------
  private outside(): { pos: Vector3; quat: Quaternion } {
    const d = DIST * this.zoom;
    const pos = new Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(d).add(TARGET);
    return { pos, quat: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(pos, TARGET, new Vector3(0, 1, 0))) };
  }

  private setInside(k: number): void {
    this.inside = k;
    const sky = clamp((k - 0.45) / 0.4, 0, 1);
    this.dome.material.opacity = sky;
    this.dome.visible = sky > 0;
    this.scene.environment = k > 0.6 ? this.envIn : this.envOut;
    for (const [n, a, b] of [['luna', 0.62, 0.3], ['parabrisas', 0.3, 0.08]] as const) (this.mats.get(n) as MeshStandardMaterial).opacity = a + (b - a) * k;
  }

  private fly(secs: number, step: (k: number) => void): Promise<void> {
    if (!secs) { step(1); this.wake(); return Promise.resolve(); }
    return new Promise((done) => { this.trip = { t: 0, secs, step, done }; this.wake(); });
  }

  private wait(secs: number): Promise<void> {
    return this.fly(secs, () => { const o = this.outside(); if (this.inside === 0) { this.camera.position.copy(o.pos); this.camera.quaternion.copy(o.quat); } });
  }

  private wake(): void {
    this.dirty = true;
    if (!this.raf && this.visible) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  }

  private tick = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    if (!this.visible) return;
    const busy = this.update(dt);
    if (busy || this.dirty) this.render();
    this.dirty = false;
    if (busy) this.raf = requestAnimationFrame(this.tick);
  };

  private update(dt: number): boolean {
    const go = (a: number, b: number, k: number): number => (this.calm || Math.abs(b - a) < 0.0004 ? b : damp(a, b, k, dt));
    this.yaw = go(this.yaw, this.goal.yaw, 9);
    this.pitch = go(this.pitch, this.goal.pitch, 9);
    this.zoom = go(this.zoom, this.goal.zoom, 8);
    this.look.yaw = go(this.look.yaw, this.lookGoal.yaw, 12);
    this.look.pitch = go(this.look.pitch, this.lookGoal.pitch, 12);
    this.doors = go(this.doors, this.doorsGoal, 4.5);
    this.boot = go(this.boot, this.bootGoal, 4.5);
    this.flash = this.flash < 0.01 ? 0 : damp(this.flash, 0, 5, dt);

    if (this.trip) {
      const j = this.trip;
      j.t = Math.min(1, j.t + dt / j.secs);
      j.step(ease(j.t));
      if (j.t >= 1) { this.trip = null; j.done(); }
    } else if (this.mode === 'fuera') {
      const o = this.outside();
      this.camera.position.copy(o.pos);
      this.camera.quaternion.copy(o.quat);
    } else if (this.mode === 'dentro') {
      this.camera.position.copy(this.eye);
      lookQuat(this.look.yaw, this.look.pitch, this.camera.quaternion);
    }

    const out = clamp(this.doors / 0.22, 0, 1);
    const back = clamp((this.doors - 0.12) / 0.88, 0, 1);
    for (const [n, s] of [['corredera_i', 1], ['corredera_d', -1]] as const) {
      const d = this.nodes.get(n);
      d?.o.position.set(d.base.x + back * 1.0, d.base.y, d.base.z + s * out * 0.095);
    }
    const p = this.nodes.get('porton');
    if (p) p.o.rotation.z = this.boot * 78 * rad;
    for (const w of this.wheels) w.rotation.z = this.wheelSpin * (w.parent!.rotation.y ? -1 : 1);
    const lit = this.flash > 0 ? 1 + 5 * this.flash * (Math.sin(this.flash * 26) > -0.2 ? 1 : 0.15) : 1;
    (this.mats.get('faro') as MeshStandardMaterial).emissiveIntensity = 0.35 * lit;
    (this.mats.get('led') as MeshStandardMaterial).emissiveIntensity = 1.1 * lit;

    const settled = this.yaw === this.goal.yaw && this.pitch === this.goal.pitch && this.zoom === this.goal.zoom
      && this.look.yaw === this.lookGoal.yaw && this.look.pitch === this.lookGoal.pitch && this.doors === this.doorsGoal && this.boot === this.bootGoal;
    return !settled || !!this.trip || this.flash > 0;
  }

  render(): void {
    const { w, h, bx, by, bw, bh } = this.size;
    if (!w || !h) return;
    const k = this.inside;
    const mix = (a: number, b: number): number => a + (b - a) * k;
    // Por fuera el encuadre es el hueco `.frame`; por dentro, el lienzo entero.
    const aspect = w / h;
    const wide = aspect > 1 ? Math.min(Math.tan(41 * rad), Math.tan(33 * rad) * aspect) : Math.tan(37 * rad) * aspect;
    const box = { x: mix(bx, 0), y: mix(by, 0), w: mix(bw, w), h: mix(bh, aspect < 1 ? h * 0.74 : h) }; // en vertical se centra por encima de los botones
    const tanH = mix(TAN_H, wide);
    this.camera.aspect = box.w / box.h;
    this.camera.fov = (2 * Math.atan(tanH / this.camera.aspect)) / rad;
    this.camera.setViewOffset(box.w, box.h, -box.x, -box.y, w, h);
    this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
    this.onFrame?.();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.io.disconnect();
    this.ro.disconnect();
    this.renderer.dispose();
  }
}

