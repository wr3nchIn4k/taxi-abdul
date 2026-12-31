/** Convierte `content` en HTML. Se ejecuta al compilar, nunca en el navegador. */
import type { Content, Review } from './content';

export const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const hole = (text: string): string => `<p class="hole">${esc(text)}</p>`;

const review = (r: Review): string => `
  <li class="review"><figure>
    <blockquote>${esc(r.text)}</blockquote>
    <figcaption>${esc(r.author)}<span>${esc(r.source)}</span></figcaption>
  </figure></li>`;

const van = (kind: 'front' | 'rear', alt: string, eager: boolean): string => {
  const [w, h] = kind === 'front' ? [1261, 733] : [1228, 748];
  return `<img src="img/${kind}.webp" srcset="img/${kind}-s.webp 760w, img/${kind}.webp ${w}w"
    sizes="(max-width: 700px) 100vw, 1000px" width="${w}" height="${h}" alt="${alt}"
    ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} draggable="false">`;
};

export function renderBody(c: Content): string {
  const tel = `tel:${c.phone.e164}`;
  const letters = [...c.name.toUpperCase()].map((l) => `<span>${esc(l)}</span>`).join('');

  return `
<a class="skip" href="#contenido">Saltar al contenido</a>

<header class="top">
  <a class="brand" href="#inicio">${esc(c.business)}</a>
  <nav aria-label="Secciones">
    <a href="#biografia">Biografía</a>
    <a href="#experiencia">Experiencia</a>
    <a href="#resenas">Reseñas</a>
    <a href="#contacto">Contacto</a>
  </nav>
</header>

<main id="contenido">
  <section class="hero" id="inicio">
    <h1 class="sr">${esc(c.name)}, taxi y minibús en Playa de Muro, Mallorca</h1>
    <div class="word" aria-hidden="true">${letters}</div>
    <div class="stage">
      <button class="van" type="button" aria-label="Tocar el claxon">
        <span class="van-in">
          ${van('front', 'Hyundai Staria blanca con la franja del taxi número 4', true)}
          <i class="beam" aria-hidden="true"></i>
        </span>
      </button>
      <span class="shadow" aria-hidden="true"></span>
    </div>
    <div class="hero-foot">
      <p>Taxi y minibús en Playa de Muro, Mallorca</p>
      <a class="btn btn-light" href="${tel}">Llamar al ${esc(c.phone.display)}</a>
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
            <img src="${c.portrait.src}" width="380" height="528" alt="Retrato de ${esc(c.name)}" loading="lazy">
            <div><strong>${esc(c.name)}</strong><span>Taxi y minibús<br>Playa de Muro</span><b class="dots">4</b></div>
          </div>
          <div class="face back" aria-hidden="true">
            <span>${esc(c.business)}</span>
            <strong>${esc(c.phone.display)}</strong>
            <span>${esc(c.email)}</span>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn btn-line" type="button" id="girar" aria-pressed="false">Girar la tarjeta</button>
          <a class="btn btn-line" href="abdul.vcf" download="abdul-taxi.vcf">Guardar contacto</a>
        </div>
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
      <div class="car">
        <div class="car-pic">
          ${van('rear', 'La Hyundai Staria de Abdul vista por detrás', false)}
          ${c.hotspots.map((h, i) => `<button type="button" class="spot" style="left:${h.x}%;top:${h.y}%" data-spot="${i}" aria-pressed="${i === 0}" aria-label="${esc(h.title)}"></button>`).join('')}
        </div>
        <div class="car-notes" aria-live="polite">
          ${c.hotspots.map((h, i) => `<div data-note="${i}"${i ? ' hidden' : ''}><h3>${esc(h.title)}</h3><p>${esc(h.text)}</p></div>`).join('')}
        </div>
      </div>
    </div>
  </section>

  <div class="road-area">
    <svg class="road" aria-hidden="true"><path class="road-bed"/><path class="road-line"/>
      <g class="mini"><rect x="-23" y="-11" width="46" height="22" rx="7"/><rect class="glass" x="7" y="-8" width="8" height="16" rx="3"/><rect class="glass" x="-18" y="-8" width="4" height="16" rx="2"/><rect class="sign" x="-3" y="-5" width="4" height="10" rx="1.5"/></g>
    </svg>
    <section class="reviews" id="resenas">
      <div class="wrap reviews-head"><h2>Lo que cuentan al bajarse</h2>
        <div class="arrows"><button type="button" data-dir="-1" aria-label="Reseña anterior">←</button><button type="button" data-dir="1" aria-label="Reseña siguiente">→</button></div>
      </div>
      <ul class="rail" tabindex="0" aria-label="Reseñas de clientes">
        ${c.reviews.length
          ? c.reviews.map(review).join('')
          : ['Aquí va la primera reseña real, con nombre y de dónde sale.', 'Aquí va la segunda. Mejor si cuenta un trayecto concreto.', 'Aquí va la tercera. Si es de un turista, en su idioma y traducida.']
              .map((t) => `<li class="review">${hole(t)}</li>`).join('')}
      </ul>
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
