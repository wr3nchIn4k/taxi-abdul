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
}

export interface Figure {
  value: number | null;
  label: string;
}

export interface Hotspot {
  /** Posición sobre la foto trasera, en % */
  x: number;
  y: number;
  title: string;
  text: string;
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
    { x: 20.6, y: 63, title: 'Taxi número 4', text: 'Busca la franja de la puerta con el 4. Ese es Abdul.' },
    { x: 25, y: 43, title: 'Puerta corredera', text: 'Se abre hacia atrás, así que se sube cómodo aunque haya un coche pegado al lado.' },
    { x: 62, y: 22, title: 'Lunas oscuras', text: 'Los cristales de atrás van tintados. En agosto se agradece.' },
    { x: 91, y: 62, title: 'Portón trasero', text: 'Por aquí entran las maletas.' },
  ],
  reviews: [],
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
