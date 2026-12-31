/** Materiales y luz de estudio. El modelo trae solo nombres de material. */
import {
  BackSide, BoxGeometry, Color, DoubleSide, FrontSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  PMREMGenerator, Scene, SphereGeometry, type Material, type Texture, type WebGLRenderer,
} from 'three';

type Def = [color: number, rough: number, metal?: number, extra?: Partial<MeshPhysicalMaterial>];

const DEFS: Record<string, Def> = {
  pintura: [0xf3f3f1, 0.32, 0, { clearcoat: 1, clearcoatRoughness: 0.04 }],
  franja: [0x3fae22, 0.35, 0, { clearcoat: 1, clearcoatRoughness: 0.06 }],
  brillo: [0x08090a, 0.09],
  negro: [0x101112, 0.62],
  goma: [0x0c0c0d, 0.7],
  forro: [0xcfcac2, 0.92],
  panel: [0x2a2a2d, 0.72],
  moqueta: [0x1b1b1d, 0.98],
  plastico: [0x232326, 0.6],
  plastico_claro: [0xb9b4aa, 0.7],
  asiento: [0x3a393b, 0.82],
  asiento_claro: [0xa9a196, 0.78],
  costura: [0xdc1420, 0.6],
  cinta: [0x141415, 0.7],
  cuero: [0x161617, 0.45],
  piloto: [0x250306, 0.08],
  cromo: [0xd5d8db, 0.16, 1],
  metal: [0x9a9da1, 0.32, 1],
  llanta: [0xc9ccd0, 0.24, 1],
  llanta_osc: [0x222427, 0.38, 0.6],
  neumatico: [0x121213, 0.86],
  espejo: [0xe8ecef, 0.03, 1],
  placa: [0xf2f2ee, 0.4],
  placa_taxi: [0x1746a8, 0.4],
  blanco: [0xffffff, 0.45],
  verde: [0x0c5a1c, 0.25, 0, { emissive: new Color(0x19c23b), emissiveIntensity: 0.55 }],
  ambar: [0xffb21a, 0.4, 0, { emissive: new Color(0xff9d00), emissiveIntensity: 1.1 }],
  led: [0xffffff, 0.3, 0, { emissive: new Color(0xffffff), emissiveIntensity: 1.1 }],
  faro: [0xffffff, 0.12, 0.2, { emissive: new Color(0xe9f1ff), emissiveIntensity: 0.35 }],
  pixel: [0xb3060f, 0.2, 0, { emissive: new Color(0xe00a14), emissiveIntensity: 0.55 }],
  pixelb: [0xe9e4e4, 0.2, 0, { emissive: new Color(0xffffff), emissiveIntensity: 0.12 }],
  pantalla: [0x05070a, 0.12, 0, { emissive: new Color(0x0b1a2a), emissiveIntensity: 1 }],
  luz_int: [0xffffff, 0.4, 0, { emissive: new Color(0xfff2da), emissiveIntensity: 1.4 }],
  luna: [0x0b0e10, 0.03, 0, { transparent: true, opacity: 0.62 }],
  parabrisas: [0x1a2226, 0.02, 0, { transparent: true, opacity: 0.3 }],
  lente: [0xffffff, 0.02, 0, { transparent: true, opacity: 0.16 }],
};

export const GLASS = new Set(['luna', 'parabrisas', 'lente']);

export function buildMaterials(): Map<string, Material> {
  const out = new Map<string, Material>();
  for (const [name, [color, roughness, metalness = 0, extra]] of Object.entries(DEFS)) {
    const Ctor = extra?.clearcoat ? MeshPhysicalMaterial : MeshStandardMaterial;
    const m = new Ctor({ color, roughness, metalness, vertexColors: !GLASS.has(name) && !extra?.emissive, side: FrontSide });
    Object.assign(m, extra);
    if (GLASS.has(name)) { m.depthWrite = false; m.envMapIntensity = 1.5; }
    m.name = name;
    out.set(name, m);
  }
  return out;
}

/** Estudio con paneles de luz: da reflejos limpios en la chapa sin descargar ningún HDR. */
export function studio(renderer: WebGLRenderer, floor = 0x4a3d3c): Texture {
  const scene = new Scene();
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, i: number, c = 0xffffff): void => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0.5, 0);
    scene.add(m);
  };
  const dome = new Mesh(new SphereGeometry(30, 32, 16), new MeshBasicMaterial({ color: new Color(0xf4efee).multiplyScalar(0.62), side: BackSide }));
  scene.add(dome);
  const ground = new Mesh(new BoxGeometry(60, 0.1, 60), new MeshBasicMaterial({ color: new Color(floor).multiplyScalar(0.5), side: DoubleSide }));
  ground.position.y = -1.2;
  scene.add(ground);
  add(16, 7, 0.1, 0, 13, 2, 3.4);
  add(20, 2.2, 0.1, -4, 5, 14, 3.2);
  add(20, 2.2, 0.1, 4, 5, -14, 2.4);
  add(5, 6, 0.1, -15, 5, 3, 2.6);
  add(5, 6, 0.1, 15, 5, -3, 1.6);
  add(30, 1.3, 0.1, 0, 1.6, 15, 0.12, 0x201414);
  add(30, 1.3, 0.1, 0, 1.6, -15, 0.12, 0x201414);
  const pmrem = new PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.015, 0.1, 100).texture;
  pmrem.dispose();
  return tex;
}

/** Luz del habitáculo: cielo claro por arriba, arena por abajo. */
export function cabin(renderer: WebGLRenderer): Texture {
  const scene = new Scene();
  const half = (color: number, i: number, from: number): void => {
    scene.add(new Mesh(new SphereGeometry(20, 24, 12, 0, Math.PI * 2, from, Math.PI / 2), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(i), side: BackSide })));
  };
  half(0xeaf3fa, 1.5, 0);
  half(0xd9ccb4, 0.95, Math.PI / 2);
  const pmrem = new PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.05, 0.1, 100).texture;
  pmrem.dispose();
  return tex;
}
