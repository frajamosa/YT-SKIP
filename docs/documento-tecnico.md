# YT-SKIP — Documento técnico

> **Estado: en desarrollo.** Está construida y validada la entrega E-01: la base, el manifiesto y la ventana para activar o pausar. La extensión todavía **no actúa sobre YouTube**. Lo marcado «Pendiente (E-0x)» es lo que exige la especificación (`openspec/changes/saltar-anuncios-video/`) y se documentará cuando esa entrega esté validada por QA; hasta entonces no debe leerse como construido.

| Entrega | Contenido | Tareas | Estado |
|---|---|---|---|
| E-01 | Base, manifiesto y ventana de control | 1.x | Validada por QA |
| E-02 | Salto de anuncios | 2.x | Pendiente |
| E-03 | Salto de patrocinios | 3.x | Pendiente |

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

Componentes construidos (E-01):

- **Estado compartido** (`extension/src/estado.js`): lee, guarda y avisa los cambios del estado activa o en pausa. Lo usa la ventana de control y lo usará el script de YouTube.
- **Ventana de control** (`extension/popup/`): se abre desde el ícono de la extensión, muestra si está activa o en pausa y permite cambiarlo con mouse o teclado.

Componentes decididos y aún no documentados:

- **Content script** aislado en `www.youtube.com`: observa el reproductor y actúa sobre él. Pendiente (E-02). En E-01 el manifiesto no declara ningún script en YouTube.
- **Módulo de selectores**: único lugar donde viven los selectores de YouTube. Pendiente (E-02).
- **Lógica separada del DOM**, para poder probarla con `node --test`.
- **Service worker, condicional**: solo si el content script no puede consultar SponsorBlock directamente. En E-01 no hay service worker; si hace falta se sabrá en E-03.

```mermaid
flowchart LR
    V["Ventana de control<br>popup/popup.js"] -->|leer / guardar| E["estado.js"]
    E <--> S[("chrome.storage.local<br>clave «activa»")]
    S -. "onChanged" .-> E
    E -. "alCambiar" .-> V
    E -. "alCambiar" .-> C["Script de YouTube<br>Pendiente (E-02)"]
```

### Cómo se comparte código entre archivos

Los archivos de la extensión son **scripts clásicos**, no módulos ES: cada uno es una función que se ejecuta al cargarse y publica lo suyo en el objeto global `globalThis.YTSkip` (por ejemplo `globalThis.YTSkip.estado`). Se eligió así porque los scripts de contenido de Chrome no pueden ser módulos ES, y el mismo archivo debe servir en la ventana, en YouTube y en las pruebas.

Consecuencia: el orden de carga importa. `popup.html` carga `../src/estado.js` antes que `popup.js`. Las pruebas, que sí son módulos ES, importan el archivo por su efecto (`import '../extension/src/estado.js'`) y leen `globalThis.YTSkip`.

## 3. Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `extension/manifest.json` | Manifiesto V3: permisos, íconos y ventana |
| `extension/icons/` | Íconos `icono-16.png`, `icono-32.png`, `icono-48.png` e `icono-128.png` |
| `extension/src/estado.js` | Estado activa o en pausa, compartido |
| `extension/popup/popup.html`, `popup.css`, `popup.js` | Ventana de control |
| `tests/estado.test.js` | Pruebas del estado, con un almacén falso |
| `tests/permisos.test.js` | Revisión automática del manifiesto y del código de `extension/` |
| `tests/navegador/navegador.js` | Abre un Chromium aislado con la extensión cargada |
| `tests/navegador/ventana.test.js` | Pruebas de la ventana en un Chromium real |
| `package.json`, `package-lock.json` | Comandos de prueba y dependencia de desarrollo |
| `docs/` | Documentación |
| `openspec/` | Especificación del proyecto |

Todo lo que Chrome carga está en `extension/`; nada fuera de esa carpeta forma parte de la extensión instalada. El script de YouTube y las páginas locales que imitan el reproductor: Pendiente (E-02).

## 4. Modelo de datos

No hay base de datos. El único dato que se guarda es el estado de la extensión, en `chrome.storage.local`:

| Clave | Tipo | Significado |
|---|---|---|
| `activa` | booleano | `true`: activa. `false`: en pausa. Sin valor: activa |

