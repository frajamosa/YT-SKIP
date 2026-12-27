# YT-SKIP

Extensión de Chrome, de uso personal, para saltar los anuncios de video de YouTube y los patrocinios grabados dentro del video.

> **Estado: en desarrollo.** Por ahora solo existe la ventana para activar o pausar; la extensión todavía no salta anuncios ni patrocinios. Este README describe lo que se decidió construir; cada sección se completará cuando la parte correspondiente esté construida y validada.

## Qué hará

- Saltar los anuncios de video de `www.youtube.com`: pulsar «Omitir» cuando exista y, si el anuncio sigue, silenciarlo y adelantarlo hasta su final.
- Saltar los tramos de patrocinio dentro del video, usando los tramos que la comunidad marca en SponsorBlock. Solo la categoría patrocinio.
- Devolver al video el sonido y la velocidad que tenía antes del anuncio, sin tocar el nivel de volumen.
- Ofrecer un control, desde el ícono de la extensión en Chrome, para activarla o pausarla sin recargar las pestañas abiertas. El estado elegido se conserva al cerrar Chrome.

## Qué no hará

- Quitar banners de la portada, de la búsqueda o de la barra lateral.
- Saltar autopromoción, introducciones u otras categorías de SponsorBlock.
- Enviar o votar tramos en SponsorBlock, ni detectar patrocinios que nadie marcó.
- Funcionar en YouTube Music, YouTube Kids, videos incrustados en otros sitios o apps móviles.
- Bloquear solicitudes de red ni eludir los avisos de YouTube contra bloqueadores.
- Publicarse en Chrome Web Store.

## Instalación

Pendiente. Se instalará en Chrome como extensión sin empaquetar, desde la carpeta `extension/`. Los pasos se escribirán cuando exista una versión validada.

## Uso

Pendiente.

## Privacidad

Lo que exige la especificación:

- Sin telemetría y sin código remoto.
- Único permiso: almacenamiento, para recordar si la extensión está activa o en pausa.
- Únicos sitios: `www.youtube.com` y la API de SponsorBlock (`sponsor.ajay.app`).
- Única conexión externa propia: la consulta de tramos a SponsorBlock. Se envían solo los primeros 5 caracteres del hash SHA-256 del identificador del video y la categoría; la coincidencia exacta se resuelve en el navegador. No se envían el identificador completo, la cuenta ni un identificador de la persona.
- Con la extensión en pausa no se consulta SponsorBlock.

SponsorBlock es un servicio de terceros y, como cualquier servidor, ve la dirección IP de quien lo consulta.

Los permisos y sitios ya están así en el manifiesto y los protege una prueba automática. Lo relativo a la consulta se confirmará cuando esa parte esté construida.

## Límites conocidos

- YouTube cambia su HTML sin aviso. Cuando eso pase, la extensión puede dejar de saltar anuncios hasta que se corrija; no debe interrumpir la página ni la reproducción.
- YouTube puede mostrar avisos contra bloqueadores, y usar la extensión puede ir contra sus condiciones de uso. Es un riesgo aceptado por tratarse de un uso personal; la extensión no intenta eludir esos avisos.
- Los tramos de patrocinio los marca la comunidad: pueden faltar o tener errores. Si SponsorBlock no responde o entrega datos inválidos, no se salta ningún patrocinio y los anuncios se siguen saltando.

## Reconocimiento

Para los patrocinios usará datos de [SponsorBlock](https://sponsor.ajay.app/), bajo licencia [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Los tramos de patrocinio los marca la comunidad de SponsorBlock. Su API y su base de datos se rigen por esa licencia, según la [página oficial de la licencia](https://github.com/ajayyy/SponsorBlock/wiki/Database-and-API-License) (consultada el 26 de diciembre de 2026). Este proyecto es personal y sin fines comerciales, no está afiliado a SponsorBlock y no envía ni vota tramos.

## Desarrollo

- Manifest V3 y JavaScript puro, sin framework, sin bundler y sin dependencias en la extensión.
- La extensión que se carga en Chrome vive en `extension/`; las pruebas, en `tests/`.
- Pruebas: `npm ci` una vez; luego `npm test` (sin navegador) y `npm run test:navegador` (en un Chromium real).
- Especificación: [`openspec/changes/saltar-anuncios-video/`](openspec/changes/saltar-anuncios-video/).
- Documento técnico: [`docs/documento-tecnico.md`](docs/documento-tecnico.md).
