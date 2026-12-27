# Diseño

## Context

YouTube no ofrece una API para esto: se observa el reproductor. Su HTML cambia sin aviso.

## Goals / Non-Goals

**Goals:** código pequeño, fácil de reparar y comprobable sin conexión.
**Non-Goals:** bloquear solicitudes de red o eludir la detección de bloqueadores.

## Decisions

- **Content script aislado en www.youtube.com**, con service worker solo para consultar SponsorBlock: así la consulta no lleva el origen de la página ni deja errores en su consola.
- **Dos vías:** pulsar «Omitir» y, si el anuncio sigue, silenciar y mover la posición al final. YouTube puede ignorar pulsaciones hechas por código, por eso la segunda vía es obligatoria.
- **Adelantar solo con una señal de anuncio:** la capa de anuncio de YouTube, o una duración distinta de la del video elegido ya conocido. Sin señal se silencia y se espera, porque la marca puede haberse quedado sobre el video elegido y, en YouTube, llevarlo a su final puede pasar a otro video. Costo: un anuncio sin señal tarda hasta 2,5 segundos. Lo siguiente queda como respaldo.
- **Deshacer un adelanto equivocado:** si lo adelantado era el video elegido, porque la marca de anuncio se demoró en irse, vuelve a la posición que tenía. Lo que tuvo encima la capa de anuncio de YouTube se trata como anuncio y no se devuelve.
- **Observador de cambios más revisión periódica durante el anuncio**, para no perder estados ni gastar recursos con el video normal.
- **Selectores en un solo módulo**, comprobados contra YouTube real durante el desarrollo.
- **SponsorBlock para los patrocinios**, consultado por prefijo de hash y categoría `sponsor`. Dirección, formato y límites se comprueban en su documentación oficial, no de memoria. El README reconoce la fuente y la licencia de los datos.
- **Un solo control** activa o pausa anuncios y patrocinios.
- **Lógica separada del DOM** para probarla con `node --test`.
- **Estado en `chrome.storage.local`**; los cambios llegan a las pestañas abiertas por su evento de cambios.

## Risks / Trade-offs

- YouTube cambia el HTML → un solo archivo por corregir y fallo silencioso.
- YouTube puede mostrar avisos contra bloqueadores, y esto puede ir contra sus condiciones de uso → riesgo aceptado por ser de uso personal; no se elude.
- Los anuncios reales no aparecen a pedido → QA usa páginas locales que imitan cada estado; la comprobación final con anuncios reales la hace el dueño del repo en su Chrome.
- La página no siempre permite distinguir un anuncio del video elegido → límites aceptados: un anuncio inicial sin capa puede volver a sonar un momento; si el contenido cambia antes que la dirección, el video tarda unos 3 s en volver; si la capa apareciera sobre el video elegido, este quedaría en su final. Se corrigen si se ven en YouTube real.
- SponsorBlock es de terceros y sus tramos los marca la comunidad → puede fallar, faltar o tener errores; ante la duda, no se salta.
