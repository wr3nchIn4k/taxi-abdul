/** Convierte `content` en HTML. Se ejecuta al compilar, nunca en el navegador. */
import QRCode from 'qrcode';
import type { Content, Review } from './content';

export const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const hole = (text: string): string => `<p class="hole">${esc(text)}</p>`;

const ICON = {
  phone: '<path d="M6.6 3.5 9 3l1.8 4.4-2 1.5a12 12 0 0 0 5.3 5.3l1.5-2L20 14l-.5 2.4c-.3 1.5-1.6 2.6-3.1 2.5C9.9 18.5 5.5 14.1 5.1 7.6 5 6.1 5.1 3.8 6.6 3.500z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  save: '<circle cx="10" cy="8.5" r="3.5"/><path d="M3.5 19c.6-3.6 3-5.5 6.5-5.5 1.2 0 2.3.2 3.2.7M18 13v6M15 16h6"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.800L12 16.900l-5.2 2.7 1-5.800L3.6 9.700l5.8-.8z"/>',
};
const icon = (k: keyof typeof ICON): string => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/** QR que guarda el contacto en el móvil al escanearlo. */
function qr(c: Content): string {
  const { size, data } = QRCode.create(`MECARD:N:${c.name} ${c.business};TEL:${c.phone.e164};EMAIL:${c.email};;`, { errorCorrectionLevel: 'M' }).modules;
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x} ${y}h1v1h-1z`;
  return `<svg class="qr" viewBox="-2 -2 ${size + 4} ${size + 4}" role="img" aria-label="Código QR para guardar el contacto"><path d="${d}"/></svg>`;
}

const stars = (n: number | undefined): string =>
  n ? `<p class="stars" aria-label="${n} de 5 estrellas">${[1, 2, 3, 4, 5].map((i) => `<span${i <= n ? ' class="on"' : ''}>${icon('star')}</span>`).join('')}</p>` : '';

const review = (r: Review): string => `
  <li class="review"><figure>
    ${stars(r.stars)}
    <blockquote>${esc(r.text)}</blockquote>
    <figcaption><i aria-hidden="true">${esc(r.author.slice(0, 1).toUpperCase())}</i><span><b>${esc(r.author)}</b>${esc(r.source)}</span></figcaption>
  </figure></li>`;

/** Tarjetas de espera: dicen a las claras que aún no hay reseña. */
const waiting = ['Este sitio es para el primer cliente que quiera contar su viaje.', '¿Te llevó al aeropuerto, a cenar o a la playa? Aquí va tu historia.', 'En español, inglés, alemán o lo que hables. Aquí cabe.']
  .map((t) => `<li class="review empty"><figure><blockquote>${t}</blockquote>
    <figcaption><i aria-hidden="true">?</i><span><b>Tu nombre</b>Reseña pendiente</span></figcaption></figure></li>`).join('');

const poster = (eager: boolean): string => `<img class="poster" src="img/furgo.webp" srcset="img/furgo-s.webp 860w, img/furgo.webp 1720w"
  sizes="(max-width: 860px) 118vw, 1060px" width="1720" height="1000" alt="Furgoneta blanca de taxi con la franja verde y el número 4" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} draggable="false">`;

export function renderBody(c: Content): string {
  const tel = `tel:${c.phone.e164}`;
  const letters = [...c.name.toUpperCase()].map((l) => `<span>${esc(l)}</span>`).join('');

  return `
<a class="skip" href="#contenido">Saltar al contenido</a>

<header class="top">
  <a class="brand" href="#inicio">${esc(c.business)}</a>
  <button class="menu" type="button" aria-expanded="false" aria-controls="menu"><span class="sr">Menú</span><i></i><i></i></button>
  <nav id="menu" aria-label="Secciones">
    <a href="#biografia">Biografía</a>
    <a href="#experiencia">Experiencia</a>
    <a href="#furgoneta">La furgoneta</a>
    <a href="#resenas">Reseñas</a>
    <a href="#contacto">Contacto</a>
  </nav>
</header>

