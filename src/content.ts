/**
 * TODO lo que se lee en la web sale de aquí.
 * Un `null` significa "Abdul aún no nos lo ha dado": la web pinta un hueco
 * marcado y `npm run build:publicar` se niega a compilar hasta rellenarlo.
 * No inventes datos ni reseñas para quitarte el aviso de encima.
 */
export interface Review {
  text: string;
  author: string;
  /** De dónde sale: "Google", "En persona, con permiso"... */
  source: string;
  /** De 1 a 5, solo si el cliente la puso */
  stars?: number;
}

export interface Figure {
  value: number | null;
  label: string;
}

export interface Hotspot {
  /** Punto sobre el modelo 3D, en metros: x (morro negativo), y alto, z ancho (lado del conductor positivo) */
  at: [number, number, number];
  /** Hacia dónde mira esa parte de la carrocería. El punto se oculta si queda de espaldas */
  out: [number, number, number];
  title: string;
  text: string;
  /** Qué hace además de enseñar el texto */
  action?: 'puertas' | 'maletero';
}

export interface Content {
  name: string;
  business: string;
  phone: { display: string; e164: string };
  email: string;
  /** Número en formato 34XXXXXXXXX. null = no sabemos si usa WhatsApp, no sale el botón */
  whatsapp: string | null;
  /** URL final, p. ej. "https://ejemplo.com" */
  siteUrl: string | null;
  portrait: { src: string; provisional: boolean };
  intro: string;
  bio: string[] | null;
  languages: string[] | null;
  figures: Figure[];
  hotspots: Hotspot[];
  reviews: Review[];
  /** Enlace para dejar reseña en Google. null = el botón abre un correo a Abdul */
  reviewUrl: string | null;
}

export const content: Content = {
  name: 'Abdul',
  business: 'Taxi Playa de Muro Nº 4',
  phone: { display: '+34 636 50 57 02', e164: '+34636505702' },
  email: 'abdulwac@hotmail.com',
  whatsapp: null,
  siteUrl: null,
  portrait: { src: 'img/abdul-provisional.webp', provisional: true },
  intro:
    'Abdul conduce el taxi número 4 de Playa de Muro, en la bahía de Alcúdia. Para ir solo, en familia o con el grupo entero y las maletas.',
  bio: null,
  languages: null,
  figures: [
    { value: 4, label: 'Número de taxi' },
    { value: null, label: 'Años al volante' },
    { value: null, label: 'Plazas para pasajeros' },
  ],
  hotspots: [
    { at: [-0.68, 0.70, 0.99], out: [0, 0, 1], title: 'Taxi número 4', text: 'Busca la franja de la puerta con el 4. Ese es Abdul.' },
    { at: [0.62, 0.62, 0.99], out: [0, 0, 1], title: 'Puerta corredera', text: 'Se abre hacia atrás, así que se sube cómodo aunque haya un coche pegado al lado.', action: 'puertas' },
    { at: [1.55, 1.42, 0.93], out: [0, 0, 1], title: 'Lunas oscuras', text: 'Los cristales de atrás van tintados. En agosto se agradece.' },
    { at: [2.62, 0.72, 0], out: [1, 0, 0], title: 'Portón trasero', text: 'Por aquí entran las maletas.', action: 'maletero' },
  ],
  reviews: [],
  reviewUrl: null,
};

/** Lista legible de lo que falta. La usan la compilación y la documentación. */
export function missing(c: Content): string[] {
  const out: string[] = [];
  if (!c.bio?.length) out.push('Biografía');
  if (!c.languages?.length) out.push('Idiomas');
  for (const f of c.figures) if (f.value === null) out.push(f.label);
  if (!c.reviews.length) out.push('Reseñas reales de clientes');
  if (c.portrait.provisional) out.push('Foto original de Abdul');
  if (!c.siteUrl) out.push('Dominio de la web');
  return out;
}