- **Sin valor guardado significa activa.** Así la primera instalación queda activa sin escribir nada. La regla es `valor !== false`: cualquier cosa distinta de `false` se lee como activa, y si el valor se borra la extensión vuelve a estar activa.
- Al guardar, el valor se convierte siempre a booleano.
- Se usa el área `local`, no `sync`: el estado no sale del navegador ni se copia a otros equipos.
- El estado se conserva al cerrar y volver a abrir el navegador (validado por QA).

## 5. Interfaces

### 5.1 Módulo de estado (`extension/src/estado.js`)

Se publica en `globalThis.YTSkip.estado`:

| Función | Qué hace |
|---|---|
| `leer(almacen?)` | Devuelve una promesa con `true` (activa) o `false` (en pausa) |
| `guardar(activa, almacen?)` | Guarda el estado como booleano |
| `alCambiar(aviso, almacen?)` | Llama a `aviso(activa)` cada vez que cambia la clave `activa` del área `local`; ignora otras claves y otras áreas |

El parámetro opcional `almacen` es por defecto `chrome.storage`. Existe para que las pruebas pasen un almacén falso y la lógica se pueda probar sin navegador.

Los errores de `chrome.storage` no se capturan aquí: la promesa se rechaza y decide quien llama.

### 5.2 Ventana de control (`extension/popup/`)

Se abre con el ícono de la extensión (`action.default_popup`). Contiene:

- Un texto de estado (`#estado`, `role="status"`): «Cargando…» al abrir, luego «Activa» o «En pausa».
- Un interruptor (`#activa`): casilla con `role="switch"` y nombre accesible «Saltar anuncios y patrocinios». Está deshabilitado hasta que se lee el estado. El texto y el interruptor están dentro de la misma etiqueta, así que un clic en cualquiera de los dos lo cambia.
- Una línea descriptiva (`#detalle`).

Comportamiento (`popup.js`):

1. Al abrir, lee el estado y lo muestra. Si la lectura falla, muestra «No se pudo leer el estado» y el interruptor queda deshabilitado.
2. Al cambiar el interruptor, muestra de inmediato el estado nuevo y luego lo guarda. Si guardar falla, vuelve a leer y muestra el estado real.
3. Se suscribe a `alCambiar`: si el estado cambia desde otra ventana, se actualiza sola.

Accesibilidad y apariencia: se usa con teclado (Tab para llegar, Espacio para cambiar) y el foco es visible. Sigue el tema claro u oscuro del sistema (`prefers-color-scheme`) y quita la animación con `prefers-reduced-motion`. El idioma de la página es `es-419`. Ancho fijo de 260 px.

### 5.3 Comunicación entre partes de la extensión

No hay mensajes entre partes. Todas leen y escriben la misma clave, y se enteran de los cambios por el evento `chrome.storage.onChanged`. Así un cambio hecho en la ventana llega a todas las ventanas y pestañas abiertas sin recargarlas. QA lo comprobó entre dos ventanas de control; el efecto sobre una pestaña de YouTube es de E-02.

### 5.4 Manifiesto (`extension/manifest.json`)

| Campo | Valor |
|---|---|
| `manifest_version` | `3` |
| `name` / `version` | `YT-SKIP` / `0.1.0` |
| `minimum_chrome_version` | `120` |
| `permissions` | `["storage"]` |
| `host_permissions` | `https://www.youtube.com/*` y `https://sponsor.ajay.app/*` |
| `action.default_popup` | `popup/popup.html` |

No declara `content_scripts`, `background`, `web_accessible_resources`, `externally_connectable`, `content_security_policy` ni permisos opcionales. El sitio de SponsorBlock ya está declarado, pero en E-01 la extensión no hace ninguna solicitud de red.

`tests/permisos.test.js` protege estas reglas: falla si aparece otro permiso, otro sitio, código remoto (`eval`, `new Function`, `importScripts`, `import()` o recursos cargados por dirección externa), una dirección que no sea de `https://sponsor.ajay.app`, otra vía de red (`XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`) o un archivo nombrado en el manifiesto que no exista. Si más adelante se agregan scripts de contenido, exige que solo coincidan con `https://www.youtube.com/*`.

