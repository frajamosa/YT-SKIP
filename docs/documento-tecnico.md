# YT-SKIP — Documento técnico

> **Estado: estructura inicial.** Todavía no hay código. Este documento recoge solo lo que ya está decidido en la especificación (`openspec/changes/saltar-anuncios-video/`). Lo marcado «Pendiente (E-0x)» se escribirá cuando esa entrega esté validada por QA; hasta entonces, nada de lo descrito aquí debe leerse como construido.

Entregas previstas:

| Entrega | Contenido | Tareas |
|---|---|---|
| E-01 | Base, manifiesto y ventana de control | 1.x |
| E-02 | Salto de anuncios | 2.x |
| E-03 | Salto de patrocinios | 3.x |

## 1. Propósito y alcance

Extensión de Chrome de uso personal que salta los anuncios de video de `www.youtube.com` y los patrocinios grabados dentro del video.

Capacidades definidas en la especificación:

| Capacidad | Qué cubre | Especificación |
|---|---|---|
| `salto-anuncios` | Detección y salto de los anuncios de video | `specs/salto-anuncios/spec.md` |
| `salto-patrocinios` | Salto de los tramos de patrocinio dentro del video | `specs/salto-patrocinios/spec.md` |
| `control-extension` | Activación, pausa, permisos y privacidad | `specs/control-extension/spec.md` |

Fuera de alcance:

- Banners de la portada, la búsqueda y la barra lateral.
- Autopromoción, introducciones y otras categorías de SponsorBlock.
- Enviar o votar tramos en SponsorBlock; detectar patrocinios que nadie marcó.
- YouTube Music, YouTube Kids, videos incrustados en otros sitios y apps móviles.
- Bloquear solicitudes de red o eludir los avisos de YouTube contra bloqueadores.
- Publicar en Chrome Web Store.

Objetivos de diseño: código pequeño, fácil de reparar y comprobable sin conexión.

## 2. Arquitectura y componentes

Proyecto solo de frontend: sin base de datos y sin backend propio. YouTube no ofrece una API para esto, así que la extensión observa el reproductor en la página.

Componentes decididos:

- **Content script** aislado en `www.youtube.com`: observa el reproductor y actúa sobre él.
- **Ventana de control**, que se abre desde el ícono de la extensión: muestra si está activa o en pausa y permite cambiarlo con mouse o teclado.
- **Módulo de selectores**: único lugar donde viven los selectores de YouTube.
- **Lógica separada del DOM**, para poder probarla con `node --test`.
- **Service worker, condicional**: solo si el content script no puede consultar SponsorBlock directamente. Si se usa o no se sabrá en E-03.

Nombres de archivos, módulos y diagrama: Pendiente (E-01 a E-03).

## 3. Estructura del repositorio

| Ruta | Contenido | Estado |
|---|---|---|
| `extension/` | La extensión que se carga en Chrome | Pendiente (E-01) |
| `tests/` | Pruebas y páginas HTML locales que imitan los estados del reproductor | Pendiente (E-01) |
| `docs/` | Documentación | Este documento |
| `openspec/` | Especificación del proyecto | Existe |

## 4. Modelo de datos

No hay base de datos. El único dato que se guarda es el estado de la extensión (activa o en pausa), en `chrome.storage.local`. En la primera instalación queda activa, y el estado se conserva al reiniciar Chrome.

Clave y formato exactos: Pendiente (E-01).

## 5. Interfaces

### 5.1 Ventana de control

Pendiente (E-01).

### 5.2 Comunicación entre partes de la extensión

Decidido: los cambios de estado llegan a las pestañas abiertas por el evento de cambios de `chrome.storage`, sin recargarlas.

Detalle: Pendiente (E-01).

### 5.3 Permisos del manifiesto

Exigido por la especificación: el único permiso es el de almacenamiento, y los únicos sitios son `www.youtube.com` y la API de SponsorBlock. Sin código remoto.

Manifiesto real: Pendiente (E-01).

## 6. Flujos principales

Aquí se resume el comportamiento exigido; el detalle y los escenarios están en cada `spec.md`. Los tiempos son requisitos, no mediciones.

### 6.1 Salto de anuncios

- Si el botón de omitir está visible y habilitado, se acciona en un máximo de 1 segundo, sin depender del idioma de la página.
- Si el anuncio no tiene botón, o sigue en reproducción después de accionarlo, se silencia y se adelanta hasta su final, en un máximo de 1 segundo desde que se conoce su duración.
- Al volver el video elegido se restauran el silencio y la velocidad que había antes del anuncio. El video elegido nunca se silencia, adelanta ni cambia de velocidad.
- Sigue funcionando con varios anuncios seguidos y al pasar de un video a otro sin recargar la página.
- Si faltan o cambiaron los elementos esperados, la página sigue funcionando y no hay errores no controlados.

Detección: observador de cambios, más una revisión periódica solo mientras dura el anuncio.

