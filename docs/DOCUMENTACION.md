# Documentación técnica

Web informativa de Abdul, taxi Nº 4 y minibús de Playa de Muro (Mallorca). Una página, estática, sin servidor propio, sin base de datos y sin cookies.

## 1. Decisiones y por qué

| Decisión | Motivo |
|---|---|
| TypeScript, no JavaScript a secas | El navegador recibe JavaScript igual. A cambio, si borras un dato o escribes mal un campo, falla al compilar y no delante de un cliente. |
| Vite | Servidor de desarrollo con recarga al momento y salida optimizada, casi sin configuración. |
| Sin React ni similares | Es una página con cinco secciones. Un framework añadiría peso y mantenimiento sin aportar nada. |
| Sin librerías de animación | Los efectos son pocos y a medida. Todo el JavaScript ocupa unos 4 KB comprimido. |
| HTML generado al compilar | Google y quien tenga JavaScript desactivado reciben la página completa. |
| Fuentes alojadas en la propia web | Carga más rápida y no se envía la IP del visitante a Google Fonts. |
| Formulario sin servidor | Prepara un mensaje y abre el correo del cliente. No se almacena nada, no hay backend que pagar ni que asegurar. |

## 2. Estructura

```
index.html               Esqueleto. El contenido entra en <!--app-head--> y <!--app-body-->
vite.config.ts           Configuración de Vite
plugins/content.ts       Inyecta el contenido, crea abdul.vcf y vigila los datos pendientes
scripts/demo.mjs         Junta dist/ en un único HTML para enseñarlo
public/img/              Fotos ya tratadas
src/
  content.ts             TODOS los textos y datos
  render.ts              Convierte content.ts en HTML (solo al compilar)
  main.ts                Arranque: estilos y módulos
  trip.ts                Frase del viaje, correo, WhatsApp y copiar
  motion/
    word.ts              Letras gigantes que se estiran
    van.ts               Furgoneta de portada y claxon
    road.ts              Carretera que se dibuja al bajar
    reveal.ts            Frase que se enciende y contador de cifras
    card.ts              Tarjeta de visita que se inclina y gira
    panels.ts            Puntos sobre el coche y carrusel de reseñas
    util.ts              Utilidades comunes
  styles/
    tokens.css           Colores, fuentes, tiempos y curvas
    base.css             Reglas generales, botones y huecos pendientes
    sections.css         Estilos por sección y adaptación a móvil
```

### Cómo se monta la página

1. `src/content.ts` define los datos con tipos.
2. `plugins/content.ts` llama a `renderHead`, `renderBody` y `renderVcf` durante la compilación.
3. Vite procesa el CSS y el TypeScript, les pone un hash en el nombre y lo deja todo en `dist/`.
4. En el navegador, `main.ts` arranca cada efecto por separado. Si uno falla, los demás siguen.

Todo texto de `content.ts` pasa por `esc()`, que neutraliza HTML. Escribe texto normal, sin etiquetas.

## 3. Cambiar contenido

### Datos pendientes

Un `null` (o `reviews` vacío) significa que falta el dato. La web pinta un hueco rojo discontinuo, `npm run build` lo avisa y `npm run build:publicar` se niega a compilar. Hoy faltan:

- Biografía
- Idiomas
- Años al volante
- Plazas para pasajeros
- Reseñas reales
- Foto original de Abdul
- Dominio

La lista viva la calcula `missing()` en `src/content.ts`.

### Ejemplos

```ts
bio: ['Primer párrafo.', 'Segundo párrafo.'],
languages: ['Español', 'Inglés'],
reviews: [{ text: 'Lo que dijo el cliente', author: 'Nombre', source: 'Google' }],
whatsapp: '34636505702',   // solo si Abdul confirma que usa WhatsApp en ese número
siteUrl: 'https://dominio.com',   // sin barra al final
```

- **Foto de Abdul:** guarda la nueva en `public/img/`, cambia `portrait.src` y pon `provisional: false`. Vertical, mínimo 760 × 1056 px. La actual está sacada de la foto de la tarjeta, por eso se ve borrosa.
- **Teléfono:** cambia `display` y `e164` a la vez. También aparece en la `<meta name="description">` de `index.html`.
- **Reseñas:** solo reales y con permiso. Publicar reseñas falsas es una práctica desleal según la ley española y europea.

### Color

`--brand` (rojo) y `--brand-deep` (letras de portada) en `src/styles/tokens.css` cambian toda la web. Fuera de ahí quedan tres sitios: `theme-color` en `index.html`, el fondo de `public/icon.svg` y los tonos claros de aviso (`.hole`, `.meter`) en el CSS. Mantén un contraste mínimo de 4,5 entre `--brand` y blanco.

## 4. Animaciones

Dos reglas para todas: se apagan si el usuario pide menos movimiento en su sistema (`prefers-reduced-motion`), y los bucles solo corren mientras su sección se ve (`loopWhileVisible`).