## 6. Flujos principales

Aquí se resume el comportamiento exigido; el detalle y los escenarios están en cada `spec.md`. Los tiempos son requisitos, no mediciones.

### 6.1 Salto de anuncios

- Si el botón de omitir está visible y habilitado, se acciona en un máximo de 1 segundo, sin depender del idioma de la página.
- Si el anuncio no tiene botón, o sigue en reproducción después de accionarlo, se silencia y se adelanta hasta su final, en un máximo de 1 segundo desde que se conoce su duración.
- Al volver el video elegido se restauran el silencio y la velocidad que había antes del anuncio, aunque la persona los cambie durante el anuncio. El video elegido nunca se silencia, adelanta ni cambia de velocidad, y el nivel de volumen no se modifica.
- Sigue funcionando con varios anuncios seguidos y al pasar de un video a otro sin recargar la página.
- Si faltan o cambiaron los elementos esperados, la página sigue funcionando y no hay errores no controlados.

Detección: observador de cambios, más una revisión periódica solo mientras dura el anuncio.

Implementación: Pendiente (E-02).

### 6.2 Salto de patrocinios

- Al entrar en un tramo de la categoría patrocinio, la reproducción continúa desde su final en un máximo de 1 segundo. Si hay tramos superpuestos o contiguos, desde el final del último.
- Los tramos de otras categorías, o con una acción distinta de saltar (`skip`), se reproducen completos.
- Cada salto muestra un aviso breve que no tapa los controles ni quita el foco, y que desaparece solo entre 2 y 5 segundos después.
- Si la persona retrocede a un tramo ya saltado durante la misma reproducción, este se reproduce completo. La reproducción termina al cambiar de video o recargar; repetir el mismo video o pausar y reactivar la extensión no la termina.
- Solo se aplican los tramos del video que se está viendo, y nunca mientras se muestra un anuncio de YouTube.
- Un tramo no se salta si la duración registrada con él es mayor que 0 y difiere en más de 2 segundos de la del video.
- Sin tramos, o si SponsorBlock no responde, tarda más de 5 segundos o entrega datos inválidos, no se salta ningún patrocinio y los anuncios se siguen saltando. Si la respuesta mezcla tramos válidos e inválidos, se ignoran solo los inválidos.

Implementación: Pendiente (E-03).

### 6.3 Activar y pausar

- Un solo control activa o pausa anuncios y patrocinios a la vez.
- Al pausar durante un anuncio se restauran el silencio y la velocidad previos y la extensión deja de intervenir.
- En pausa no se consulta SponsorBlock.
- Al reactivar con YouTube abierto, el siguiente anuncio se salta sin recargar, y se consultan los tramos del video abierto.

El control y el estado guardado están construidos (secciones 4 y 5). Su efecto sobre anuncios y patrocinios: Pendiente (E-02 y E-03).

## 7. Integraciones y dependencias externas

- **YouTube (`www.youtube.com`)**: sin API; se observa el HTML del reproductor, que cambia sin aviso. Los selectores se comprueban contra YouTube real durante el desarrollo, no de memoria.
- **API de SponsorBlock** (`https://sponsor.ajay.app`): servicio de terceros, única conexión externa de la extensión. La especificación exige consultar con un prefijo de 5 caracteres del hash SHA-256 del identificador del video y la categoría `sponsor`, más, si hace falta, parámetros fijos que no identifican (`actionType=skip`, `service=YouTube`); sin cookies ni `Referer` con el identificador del video. La coincidencia exacta se resuelve en el navegador. No se envían el identificador completo, la cuenta ni un identificador de la persona. El servicio ve la IP de quien consulta.

Ruta exacta, formato de respuesta y manejo de errores: Pendiente (E-03).

**Licencia de los datos de SponsorBlock** (comprobada el 26-dic-2026 en su fuente oficial): la API y la base de datos se rigen por CC BY-NC-SA 4.0, salvo permiso explícito de su autor. Fuente: <https://github.com/ajayyy/SponsorBlock/wiki/Database-and-API-License>, enlazada desde <https://wiki.sponsor.ajay.app/w/API_Docs>. La plantilla de reconocimiento que publica el autor está en <https://gist.github.com/ajayyy/4b27dfc66e33941a45aeaadccb51de71>; el README la sigue. Esas páginas no indican un límite de consultas para la lectura de tramos.