Implementación: Pendiente (E-02).

### 6.2 Salto de patrocinios

- Al entrar en un tramo de la categoría patrocinio, la reproducción continúa desde su final en un máximo de 1 segundo. Si hay tramos superpuestos o contiguos, desde el final del último.
- Los tramos de otras categorías se reproducen completos.
- Cada salto muestra un aviso breve que no tapa los controles ni quita el foco.
- Si la persona retrocede a un tramo ya saltado, este se reproduce completo.
- Solo se aplican los tramos del video que se está viendo, y nunca mientras se muestra un anuncio de YouTube.
- Sin tramos, o si SponsorBlock no responde, tarda más de 5 segundos o entrega datos inválidos, no se salta ningún patrocinio y los anuncios se siguen saltando.

Implementación: Pendiente (E-03).

### 6.3 Activar y pausar

- Un solo control activa o pausa anuncios y patrocinios a la vez.
- Al pausar durante un anuncio se restauran el silencio y la velocidad previos y la extensión deja de intervenir.
- En pausa no se consulta SponsorBlock.
- Al reactivar con YouTube abierto, el siguiente anuncio se salta sin recargar.

Implementación: Pendiente (E-01 para el control; E-02 y E-03 para su efecto).

## 7. Integraciones y dependencias externas

- **YouTube (`www.youtube.com`)**: sin API; se observa el HTML del reproductor, que cambia sin aviso. Los selectores se comprueban contra YouTube real durante el desarrollo, no de memoria.
- **API de SponsorBlock**: servicio de terceros, única conexión externa de la extensión. Se consulta por prefijo de hash del identificador del video y categoría `sponsor`; la coincidencia exacta se resuelve en el navegador. No se envían el identificador completo, la cuenta ni un identificador de la persona. El servicio ve la IP de quien consulta.

Dirección, formato de respuesta, largo del prefijo, límites de uso y licencia de los datos de SponsorBlock: Pendiente (E-03), comprobados en su documentación oficial.

La extensión no tiene dependencias. Las de desarrollo, si las hay: Pendiente (E-01).

## 8. Configuración

Sin servidores ni variables de entorno. La única configuración prevista es el estado activo o en pausa (sección 4).

## 9. Cómo cargar, probar y actualizar

- **Cargar en Chrome**: como extensión sin empaquetar, desde `extension/`. Pasos: Pendiente (E-01).
- **Pruebas**: `node --test`, con páginas HTML locales que imitan cada estado del reproductor y respuestas simuladas de SponsorBlock. Comandos exactos: Pendiente (E-01).
- **Actualizar**: no hay servidores; el paso a producción se reduce a instalar y actualizar la extensión. Pasos: Pendiente (cierre).

Límite de las pruebas: los anuncios reales no aparecen a pedido. QA valida con páginas locales; la comprobación final con anuncios reales la hace el dueño del repositorio en su Chrome.

## 10. Decisiones de diseño

| Decisión | Por qué |
|---|---|
| Content script aislado en `www.youtube.com`; service worker solo si hace falta para consultar SponsorBlock | Mantener el código pequeño |
| Dos vías para el anuncio: pulsar «Omitir» y, si sigue, silenciar y mover la posición al final | YouTube puede ignorar pulsaciones hechas por código; la segunda vía es obligatoria |
| Observador de cambios más revisión periódica solo durante el anuncio | No perder estados ni gastar recursos con el video normal |
| Todos los selectores en un solo módulo | Cuando YouTube cambie su HTML hay un solo archivo por corregir |
| SponsorBlock para los patrocinios, por prefijo de hash y solo categoría `sponsor` | No enviar el identificador exacto del video; alcance acotado a patrocinios |
| Un solo control para anuncios y patrocinios | Simplicidad |
| Lógica separada del DOM | Probarla con `node --test`, sin navegador |
| Estado en `chrome.storage.local` y aviso por su evento de cambios | Que pausar y reactivar tengan efecto en las pestañas abiertas sin recargar |
| No bloquear solicitudes de red ni eludir la detección de bloqueadores | Fuera de los objetivos del proyecto |

Riesgos aceptados:

- **YouTube cambia el HTML**: un solo archivo por corregir, y fallo silencioso.
- **Avisos contra bloqueadores y condiciones de uso de YouTube**: riesgo aceptado por ser de uso personal; no se elude.
- **Anuncios reales no disponibles a pedido**: ver sección 9.
- **SponsorBlock es de terceros y sus tramos los marca la comunidad**: puede fallar, faltar o tener errores; ante la duda, no se salta.

Las decisiones tomadas durante el desarrollo y las alternativas descartadas se agregarán con cada entrega.

## 11. Historial de cambios

| Fecha | ID | Resumen |
|---|---|---|
| 2026-12-26 | YT-SKIP | Estructura inicial a partir de la especificación aprobada. Sin código todavía. |
