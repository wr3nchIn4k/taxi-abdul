/**
 * La frase del viaje. No hay servidor: monta el texto y abre el correo (o
 * WhatsApp) del propio cliente. La web no guarda ni envía ningún dato.
 */
import { content } from './content';
import { $ } from './motion/util';

const val = (id: string): string => $<HTMLInputElement>(`#${id}`).value.trim();

function message(): string {
  const n = Math.max(1, Number(val('personas')) || 1);
  const day = val('dia');
  const time = val('hora');
  // Mediodía local para que la fecha no baile con la zona horaria.
  const date = day && new Date(`${day}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const people = n === 1 ? 'Soy 1 persona y quiero' : `Somos ${n} y queremos`;
  const join = (prep: string, short: string, place: string): string =>
    /^(el |aeropuerto|hotel|puerto|centro)/i.test(place) ? `${short} ${place.replace(/^el /i, '')}` : `${prep} ${place}`;
  return `Hola, Abdul. ${people} ir ${join('de', 'del', val('origen'))} ${join('a', 'al', val('destino'))}`
    + `${date ? ` el ${date}` : ''}${time ? ` a las ${time}` : ''}. ¿Puedes llevarnos y cuánto costaría?`
      .replace('llevarnos', n === 1 ? 'llevarme' : 'llevarnos');
}

export function initTrip(): void {
  const form = $<HTMLFormElement>('#viaje');
  const status = $<HTMLElement>('.status', form);

  const grow = (el: HTMLInputElement): void => {
    el.style.setProperty('--chars', String(Math.max(el.value.length, el.placeholder.length, 2)));
  };
  form.querySelectorAll<HTMLInputElement>('input[type=text],input[type=number]').forEach((el) => {
    grow(el);
    el.addEventListener('input', () => { grow(el); el.removeAttribute('aria-invalid'); status.textContent = ''; });
  });
  const today = new Date();
  $<HTMLInputElement>('#dia').min = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    .map((n) => String(n).padStart(2, '0')).join('-');

  const ready = (): boolean => {
    for (const id of ['origen', 'destino']) {
      if (val(id)) continue;
      const el = $<HTMLInputElement>(`#${id}`);
      el.setAttribute('aria-invalid', 'true');
      el.focus();
      status.textContent = id === 'destino' ? 'Falta decir a dónde vas.' : 'Falta decir dónde te recoge.';
      return false;
    }
    return true;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!ready()) return;
    const via = (e.submitter as HTMLElement | null)?.dataset.via;
    const text = encodeURIComponent(message());
    location.href = via === 'whatsapp' && content.whatsapp
      ? `https://wa.me/${content.whatsapp}?text=${text}`
      : `mailto:${content.email}?subject=${encodeURIComponent('Viaje en taxi')}&body=${text}`;
    status.textContent = 'Mensaje preparado. Dale a enviar en tu aplicación. Si no se ha abierto nada, cópialo.';
  });

  $('#copiar').addEventListener('click', async () => {
    if (!ready()) return;
    try {
      await navigator.clipboard.writeText(message());
      status.textContent = 'Mensaje copiado.';
    } catch {
      status.textContent = message();
    }
  });
}