<main id="contenido">
  <section class="hero" id="inicio">
    <h1 class="sr">${esc(c.name)}, taxi y minibús en Playa de Muro, Mallorca</h1>
    <div class="word" aria-hidden="true">${letters}</div>
    <div class="stage"><div class="dock" data-dock="portada"><div class="frame">${poster(true)}</div></div></div>
    <button class="hint" type="button" id="claxon">Arrástrala para girarla. Tócala y pita.</button>
    <div class="hero-foot">
      <p>Taxi y minibús en Playa de Muro, Mallorca</p>
      <div class="hero-cta">
        <a class="btn btn-ghost" href="#furgoneta">Verla por dentro</a>
        <a class="btn btn-light" href="${tel}">Llamar al ${esc(c.phone.display)}</a>
      </div>
    </div>
  </section>

  <div class="road-area">
    <svg class="road" aria-hidden="true"><path class="road-bed"/><path class="road-line"/>
      <g class="mini"><rect x="-23" y="-11" width="46" height="22" rx="7"/><rect class="glass" x="7" y="-8" width="8" height="16" rx="3"/><rect class="glass" x="-18" y="-8" width="4" height="16" rx="2"/><rect class="sign" x="-3" y="-5" width="4" height="10" rx="1.5"/></g>
    </svg>

    <section class="intro wrap" aria-label="Presentación">
      <p class="statement">${esc(c.intro)}</p>
    </section>

    <i class="turn" data-x="right"></i>

    <section class="bio wrap" id="biografia">
      <div class="card-scene">
        <div class="card" id="tarjeta">
          <div class="face front">
            <div class="card-id"><strong>${esc(c.name)}</strong><span>Taxi y minibús<br>Playa de Muro, Mallorca</span></div>
            <img src="${c.portrait.src}" width="380" height="528" alt="Retrato de ${esc(c.name)}" loading="lazy">
            <div class="card-band" aria-hidden="true"><b class="dots">Nº 4</b></div>
          </div>
          <div class="face back" aria-hidden="true">
            <div class="card-id"><span>${esc(c.business)}</span><strong>${esc(c.phone.display)}</strong><span>${esc(c.email)}</span></div>
            ${qr(c)}
          </div>
        </div>
        <button class="flip" type="button" id="girar" aria-pressed="false">Girar la tarjeta y ver el QR</button>
        <ul class="ways">
          <li><a href="${tel}">${icon('phone')}<span><b>Llamar</b>${esc(c.phone.display)}</span></a></li>
          <li><a href="mailto:${esc(c.email)}">${icon('mail')}<span><b>Escribir</b>${esc(c.email)}</span></a></li>
          <li><a href="abdul.vcf" download="abdul-taxi.vcf">${icon('save')}<span><b>Guardar contacto</b>Se añade a tu agenda</span></a></li>
        </ul>
      </div>
      <div class="bio-text">
        <h2>Quién te lleva</h2>
        ${c.bio?.length
          ? c.bio.map((p) => `<p>${esc(p)}</p>`).join('')
          : hole('Falta la biografía: de dónde es Abdul, cuándo llegó a Mallorca, cómo acabó en el taxi y qué le gusta de su trabajo. Con cuatro o cinco frases suyas basta.')}
        <h3>Idiomas</h3>
        ${c.languages?.length
          ? `<ul class="langs">${c.languages.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
          : hole('Falta saber qué idiomas habla.')}
      </div>
    </section>

    <i class="turn" data-x="left"></i>
  </div>

  <section class="exp" id="experiencia">
    <div class="wrap">
      <h2>Al volante</h2>
      <dl class="meter">
        ${c.figures.map((f) => `<div${f.value === null ? ' class="empty"' : ''}><dt>${esc(f.label)}</dt>
          <dd class="dots"${f.value === null ? '' : ` data-count="${f.value}"`}>${f.value === null ? '?<small>Dato pendiente</small>' : f.value}</dd></div>`).join('')}
      </dl>
    </div>
  </section>

  <section class="explorer" id="furgoneta" aria-label="La furgoneta en 3D">
    <div class="dock" data-dock="explorador" tabindex="0" role="group" aria-label="Modelo 3D. Gíralo con las flechas del teclado">
      <div class="frame">${poster(false)}</div>
      ${c.hotspots.map((h, i) => `<button type="button" class="spot" data-spot="${i}" hidden aria-label="${esc(h.title)}"></button>`).join('')}
    </div>
    <div class="ex-head"><h2>Date una vuelta por la furgoneta</h2></div>
    <div class="ex-note" role="status">
      <div data-note="hola"><p>Arrástrala para girarla o pulsa un punto rojo.</p></div>
      ${c.hotspots.map((h, i) => `<div data-note="${i}" hidden><h3>${esc(h.title)}</h3><p>${esc(h.text)}</p></div>`).join('')}
      <div data-note="dentro" hidden><p>Interior orientativo. Arrastra para mirar alrededor.</p></div>
    </div>
    <div class="ex-bar" hidden>
      <div class="seg" role="group" aria-label="Vista">
        <button type="button" data-view="fuera" aria-pressed="true">Por fuera</button>
        <button type="button" data-view="dentro" aria-pressed="false">Por dentro</button>
      </div>
      <div class="ex-out">
        <button type="button" class="chip" id="puertas" aria-pressed="false">Abrir puertas</button>
        <button type="button" class="chip sq" data-zoom="0.85" aria-label="Acercar">+</button>
        <button type="button" class="chip sq" data-zoom="1.18" aria-label="Alejar">−</button>
      </div>
      <div class="ex-in" role="group" aria-label="Asiento" hidden>
        <button type="button" class="chip" data-seat="conductor" aria-pressed="false">Al volante</button>
        <button type="button" class="chip" data-seat="delante" aria-pressed="true">En medio</button>
        <button type="button" class="chip" data-seat="detras" aria-pressed="false">Al fondo</button>
      </div>
    </div>
  </section>

  <div class="road-area">
    <svg class="road" aria-hidden="true"><path class="road-bed"/><path class="road-line"/>
      <g class="mini"><rect x="-23" y="-11" width="46" height="22" rx="7"/><rect class="glass" x="7" y="-8" width="8" height="16" rx="3"/><rect class="glass" x="-18" y="-8" width="4" height="16" rx="2"/><rect class="sign" x="-3" y="-5" width="4" height="10" rx="1.5"/></g>
    </svg>
    <section class="reviews wrap" id="resenas">
      <div class="reviews-text">
        <h2>Lo que cuentan al bajarse</h2>
        <p>¿Has viajado con ${esc(c.name)}? Cuéntalo en dos líneas y ayudas al siguiente.</p>
        <a class="btn btn-red" href="${esc(c.reviewUrl ?? `mailto:${c.email}?subject=${encodeURIComponent('Mi reseña')}&body=${encodeURIComponent('Hola, Abdul. Este es mi comentario sobre el viaje:\n\n\n\nPuedes publicarlo en tu web con este nombre: ')}`)}">Dejar una reseña</a>
      </div>
      <div class="deck-box">
        <ul class="deck" tabindex="0" aria-label="Reseñas de clientes">${c.reviews.length ? c.reviews.map(review).join('') : waiting}</ul>
        <div class="arrows" hidden><button type="button" data-dir="-1" aria-label="Reseña anterior">←</button><button type="button" data-dir="1" aria-label="Reseña siguiente">→</button></div>
      </div>
    </section>
    <i class="turn" data-x="right"></i>
  </div>

  <section class="contact" id="contacto">
    <div class="wrap">
      <h2>¿Adónde vamos?</h2>
      <form class="trip" id="viaje">
        <p>Hola, Abdul. Somos
          <label><span class="sr">Número de personas</span><input id="personas" type="number" inputmode="numeric" min="1" max="99" value="2"></label>
          y queremos ir de
          <label><span class="sr">Lugar de recogida</span><input id="origen" type="text" value="Playa de Muro" autocomplete="off"></label>
          a
          <label><span class="sr">Destino</span><input id="destino" type="text" placeholder="Palma, Alcúdia…" autocomplete="off"></label>
          el <label><span class="sr">Día</span><input id="dia" type="date"></label>
          a las <label><span class="sr">Hora</span><input id="hora" type="time"></label>.
        </p>
        <div class="actions">
          ${c.whatsapp ? '<button class="btn btn-light" type="submit" data-via="whatsapp">Enviar por WhatsApp</button>' : ''}
          <button class="btn ${c.whatsapp ? 'btn-ghost' : 'btn-light'}" type="submit" data-via="email">Preparar correo</button>
          <button class="btn btn-ghost" type="button" id="copiar">Copiar mensaje</button>
        </div>
        <p class="status" role="status"></p>
      </form>
      <div class="direct">
        <p>Si es para ahora, mejor llama.</p>
        <a class="phone" href="${tel}">${esc(c.phone.display)}</a>
        <a class="mail" href="mailto:${esc(c.email)}">${esc(c.email)}</a>
      </div>
    </div>
    <footer class="wrap"><span>${esc(c.business)}</span><span>Playa de Muro, Mallorca</span></footer>
  </section>
</main>

<a class="callbar" href="${tel}">Llamar a ${esc(c.name)}</a>`;
}

export function renderVcf(c: Content): string {
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:;${c.name};;;`, `FN:${c.name} (${c.business})`,
    `ORG:${c.business}`, `TEL;TYPE=CELL:${c.phone.e164}`, `EMAIL:${c.email}`, 'END:VCARD', ''].join('\r\n');
}

export function renderHead(c: Content, indexable: boolean): string {
  const ld = {
    '@context': 'https://schema.org', '@type': 'TaxiService', name: c.business,
    provider: { '@type': 'LocalBusiness', name: c.business, telephone: c.phone.e164, email: c.email,
      address: { '@type': 'PostalAddress', addressLocality: 'Playa de Muro', addressRegion: 'Illes Balears', addressCountry: 'ES' },
      ...(c.siteUrl ? { url: c.siteUrl } : {}) },
    areaServed: 'Mallorca',
  };
  return [
    indexable ? '' : '<meta name="robots" content="noindex,nofollow">',
    c.siteUrl ? `<link rel="canonical" href="${esc(c.siteUrl)}/">` : '',
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n  ');
}