La extensión no tiene dependencias. La única dependencia de desarrollo es `playwright-core`, que las pruebas de navegador usan para abrir Chromium con la extensión cargada.

## 8. Configuración

Sin servidores. La única configuración de la extensión es el estado activo o en pausa (sección 4).

Variables de entorno, solo para las pruebas de navegador:

| Variable | Efecto |
|---|---|
| `YTSKIP_CHROMIUM` | Ruta del ejecutable de Chromium que se usará, en vez del de Playwright |
| `YTSKIP_VER` | Con el valor `1`, el navegador se abre a la vista en vez de oculto |

## 9. Cómo cargar, probar y actualizar

### 9.1 Pruebas

Requiere Node.js 21 o superior: `npm test` pasa patrones de archivos a `node --test`, y eso existe desde Node 21. `package.json` no fija un mínimo; se probó con Node 24. Desde la raíz del repositorio:

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala la dependencia de desarrollo |
| `npm test` | Pruebas sin navegador: `tests/*.test.js` (estado y permisos) |
| `npm run test:navegador` | Pruebas en un Chromium real: `tests/navegador/*.test.js`. Tarda entre 1 y 1,5 minutos |
| `npx playwright-core install chromium` | Descarga Chromium, si las pruebas de navegador avisan que no hay ninguno |

Las pruebas de navegador crean un perfil temporal, cargan `extension/` en un Chromium aislado, abren la ventana como página (`chrome-extension://<id>/popup/popup.html`) y borran el perfil al terminar. Buscan el Chromium de Playwright o cualquier otra versión que Playwright ya tenga instalada. Como la extensión no tiene service worker, el identificador se lee en `chrome://extensions/`.

Qué cubren: estado inicial activo, cambio con mouse y con teclado, aviso a otra ventana abierta sin recargar, y conservación de la pausa al cerrar y reabrir el navegador.

Lo que QA no pudo comprobar en E-01, y queda para la prueba final en Chrome real:

- El clic en el ícono de la barra: la ventana se probó abierta como página.
- Chrome 120, la versión mínima del manifiesto: se probó en el Chromium de Playwright.

Páginas locales que imitan el reproductor y respuestas simuladas de SponsorBlock: Pendiente (E-02 y E-03). Los anuncios reales no aparecen a pedido: QA valida con páginas locales, y la comprobación final con anuncios reales la hace el dueño del repositorio en su Chrome.

### 9.2 Cargar y actualizar en Chrome

Como extensión sin empaquetar, desde la carpeta `extension/`. No hay servidores: el paso a producción se reduce a instalar y actualizar la extensión. Los pasos están en `docs/YT-SKIP/paso-a-produccion.md`, todavía como borrador: nadie los ha ejecutado en Chrome real.

Dos cosas que conviene saber al desarrollar:

- Chrome no inyecta la extensión en páginas ya cargadas: después de instalarla o recargarla hay que recargar las pestañas de YouTube abiertas.
- Tras recargar la extensión, en las pestañas no recargadas sigue corriendo la versión anterior, desconectada: no responde al control de activar o pausar. Esto sale del funcionamiento de Chrome; no se probó.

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
| Scripts clásicos que publican en `globalThis.YTSkip`, en vez de módulos ES | Los scripts de contenido no pueden ser módulos ES; un mismo archivo sirve en la ventana, en YouTube y en las pruebas |
| Sin valor guardado significa activa | La primera instalación queda activa sin escribir nada, y un valor borrado no deja la extensión apagada |
| Sin service worker en E-01 | Solo se agregará si la consulta directa a SponsorBlock no funciona (E-03) |
| La ventana muestra el cambio antes de guardarlo y, si guardar falla, vuelve al estado real | Respuesta inmediata sin mostrar un estado falso |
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
| 2026-12-26 | YT-SKIP E-01 | Base de la extensión: manifiesto, estado guardado, ventana para activar o pausar y pruebas. Se ajustan los requisitos citados a la especificación precisada (largo del prefijo, volumen, acción `skip`, duración del aviso, duración del video, respuesta mixta) y se anota la licencia de los datos de SponsorBlock. |