| Efecto | Cómo funciona |
|---|---|
| Letras de ABDUL | Fuente variable Anybody. Se mide el ancho de cada letra con el eje `wdth` a 50, 100 y 150. En cada fotograma, la cercana al cursor pide más ancho y una búsqueda binaria encoge el resto para que el total mida lo mismo que la pantalla. Sin cursor, las recorre una ola lenta. |
| Furgoneta | Entra con CSS, sigue un poco al cursor y se marcha por la izquierda según el scroll. |
| Claxon | Al pulsar la furgoneta. Dos notas generadas con Web Audio, sin archivo. Nunca suena solo. |
| Carretera | Camino SVG calculado según el alto real de las secciones. Baja por los márgenes y cruza por los `<i class="turn">`. Una tabla traduce la altura del scroll a longitud recorrida. Se recalcula si cambia el tamaño. |
| Frase de presentación | Cada palabra se enciende según el scroll. |
| Tarjeta | Giro y perspectiva con CSS 3D. |
| Barra de llamada en móvil | `animation-timeline: scroll()`. En navegadores sin soporte, se ve siempre. |

Para añadir una sección, copia una de `render.ts`. Si quieres que la carretera cruce antes o después, pon `<i class="turn" data-x="left">` o `"right"`: el valor indica el margen al que va.

## 5. Fotos

Salen de las que mandó Abdul. Tratamiento hecho:

- Fondo recortado, así no aparecen los peatones ni las matrículas de otros coches.
- Pegatina de Grúas Palma eliminada de la puerta. Es publicidad de otra empresa con otro teléfono.
- Matrícula trasera tapada.

Cada una existe a tamaño completo (unos 1.250 px) y a 760 px para móvil. Los originales no están en el repositorio. El escudo municipal de la tarjeta no se usa en la web: su uso suele requerir permiso del Ayuntamiento.

Las posiciones de los puntos sobre el coche (`hotspots`) son porcentajes de la foto trasera. Si cambias la foto, recolócalos.

## 6. Frase del viaje

`src/trip.ts` monta el mensaje con los campos y abre `mailto:` o `wa.me`. Origen y destino son obligatorios. La web no puede saber si el correo llegó a enviarse, por eso dice "Mensaje preparado" y no "enviado". Quien no tenga aplicación de correo puede usar "Copiar mensaje".

El botón de WhatsApp aparece solo si `whatsapp` tiene valor.

## 7. Accesibilidad y rendimiento

- Un único `h1`, encabezados en orden, etiquetas en todos los campos y foco visible.
- Todo se maneja con teclado, incluidos la tarjeta, los puntos del coche y las reseñas.
- Imágenes con medidas declaradas para evitar saltos. Las que no están en portada cargan al acercarse.
- Las fuentes se dividen por alfabeto: el navegador baja solo la parte que necesita.

## 8. Buscadores

- La versión de vista previa lleva `noindex`. `build:publicar` lo quita.
- Hay datos estructurados `TaxiService` con teléfono, correo y zona, y URL canónica si existe `siteUrl`.
- Faltan `robots.txt`, `sitemap.xml` y la imagen para compartir. Necesitan el dominio definitivo.
- Lo que más ayuda a un taxista local es su ficha de Google Business Profile, enlazada con la web.

## 9. Publicar

Hace falta Node 22 o superior.

1. Rellena lo pendiente en `src/content.ts`.
2. Ejecuta `npm run build:publicar`.
3. Sube `dist/` a cualquier hosting estático. Comando de compilación: `npm run build:publicar`. Carpeta de salida: `dist`.

Las rutas son relativas, así que funciona en la raíz o en una subcarpeta. Activa HTTPS. Los archivos de `assets/` llevan hash y admiten caché de un año. `index.html` no debe quedarse en caché.

### Antes de abrirla al público

- [ ] Abdul ha revisado los textos y autoriza su foto, teléfono y correo
- [ ] Color rojo confirmado: su tarjeta y su taxi van en verde
- [ ] Cada reseña es real y tiene permiso
- [ ] Aviso legal con los datos del titular (nombre, NIF, domicilio y contacto). Lo exige la LSSI a las webs con actividad económica. No está hecho porque faltan esos datos
- [ ] Texto de privacidad breve: los mensajes que recibe Abdul contienen datos personales
- [ ] Prueba real de llamada, correo y contacto en un iPhone y un Android

## 10. Comprobado y sin comprobar

Probado en Chrome a 360, 390, 820, 844 (horizontal), 1280, 1440 y 1920 px: sin desbordes horizontales. En escritorio, sin errores de consola en claxon, tarjeta, puntos, carrusel, validación y copia del mensaje. También sin JavaScript y con movimiento reducido.

Sin probar: Safari, Firefox y móviles físicos. No hay pruebas automáticas en el repositorio.

## 11. Problemas típicos

| Síntoma | Causa |
|---|---|
| `No se puede publicar, faltan datos` | Hay campos a `null` en `content.ts`. La lista sale en el propio error. |
| Página sin estilos al abrir `dist/index.html` con doble clic | El navegador bloquea módulos desde archivo. Usa `npm run preview` o `npm run demo`. |
| "Preparar correo" no hace nada | Ese equipo no tiene aplicación de correo asociada. |
| La carretera pisa un texto | Falta un `.turn` entre secciones o el texto está fuera de `.wrap`. |
