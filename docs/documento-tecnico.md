# YT-SKIP — Documento técnico

> **Estado: versión 0.1.1, validada en local y, en parte, en YouTube real.** QA validó el commit `359544e`, que reúne las entregas E-01, E-02, E-03 y las correcciones M-01, M-02 y M-03: 36 de 36 escenarios de la especificación, contra una imitación local del reproductor. Con esta versión, en un Chromium aislado y sin cuenta, QA comprobó además en YouTube real que los anuncios previos se cortan y que el video elegido no se mueve cuando la marca de anuncio se demora hasta 1500 ms (con la marca simulada, porque no se vio demorarse sola). La persona que la usa probó la versión anterior (0.1.0) en su Chrome y funciona bien; no se registró qué casos cubrió. **Casi todo lo demás se comprobó contra la imitación, no contra YouTube.** La sección 11 separa lo comprobado de lo que no, y con qué versión.

| Entrega | Contenido | Estado |
|---|---|---|
| E-01 | Base, manifiesto y ventana de control | Validada por QA |
| E-02 | Salto de anuncios | Validada por QA |
| E-03 | Salto de patrocinios | Validada por QA |
| M-01 | Protección del video elegido en las transiciones de anuncios | Validada por QA |
| M-02 | Devolver el video elegido si se adelantó por error | Validada por QA |
| M-03 | No adelantar sin una señal de que es un anuncio | Validada por QA |

## 1. Propósito y alcance

Extensión de Chrome de uso personal que salta los anuncios de video de `www.youtube.com` y los patrocinios grabados dentro del video.

La especificación está en la carpeta `openspec/`, en el cambio «saltar-anuncios-video», que define tres capacidades:

| Capacidad | Qué cubre |
|---|---|
| `salto-anuncios` | Detección y salto de los anuncios de video |
| `salto-patrocinios` | Salto de los tramos de patrocinio dentro del video |
| `control-extension` | Activación, pausa, permisos y privacidad |

Fuera de alcance:

- Banners de la portada, la búsqueda y la barra lateral.
- Autopromoción, introducciones y otras categorías de SponsorBlock.
- Enviar o votar tramos en SponsorBlock; detectar patrocinios que nadie marcó.
- YouTube Music, YouTube Kids, videos incrustados en otros sitios y apps móviles.
- Bloquear solicitudes de red o eludir los avisos de YouTube contra bloqueadores.
- Publicar en Chrome Web Store.

Shorts y transmisiones en vivo no se nombran en la especificación: solo se exige que la extensión no los rompa.

Objetivos de diseño: código pequeño, fácil de reparar y comprobable sin conexión.

## 2. Arquitectura y componentes

Proyecto solo de frontend: sin base de datos y sin backend propio. YouTube no ofrece una API para esto, así que la extensión observa el reproductor en la página.

```mermaid
flowchart LR
    subgraph pagina["Pestaña de www.youtube.com (script de contenido)"]
        C["contenido.js<br>conecta todo"]
        SEL["selectores.js<br>HTML de YouTube"]
        A["anuncios.js"]
        P["patrocinios.js"]
        AV["aviso.js"]
        C --> SEL
        C --> A
        C --> P
        P -. "al saltar" .-> AV
    end
    V["Ventana de control<br>popup/"] -->|leer / guardar| E["estado.js"]
    C -->|leer| E
    E <--> S[("chrome.storage.local<br>clave «activa»")]
    S -. "onChanged" .-> E
    C -->|"mensaje «tramos» + id"| SW["Service worker<br>servicio.js + sponsorblock.js"]
    SW -->|"GET con prefijo de 5 caracteres"| API[("API de SponsorBlock")]
```

| Componente | Archivo | Qué hace |
|---|---|---|
| Estado compartido | `extension/src/estado.js` | Lee, guarda y avisa los cambios de activa o en pausa |
| Ventana de control | `extension/popup/` | Muestra el estado y permite cambiarlo |
| Selectores | `extension/src/selectores.js` | Único lugar con datos del HTML de YouTube |
| Salto de anuncios | `extension/src/anuncios.js` | Decide cuándo silenciar, pulsar «Omitir», adelantar, devolver lo adelantado por error y reponer |
| Salto de patrocinios | `extension/src/patrocinios.js` | Decide cuándo saltar un tramo y recuerda los ya saltados |
| Aviso | `extension/src/aviso.js` | Muestra «Patrocinio saltado» sobre el reproductor |
| Script de contenido | `extension/src/contenido.js` | Escucha la página y llama a los anteriores |
| Consulta de tramos | `extension/src/sponsorblock.js` | Arma la consulta a SponsorBlock y valida la respuesta |
| Service worker | `extension/src/servicio.js` | Recibe el pedido de tramos y hace la consulta |

La lógica (`anuncios.js`, `patrocinios.js`, `sponsorblock.js`, `estado.js`) no busca nada en el documento por su cuenta: recibe por parámetro el video, el reloj, los selectores o la función de red. Por eso se prueba con `node --test`, sin navegador.

### Cómo se comparte código entre archivos

Los archivos de la extensión son **scripts clásicos**, no módulos ES: cada uno es una función que se ejecuta al cargarse y publica lo suyo en el objeto global `globalThis.YTSkip` (por ejemplo `globalThis.YTSkip.estado`). Se eligió así porque los scripts de contenido de Chrome no pueden ser módulos ES, y el mismo archivo debe servir en la ventana, en YouTube, en el service worker y en las pruebas.

Consecuencias:

- **El orden de carga importa.** El manifiesto carga en YouTube, en este orden: `estado.js`, `selectores.js`, `anuncios.js`, `patrocinios.js`, `aviso.js` y `contenido.js`, que usa a todos los anteriores. `popup.html` carga `../src/estado.js` antes que `popup.js`.
- El service worker sí es un módulo (`"type": "module"`), pero solo para poder cargar `sponsorblock.js` con `import './sponsorblock.js'`; después lo usa por `globalThis.YTSkip`.
- Las pruebas, que son módulos ES, importan cada archivo por su efecto y leen `globalThis.YTSkip`.

El script de contenido corre en el mundo aislado de Chrome: comparte el documento con YouTube, pero no sus variables. `globalThis.YTSkip` no es visible para la página.

## 3. Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `extension/manifest.json` | Manifiesto V3 |
| `extension/icons/` | Íconos de 16, 32, 48 y 128 px |
| `extension/popup/popup.html`, `popup.css`, `popup.js` | Ventana de control |
| `extension/src/` | Los ocho archivos de la tabla anterior |
| `tests/estado.test.js`, `permisos.test.js`, `anuncios.test.js`, `patrocinios.test.js`, `sponsorblock.test.js` | Pruebas sin navegador |
| `tests/navegador/navegador.js` | Abre un Chromium aislado con la extensión cargada |
| `tests/navegador/youtube.js` | Sirve la imitación en `www.youtube.com` y corta toda salida a internet |
| `tests/navegador/ventana.test.js`, `anuncios.test.js`, `patrocinios.test.js`, `demoras.test.js`, `relevos.test.js` | Pruebas en un Chromium real |
| `tests/navegador/demoras.js` | Base común de las pruebas de demoras y relevos (M-02) |
| `tests/paginas/reproductor.html`, `simulador.js` | Imitación local del reproductor de YouTube |
| `package.json`, `package-lock.json` | Comandos de prueba y dependencia de desarrollo |
| `docs/documento-tecnico.md` | Este documento |
| `docs/YT-SKIP/` | Manual de uso, e instalación y actualización |
| `openspec/` | Especificación del proyecto |

Todo lo que Chrome carga está en `extension/`; nada fuera de esa carpeta forma parte de la extensión instalada.

## 4. Modelo de datos

No hay base de datos. El único dato que se guarda es el estado de la extensión, en `chrome.storage.local`:

| Clave | Tipo | Significado |
|---|---|---|
| `activa` | booleano | `true`: activa. `false`: en pausa. Sin valor: activa |

- **Sin valor guardado significa activa.** Así la primera instalación queda activa sin escribir nada. La regla es `valor !== false`: cualquier cosa distinta de `false` se lee como activa, y si el valor se borra la extensión vuelve a estar activa.
- Al guardar, el valor se convierte siempre a booleano.
- Se usa el área `local`, no `sync`: el estado no sale del navegador ni se copia a otros equipos.
- El estado se conserva al cerrar y volver a abrir el navegador.

Todo lo demás vive en la memoria de cada pestaña y se pierde al recargarla: los tramos del video, los tramos ya saltados y lo que la extensión recuerda del anuncio en curso. No se guarda historial de videos.

## 5. Interfaces

### 5.1 Módulo de estado (`extension/src/estado.js`)

Se publica en `globalThis.YTSkip.estado`:

| Función | Qué hace |
|---|---|
| `leer(almacen?)` | Devuelve una promesa con `true` (activa) o `false` (en pausa) |
| `guardar(activa, almacen?)` | Guarda el estado como booleano |
| `alCambiar(aviso, almacen?)` | Llama a `aviso(activa)` cada vez que cambia la clave `activa` del área `local`; ignora otras claves y otras áreas |

El parámetro opcional `almacen` es por defecto `chrome.storage`; las pruebas pasan un almacén falso. Los errores de `chrome.storage` no se capturan aquí: la promesa se rechaza y decide quien llama.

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

### 5.3 Selectores (`extension/src/selectores.js`)

Único archivo con datos del HTML de YouTube. Si YouTube cambia, se corrige aquí. Se publica en `globalThis.YTSkip.selectores`:

| Función | Devuelve | Dato de YouTube que usa |
|---|---|---|
| `reproductor(documento?)` | El reproductor, o `null` | Elemento con id `movie_player` |
| `video(reproductor)` | El video, o `null` | `video.html5-main-video` dentro del reproductor |
| `idVideo(ubicacion?)` | El identificador del video, o `null` fuera de la página del video | Ruta `/watch`, parámetro `v` |
| `hayAnuncio(reproductor)` | `true` si el reproductor lleva la marca de anuncio | Clase `ad-showing` |
| `anuncioInterrumpe(reproductor)` | `true` si el anuncio ocupa el lugar del video | Clases `ad-showing` y `ad-interrupting` juntas |
| `capaAnuncio(reproductor)` | `true` si el reproductor contiene la capa que YouTube pone sobre los anuncios | `.ytp-ad-player-overlay-layout` |
| `botonOmitir(reproductor)` | El primer botón de omitir que se puede usar, o `null` | `.ytp-skip-ad-button`, `.ytp-ad-skip-button-modern`, `.ytp-ad-skip-button` |

Un botón «se puede usar» si no está deshabilitado (`disabled` o `aria-disabled="true"`) y es visible según `checkVisibility` (considera `display`, `visibility` y `opacity`). El botón de YouTube existe oculto antes de poder usarse; por eso no basta con que exista. No se usa el texto del botón, así que no depende del idioma.

Qué se comprobó de estos datos el 26-dic-2026:

- **Visto en YouTube real, con un anuncio:** el reproductor, el video, las dos marcas y `.ytp-skip-ad-button`. El anuncio usa el mismo elemento `<video>` que el video elegido. La capa de anuncio está sobre el anuncio desde que lleva un instante en pantalla hasta que se va: en los 3 anuncios en que quedó registrada apareció entre 0,1 y 0,5 s después de conocerse la duración. No se vio sobre el video elegido; la muestra es chica.
- **Visto solo en el código del reproductor de YouTube, no en un anuncio:** las otras dos clases del botón, y un caso con `ad-showing` sin `ad-interrupting`.

### 5.4 Salto de anuncios (`extension/src/anuncios.js`)

`globalThis.YTSkip.crearSaltoAnuncios({ selectores?, ahora? })` devuelve:

| Función | Qué hace |
|---|---|
| `revisar(reproductor, id?)` | Mira el estado del reproductor y actúa. Se llama muchas veces; es segura de repetir |
| `terminar()` | Repone el silencio y la velocidad previos y olvida el anuncio en curso y el último adelanto |
| `enCurso()` | `true` mientras se atiende un anuncio, o mientras hay un adelanto que todavía no se sabe si fue acertado |

También publica `debeAdelantar(datos)`, la regla pura que decide si se adelanta. El detalle está en la sección 6.1.

### 5.5 Salto de patrocinios (`extension/src/patrocinios.js`)

`globalThis.YTSkip.crearSaltoPatrocinios({ consultar, avisar, ahora? })` devuelve:

| Función | Qué hace |
|---|---|
| `cambiarVideo(id, video)` | Registra qué video indica la dirección de la página |
| `contenidoNuevo(idPagina)` | Avisa que el `<video>` empezó a cargar otro contenido |
| `pedirTramos()` | Pide los tramos del video actual, una sola vez por video |
| `revisar(video, hayAnuncio)` | Salta el tramo en que esté la reproducción, si corresponde |

También publica `unirTramos(tramos, duracionVideo)`. `consultar(id)` debe devolver una promesa con la lista de tramos; `avisar()` se llama después de cada salto. El detalle está en la sección 6.2.

### 5.6 Consulta a SponsorBlock (`extension/src/sponsorblock.js`)

Publica `consultarTramos`, `leerTramos`, `prefijoHash` e `idValido`.

`consultarTramos(id, { pedir?, limite? })` devuelve siempre una lista, nunca un error:

1. Si `id` no tiene la forma de un identificador de video (11 caracteres entre letras, números, `_` y `-`), devuelve `[]` sin consultar.
2. Calcula el SHA-256 del identificador y toma los primeros 5 caracteres en hexadecimal.
3. Hace una sola solicitud:

   ```
   GET https://sponsor.ajay.app/api/skipSegments/<prefijo>?category=sponsor&actionType=skip&service=YouTube
   ```

   con `credentials: 'omit'` (sin cookies), `referrerPolicy: 'no-referrer'` y un límite de 5 segundos (`AbortSignal.timeout`).
4. Si la respuesta no es correcta (por ejemplo 404, 429 o 500), si se agota el tiempo, si se corta la conexión o si el cuerpo no es JSON, devuelve `[]`.

**404 es la respuesta normal cuando nadie ha marcado tramos**, no una falla del servicio.

`leerTramos(respuesta, id)` valida la respuesta. Como se consulta por prefijo, la respuesta trae varios videos: se queda solo con el que tiene `videoID` igual al identificador, y de sus `segments`, solo los de `category: "sponsor"` y `actionType: "skip"` con un tramo válido (inicio y fin numéricos, inicio no negativo, fin mayor que el inicio). Los tramos inválidos se descartan uno a uno, sin descartar el resto. Devuelve `[{ inicio, fin, duracion }]`, en segundos; `duracion` es el `videoDuration` del tramo, o 0 si no se conoce.

### 5.7 Service worker (`extension/src/servicio.js`)

Atiende un solo mensaje interno:

| Mensaje | Respuesta |
|---|---|
| `{ tipo: 'tramos', id }` | La lista que devuelve `consultarTramos(id)` |

Cualquier otro mensaje se ignora. El identificador completo del video viaja solo dentro de la extensión, del script de contenido al service worker; hacia SponsorBlock sale únicamente el prefijo.

### 5.8 Aviso (`extension/src/aviso.js`)

`globalThis.YTSkip.avisar(reproductor, texto)` agrega al reproductor un `<div data-yt-skip="aviso" role="status">` con el texto, centrado y a 15 % del borde superior, y lo quita a los 3 segundos. Tiene `pointer-events: none`: no recibe clics ni foco, y queda lejos de los controles. Solo hay un aviso a la vez: uno nuevo reemplaza al anterior. El texto que usa la extensión es «Patrocinio saltado».

### 5.9 Comunicación entre partes de la extensión

- **Estado:** no hay mensajes. Todas las partes leen la misma clave y se enteran de los cambios por `chrome.storage.onChanged`. Así un cambio hecho en la ventana llega a todas las pestañas abiertas sin recargarlas.
- **Tramos:** el script de contenido pide los tramos al service worker con `chrome.runtime.sendMessage` (5.7).

### 5.10 Manifiesto (`extension/manifest.json`)

| Campo | Valor |
|---|---|
| `manifest_version` | `3` |
| `name` / `version` | `YT-SKIP` / `0.1.1` |
| `minimum_chrome_version` | `120` |
| `permissions` | `["storage"]` |
| `host_permissions` | `https://www.youtube.com/*` y `https://sponsor.ajay.app/*` |
| `background` | `src/servicio.js`, de tipo módulo |
| `content_scripts` | Los seis archivos de la sección 2, solo en `https://www.youtube.com/*`, con `run_at: document_idle` |
| `action.default_popup` | `popup/popup.html` |

No declara `web_accessible_resources`, `externally_connectable`, `content_security_policy` ni permisos opcionales.

`tests/permisos.test.js` protege estas reglas. Falla si aparece otro permiso u otro sitio; si un script de contenido coincide con algo que no sea `https://www.youtube.com/*`; si hay código remoto (`eval`, `new Function`, `importScripts`, `import()` o recursos cargados por dirección externa); si el código nombra una dirección que no sea de `https://sponsor.ajay.app`; si usa otra vía de red (`XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`); si falta un archivo nombrado en el manifiesto; o si el service worker importa algo de fuera de la extensión.

## 6. Flujos principales

### 6.0 Cuándo se revisa la página (`contenido.js`)

`revisar()` es la única entrada. Se dispara por:

- Un `MutationObserver` sobre el atributo `class` del reproductor, que es donde YouTube pone las marcas de anuncio.
- Los eventos `timeupdate`, `durationchange`, `ratechange` y `playing` del video. Se capturan en el documento, así siguen sirviendo aunque YouTube reemplace el elemento `<video>` y con la pestaña en segundo plano.
- El evento `yt-navigate-finish`, con el que YouTube avisa que cambió de página sin recargar.
- Un temporizador propio: cada 500 ms con el video normal y cada 50 ms mientras `anuncios.enCurso()` es verdadero. Eso incluye el rato posterior a un adelanto, aunque la marca ya se haya ido (6.1).

En cada revisión, con la extensión activa: busca el reproductor (y mueve el observador si cambió), llama a `anuncios.revisar`, a `patrocinios.pedirTramos` y a `patrocinios.revisar`.

Además:

- El evento `loadstart` del video indica que empezó a cargar otro contenido (`patrocinios.contenidoNuevo`).
- En `pagehide` se llama a `anuncios.terminar`, para que al salir en mitad de un anuncio YouTube no recuerde el silencio puesto por la extensión.
- Las revisiones van dentro de `sinFallar`, que captura cualquier error: un fallo de la extensión no llega a la página, y se reintenta en la revisión siguiente.

### 6.1 Salto de anuncios

Solo se interviene con **las dos marcas juntas** (`ad-showing` y `ad-interrupting`). YouTube usa `ad-showing` sola en otros casos, con el video elegido en curso.

```mermaid
flowchart TD
    R["revisar()"] --> U["Si hay un adelanto pendiente:<br>¿era el video elegido? Devolverlo"]
    U --> M{"¿Las dos marcas<br>de anuncio?"}
    M -- no --> T["Si había anuncio: reponer silencio y velocidad.<br>Sin ninguna marca: anotar duración y<br>velocidad del video elegido"]
    M -- sí --> I["Primera vez: recordar silencio,<br>velocidad y duración del video elegido"]
    I --> S["Silenciar"]
    S --> B{"¿Botón de omitir<br>utilizable y no pulsado?"}
    B -- sí --> CL["Pulsarlo una vez"]
    B -- no --> D
    CL --> D{"¿Se cumplen las cinco<br>condiciones para adelantar?"}
    D -- sí --> F["Recordar dónde estaba y<br>llevar la posición al final"]
    D -- no --> E["Esperar la próxima revisión"]
```

**Mientras no hay anuncio**, la extensión no toca nada: solo anota la duración y la velocidad del video elegido, para reconocerlo después.

**Al empezar el anuncio** recuerda el silencio y la velocidad que había, y silencia. No cambia el nivel de volumen ni la velocidad: usa solo la propiedad `muted`.

**El botón de omitir** se pulsa en cuanto se puede usar, una sola vez por botón.

**Se adelanta** (posición = duración) solo si se cumplen las cinco condiciones de `debeAdelantar`:

| Condición | Constante | Para qué |
|---|---|---|
| La duración es conocida (finita y mayor que 0) | — | Sin duración no hay dónde ir. El anuncio queda en silencio hasta que se conozca |
| La duración difiere en 1 s o más de la del video elegido | `mismaDuracion` | Si es la misma, lo que se ve es todavía el video elegido con la marca puesta |
| La duración lleva sin cambiar 400 ms si hay una señal de anuncio, o 2000 ms si no la hay | `DURACION_ESTABLE`, `DURACION_SIN_SENAL` | La marca y el contenido del `<video>` no cambian en el mismo instante. Sin señal puede ser el video elegido con la marca todavía puesta (M-03, más abajo) |
| Pasaron 300 ms desde que se pulsó «Omitir» | `ESPERA_PULSACION` | Darle tiempo a la pulsación. Si YouTube la ignora, se adelanta igual |
| La posición está a más de 0,1 s del final | `MARGEN_FINAL` | No repetir el salto |

**Varios anuncios seguidos:** cuando la duración cambia, se toma como un anuncio nuevo; la espera de la tercera condición empieza otra vez y el botón se puede volver a pulsar.

**Al terminar** (se quita alguna de las dos marcas) se reponen el silencio y la velocidad recordados, aunque la persona los haya cambiado durante el anuncio. Si YouTube reemplazó el elemento `<video>` al terminar, se reponen también en el nuevo, porque hereda el silencio puesto por la extensión.

**Qué velocidad se repone.** El reproductor vuelve a velocidad 1 justo antes del anuncio, y eso no lo eligió la persona. Por eso, si la velocidad pasó a 1 hace menos de 100 ms (`VELOCIDAD_ESTABLE`), se repone la anterior. Si no se sabe cuál era, no se toca.

#### Protección del video elegido (M-01)

El riesgo más grave es adelantar hasta el final el video que la persona eligió. Puede pasar porque el anuncio y el video usan el mismo elemento `<video>`, y la marca de anuncio no se quita en el mismo instante en que cambia el contenido. Hay tres defensas que evitan el adelanto (la tercera es M-03, más abajo) y un respaldo que lo deshace (M-02):

1. **Por duración.** Lo que la extensión vio sin ninguna marca durante 500 ms (`CONFIRMAR_ELEGIDO`) queda confirmado como video elegido. Nada que dure lo mismo se adelanta.
2. **Por espera.** Lo que aparece con la marca puesta debe mantener su duración 400 ms antes de adelantarse (2000 ms desde M-03, si no hay señal de anuncio). Cubre el caso en que el video elegido todavía no se había visto, como en un anuncio previo: si la marca se quita antes de esos 400 ms, no pasa nada.

Además, la extensión reconoce un caso en que el anuncio carga **antes** que su marca: si aparece un contenido nuevo, aún no confirmado, en la misma página del video que ya se estaba viendo, es el anuncio de un corte intermedio (`llegoElAnuncio`), y se compara contra la duración del video anterior, no contra la suya.

#### Adelantar solo con una señal de anuncio (M-03)

Las dos defensas anteriores cubren una marca que sigue puesta hasta unos 300 ms sobre el video elegido. Con más demora, el video elegido cumplía las cinco condiciones y se adelantaba. M-02 lo devolvía, pero en YouTube real eso no alcanzó: el video tardaba más de 1 s en volver, o YouTube pasaba antes a otro video (sección 11). Por eso M-03 cambia el orden: **sin una señal de que lo que se ve es un anuncio, no se adelanta de inmediato.**

**Qué cuenta como señal** (`haySenal`):

| Señal | Detalle |
|---|---|
| La capa de anuncio apareció sobre ese contenido | El contenido se vio primero sin la capa, y después con ella |
| La capa está a la vista y no viene del contenido anterior | Incluye el primer contenido que ve la extensión: al abrir la página, el anuncio y su capa suelen estar antes que ella |
| El video elegido de esa página ya se conocía | Su duración se vio sin marca y la dirección de la página sigue indicando ese video. Entonces lo que dura distinto es un anuncio |

Una capa que ya estaba a la vista sobre el contenido anterior no cuenta: puede ser la del anuncio que se acaba de ir (`mirarCapa`).

**Qué pasa en cada caso:**

| | Con señal | Sin señal |
|---|---|---|
| Silencio y pulsación de «Omitir» | De inmediato | De inmediato |
| Adelanto | Cuando la duración lleva 400 ms sin cambiar | Solo cuando la duración lleva 2000 ms sin cambiar con la marca puesta |
| Plazo que exige el criterio | 1 s desde que se conoce la duración | 2,5 s |

Los 2000 ms salen de la demora que se quiere cubrir: la marca puede seguir hasta 1500 ms sobre el video elegido. Si se va antes, la espera no se cumple y **el video elegido no se mueve**. Si la marca dura más y no hay ninguna señal, se toma por un anuncio y se adelanta; si resulta ser el video elegido, lo devuelve M-02.

El costo: un anuncio verdadero que no da ninguna señal queda en silencio unos 2 s antes de cortarse, en vez de menos de 1 s. La especificación cedió ese plazo, de 1 a 2,5 s, solo para esos anuncios. Antes de aceptarlo se midió cuántos anuncios reales muestran su capa: 41 de 44, y los otros 3 se cortaron antes de que alcanzara a salir (sección 11).

Con dos anuncios seguidos, si la capa del primero queda puesta sobre el segundo, este no tiene señal propia y tarda unos 2 s (QA midió 2,1 s en local).

#### Devolver el video elegido (M-02), como respaldo

Desde M-03 esta parte es un respaldo: actúa solo si el video elegido se adelantó igual, por ejemplo porque la marca siguió puesta más de lo previsto. **Deshace el adelanto si resulta que era el video elegido.**

La idea: un anuncio que llega a su final deja su lugar a otro contenido (en lo observado en YouTube real, entre 0,5 y 1 s después). Si lo adelantado sigue ahí, en su final, y nada indica que era un anuncio, era el video elegido.

**Al adelantar** se recuerda el elemento `<video>`, su fuente (`currentSrc`), su duración, la posición que tenía y si estaba en pausa.

**En cada revisión**, antes de cualquier otra cosa (`deshacerSiEraElElegido`):

1. Si el `<video>` ya muestra otro contenido (cambió el elemento, la fuente o la duración), el adelanto se olvida: era un anuncio y ya se fue.
2. Si no, se devuelve a la posición recordada cuando se cumplen las dos esperas: lleva 500 ms en su final (`ESPERA_EN_FINAL`) y pasaron 750 ms desde el adelanto (`ESPERA_RELEVO`). La primera existe porque en un equipo exigido el adelanto mismo demora: con señal de anuncio, el tiempo en el final se cuenta desde que el salto termina (`seeking` en falso). Pero en YouTube real, al llevar el video elegido a su final, el salto puede no terminar nunca. Por eso, si el adelanto se hizo sin señal, no se espera a que termine; y con señal se espera como máximo 2,5 s (`RESPALDO`) (`llego`). Si el video no estaba en pausa y el navegador lo pausó al llegar al final, se reanuda.
3. Si la persona movió la posición durante la espera, el video ya no está en su final y no se devuelve: se respeta lo que hizo.

**No se devuelve mientras algo indique que es un anuncio:**

| Situación | Señal de que es un anuncio |
|---|---|
| Con la marca puesta | La capa de anuncio está a la vista, o ya se devolvió una vez y se volvió a adelantar |
| Sin la marca | La capa de anuncio apareció sobre ese contenido; o el video elegido de esa página ya se conocía antes del anuncio, y la marca se fue hace menos de 2,5 s (`RESPALDO`) |

- **Sin la marca, la capa solo cuenta si apareció sobre ese contenido.** Una capa que ya estaba cuando el contenido llegó puede ser la del anuncio anterior y no asegura nada (`mirarCapa`). Con la marca puesta basta con que la capa esté a la vista.
- **«Ya se conocía el video elegido»** significa que su duración se había visto sin marca y que la dirección de la página sigue indicando ese video. Entonces lo que dura distinto es un anuncio. El plazo de 2,5 s es un respaldo: si el contenido cambió antes que la dirección, ese dato es falso, y pasado el plazo el video se devuelve igual.

**Si lo devuelto era un anuncio lento:**

- Con la marca todavía puesta 1250 ms después de devolverlo (`REINTENTO`), se adelanta otra vez, y con la marca puesta ya no se vuelve a devolver.
- Si la marca se va y las señales dicen que era un anuncio, vuelve a su final, para que no se oiga.

**Qué midió QA.** En local, con la marca puesta entre 450 y 1500 ms, el video elegido no se movió en ninguna prueba. Con una marca de 2,5 y 3,5 s y un salto que no termina nunca, volvió en 0,81 s como máximo. En YouTube real, ver sección 11.

**Cómo se cuentan los plazos.** Sin contar las pausas de la propia página: YouTube se detiene a ratos, y en esos lapsos no corre ningún código, tampoco el de la extensión. QA midió pausas de 0,9 a 1,6 s. Por eso un anuncio cortado en 0,77 s de tiempo útil puede verse cortado a los 2 s.

Límites de esta protección: ver sección 11.

### 6.2 Salto de patrocinios

**Saber qué video se ve.** Al pasar de un video a otro sin recargar, la dirección de la página cambia antes que el contenido del `<video>` (unos 300 ms en lo observado). `cambiarVideo` crea el registro del video nuevo y anota que el elemento `<video>` todavía muestra el anterior; hasta que llegue el `loadstart` del contenido nuevo no se salta nada. Así no se aplican los tramos de un video sobre otro.

**Pedir los tramos.** Una vez por video, con la extensión activa. La respuesta se guarda en el registro del video que la pidió: si llega cuando la persona ya abrió otro, se queda en un registro descartado y no se aplica.

**Saltar.** En cada revisión, `patrocinios.revisar` no hace nada si:

- hay un anuncio (basta la marca `ad-showing`): se trata como anuncio y no como patrocinio;
- la duración del video lleva menos de 200 ms sin cambiar (`VIDEO_ESTABLE`), o no es finita, como en una transmisión en vivo;
- el video está en pausa o cambiando de posición;
- no hay tramos, o la posición cae en un tramo ya saltado.

Si no, toma los tramos, descarta los que traen una duración mayor que 0 que difiere en más de 2 segundos de la del video (`MARGEN_DURACION`: el tramo se marcó sobre otra versión del video), une los que se superponen o se tocan, y busca el que contiene la posición actual. Si lo hay: lo anota como saltado, lleva la posición a su final (o al final del video, si el tramo termina después) y muestra el aviso.

**Una sola vez.** Los tramos saltados se recuerdan mientras dure la reproducción: si la persona retrocede a uno, se reproduce completo. La memoria se conserva al repetir el mismo video y al pausar y reactivar la extensión; se pierde al cambiar de video o recargar.

**Fuera de la página del video** (por ejemplo, el reproductor en miniatura) no se sabe qué video es el nuevo: se descarta el registro y no se salta.

### 6.3 Activar y pausar

Un solo control gobierna anuncios y patrocinios.

- **Al pausar:** se desconecta el observador y se llama a `anuncios.terminar`, que repone silencio y velocidad si había un anuncio en curso y descarta el último adelanto sin devolverlo. Por eso, si la persona pausa la extensión justo en la espera que sigue a un adelanto equivocado (menos de 1 s), el video queda en su final; QA lo anotó como observación, y ya ocurría antes de M-02. Desde M-03 es más difícil que ocurra, porque el video elegido rara vez llega a adelantarse. Desde ahí la extensión no pulsa, no silencia, no adelanta, no consulta SponsorBlock y no salta tramos. Lo único que sigue haciendo es registrar qué video indica la página, para no confundirse al reactivar.
- **Al reactivar:** se revisa de inmediato, sin recargar. Si hay un anuncio en curso, se salta. Si hay un video abierto cuyos tramos no se pidieron, se piden.
- **Al cargar la página:** se lee el estado guardado. Si antes llega un cambio por `onChanged`, vale ese.

## 7. Integraciones y dependencias externas

- **YouTube (`www.youtube.com`)**: sin API; se observa el HTML del reproductor, que cambia sin aviso. Todos los datos de ese HTML están en `selectores.js` (5.3).
- **API de SponsorBlock (`https://sponsor.ajay.app`)**: servicio de terceros y única conexión externa de la extensión. Documentación oficial: <https://wiki.sponsor.ajay.app/w/API_Docs>. La consulta se describe en 5.6. El servicio ve la dirección IP de quien consulta y las cabeceras que pone el navegador; no recibe el identificador del video, cookies, `Referer` ni dato alguno de la cuenta. Como la consulta sale del service worker, tampoco lleva el origen de la página de YouTube.

**Licencia de los datos de SponsorBlock** (comprobada el 26-dic-2026 en su fuente oficial): la API y la base de datos se rigen por CC BY-NC-SA 4.0, salvo permiso explícito de su autor. **No permite uso comercial.** Fuente: <https://github.com/ajayyy/SponsorBlock/wiki/Database-and-API-License>, enlazada desde la documentación de la API. La plantilla de reconocimiento que publica el autor está en <https://gist.github.com/ajayyy/4b27dfc66e33941a45aeaadccb51de71>; el README la sigue. Esas páginas no indican un límite de consultas para la lectura de tramos.

La extensión no tiene dependencias. La única dependencia de desarrollo es `playwright-core`, que las pruebas de navegador usan para abrir Chromium con la extensión cargada.

## 8. Configuración

Sin servidores. La única configuración de la extensión es el estado activo o en pausa (sección 4). Los tiempos y márgenes son constantes al inicio de cada archivo:

| Constante | Valor | Archivo |
|---|---|---|
| `REVISION_NORMAL` / `REVISION_ANUNCIO` | 500 ms / 50 ms | `contenido.js` |
| `ESPERA_PULSACION` | 300 ms | `anuncios.js` |
| `DURACION_ESTABLE` | 400 ms | `anuncios.js` |
| `DURACION_SIN_SENAL` | 2000 ms | `anuncios.js` |
| `CONFIRMAR_ELEGIDO` | 500 ms | `anuncios.js` |
| `VELOCIDAD_ESTABLE` | 100 ms | `anuncios.js` |
| `MARGEN_FINAL` | 0,1 s | `anuncios.js` |
| `ESPERA_RELEVO` | 750 ms | `anuncios.js` |
| `ESPERA_EN_FINAL` | 500 ms | `anuncios.js` |
| `RESPALDO` | 2500 ms | `anuncios.js` |
| `REINTENTO` | 1250 ms | `anuncios.js` |
| `MARGEN_DURACION` | 2 s | `patrocinios.js` |
| `VIDEO_ESTABLE` | 200 ms | `patrocinios.js` |
| `LARGO_PREFIJO` | 5 | `sponsorblock.js` |
| `LIMITE_MS` | 5000 ms | `sponsorblock.js` |
| `DURACION_MS` (aviso) | 3000 ms | `aviso.js` |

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
| `npm test` | Pruebas sin navegador: `tests/*.test.js`. 84 pruebas |
| `npm run test:navegador` | Pruebas en un Chromium real: `tests/navegador/*.test.js`. 84 pruebas, según `dev` y QA |
| `npx playwright-core install chromium` | Descarga Chromium, si las pruebas de navegador avisan que no hay ninguno |

**Pruebas sin navegador.** Ejercitan la lógica con un video, un reloj y un almacén falsos: estado, permisos del manifiesto, reglas de anuncios, reglas de patrocinios y lectura de respuestas de SponsorBlock.

**Pruebas de navegador.** Crean un perfil temporal, cargan `extension/` en un Chromium aislado y borran el perfil al terminar. Buscan el Chromium de Playwright o cualquier otra versión que Playwright ya tenga instalada.

- `tests/navegador/youtube.js` intercepta toda la red del navegador. Las direcciones de `https://www.youtube.com` se responden con la imitación local (`tests/paginas/`), de modo que el script de contenido se inyecta sin ampliar el manifiesto. Todo lo demás se corta y se anota, salvo `https://sponsor.ajay.app`, que cada prueba responde con datos simulados. **Las pruebas no salen a internet.**
- `tests/paginas/simulador.js` imita los estados del reproductor que se observaron en YouTube real: un solo `<video>` para anuncio y video elegido, las dos clases mientras hay anuncio, el botón que existe oculto antes de poder usarse, la duración desconocida entre un anuncio y otro, la capa de anuncio (a los 150 ms si la prueba no dice otra cosa, o sin capa), un video que carga por partes y cuyo salto al final no termina nunca, y la tarjeta final del anunciante. El medio es un audio en silencio generado en el momento; no se usa material ajeno.
- La ventana de control se prueba abierta como página (`chrome-extension://<id>/popup/popup.html`).
- Las pruebas de M-02 están en `demoras.test.js` y `relevos.test.js`, sobre la base común `demoras.js`; cada caso corre en su propia pestaña, de a cuatro. Se separaron de `anuncios.test.js` porque juntas llegaban al tope de 120 s por archivo.
- Las pruebas de M-03 están en `senal.test.js`, sobre la misma base: 17 casos. Con el código anterior a M-03 fallan 14 de ellos, según `dev`.
- En M-03 cambiaron pruebas que ya existían, con autorización y revisadas por QA línea por línea. Las que exigían «el video elegido salta y vuelve en 1 s» ahora exigen «no se mueve», que es más estricto, y se sumaron versiones con una marca de más de 2 s que conservan la comprobación de la devolución. Los casos sin capa lo dicen explícitamente, porque la imitación ahora la muestra si no se indica otra cosa. No se borró ninguna.
- Con el equipo muy exigido, algunos anuncios pasan de 1 s. QA lo midió igual con el código anterior a M-02: es la carga, no el cambio.

Hay dos pruebas intermitentes conocidas. Ninguna se modificó; si reaparecen, hay que guardar la salida completa.

- «salta el tramo, avisa y al retroceder se ve completo» (`tests/navegador/patrocinios.test.js`) falló 2 veces en 12 corridas, las dos con otras pruebas corriendo a la vez, y ninguna en 4 corridas sin nada en paralelo. La causa no se conoce.
- «anuncio que no deja su lugar enseguida» con `permanece: 600` y sin capa (`tests/navegador/relevos.test.js`) falla a veces al correr la suite completa: su tope es 1600 ms y tardó entre 1,7 y 2,7 s. Con el código anterior a M-03, QA la vio fallar en 2 de 4 corridas completas, con el procesador al 100 % y otra sesión probando a la vez, y `dev` en 2 de 5; con M-03, `dev` la vio fallar en 7 de 13. Después QA la corrió a solas 10 veces con cada versión, con el procesador sobre el 80 %, y no falló; tampoco en sus 4 corridas de la suite completa con M-03. Causa probable: la carga del equipo. No se descarta que M-03 la haga más frecuente con carga.

### 9.2 Cargar y actualizar en Chrome

Como extensión sin empaquetar, desde la carpeta `extension/`. No hay servidores: el paso a producción se reduce a instalar y actualizar la extensión. Los pasos están en `docs/YT-SKIP/paso-a-produccion.md`.

Dos cosas que conviene saber al desarrollar:

- Chrome no inyecta la extensión en páginas ya cargadas: después de instalarla o recargarla hay que recargar las pestañas de YouTube abiertas.
- Tras recargar la extensión, en las pestañas no recargadas sigue corriendo la versión anterior, desconectada: no responde al control de activar o pausar. Esto sale del funcionamiento de Chrome; no se probó.

## 10. Decisiones de diseño

| Decisión | Por qué | Alternativa descartada |
|---|---|---|
| Script de contenido aislado en `www.youtube.com` | Mantener el código pequeño y sin acceso a las variables de la página | — |
| Dos vías para el anuncio: pulsar «Omitir» y, si sigue, silenciar y mover la posición al final | YouTube puede ignorar pulsaciones hechas por código; la segunda vía es obligatoria | Solo pulsar |
| Intervenir solo con las dos marcas (`ad-showing` y `ad-interrupting`) | YouTube usa la primera sola en otros casos, con el video elegido en curso | Intervenir con `ad-showing` sola |
| Observador de cambios más revisión periódica solo durante el anuncio | No perder estados ni gastar recursos con el video normal | Revisar siempre a intervalos cortos |
| Revisión cada 50 ms durante el anuncio | Cumplir el máximo de 1 s aun con la espera de 400 ms | 100 ms, la primera versión |
| Todos los selectores en un solo archivo | Cuando YouTube cambie su HTML hay un solo archivo por corregir | — |
| Reconocer el botón por su clase y por si se puede usar, no por su texto | No depender del idioma; el botón existe oculto antes de poder usarse | Buscar el texto «Omitir» |
| Silenciar con `muted`, sin tocar el volumen | La especificación prohíbe modificar el nivel de volumen | Bajar el volumen a 0 |
| No cambiar la velocidad durante el anuncio; solo reponerla | Adelantar con la posición basta | Acelerar el anuncio |
| Una sola espera de 400 ms antes de adelantar | Protege el video elegido cuando la marca sigue puesta hasta 300 ms. Se sugirió unos 500 ms; se eligieron 400 para dejar margen dentro del máximo de 1 s, porque el peor salto medido era de 733 ms | Una espera más corta, de 200 ms, para lo primero que reemplaza a un video ya conocido: suponía que eso siempre es un anuncio, y QA mostró que puede ser el video elegido |
| Si el video elegido se adelantó por error, devolverlo a donde estaba | Con la marca puesta más de unos 300 ms no hay señal que lo distinga siempre de un anuncio; en cambio, después del adelanto sí: un anuncio deja su lugar y el video elegido se queda | Reconocer el video elegido por la duración que trae la página: era correcta en una carga completa, pero no se sabe si se actualiza al navegar sin recargar |
| Adelantar de inmediato solo con una señal de anuncio; sin señal, esperar 2 s (M-03) | En YouTube real, devolver el video no alcanzó: el salto a su final puede no terminar nunca, el video volvía tarde o YouTube pasaba a otro. Es mejor no moverlo. La capa llega a tiempo en casi todos los anuncios reales medidos (41 de 44) | Quitar solo la condición de que el salto termine: en la prueba de QA el video volvió siempre, pero 6 de 10 veces tardó más de 1 s |
| Aceptar hasta 2,5 s para un anuncio sin señal | Un anuncio en silencio un segundo y medio más es un error menor; adelantar el video elegido es el peor posible. Es el único plazo de la especificación que se cedió | Mantener 1 s para todos los anuncios |
| Contar el reintento desde la devolución, no desde el adelanto | La devolución ya no ocurre a un tiempo fijo del adelanto | — |
| No buscar otra salida para la tarjeta final del anunciante | YouTube no reacciona a la pulsación hecha por código, y en la tarjeta no hay nada que adelantar. Otra vía pediría permisos nuevos | Pedir más permisos para simular un clic de la persona |
| Con la capa de anuncio a la vista, no devolver | La capa es la única señal vista solo sobre anuncios; evita que un anuncio ya saltado vuelva a oírse | Devolver siempre que la marca se vaya sin cambio de contenido: QA mostró que el anuncio volvía a empezar, con sonido |
| No adelantar nunca algo que dure lo mismo que el video elegido | Es la señal más segura de que todavía se ve ese video | — |
| Ante la duda, no adelantar; y si la duda aparece después, devolver | Dejar correr un anuncio en silencio, o que se oiga un instante, es un error menor; saltarse el video elegido es el peor posible | — |
| SponsorBlock para los patrocinios, por prefijo de 5 caracteres y solo categoría `sponsor` y acción `skip` | No enviar el identificador exacto del video; alcance acotado a patrocinios | Enviar el identificador completo |
| Consultar SponsorBlock desde un service worker | Desde la página, cada video sin tramos deja un error 404 en su consola y la consulta lleva el origen de la página. No pide permisos nuevos | Consultar desde el script de contenido, que era el plan inicial: funciona, pero con esos dos inconvenientes |
| Recordar los tramos saltados por video, en memoria | Respetar a la persona que retrocede para ver el patrocinio | — |
| Un solo control para anuncios y patrocinios | Simplicidad | — |
| Lógica separada del documento | Probarla con `node --test`, sin navegador | — |
| Scripts clásicos que publican en `globalThis.YTSkip`, en vez de módulos ES | Los scripts de contenido no pueden ser módulos ES; un mismo archivo sirve en todos los contextos y en las pruebas | — |
| Estado en `chrome.storage.local` y aviso por su evento de cambios | Que pausar y reactivar tengan efecto en las pestañas abiertas sin recargar | — |
| Sin valor guardado significa activa | La primera instalación queda activa sin escribir nada, y un valor borrado no deja la extensión apagada | — |
| La ventana muestra el cambio antes de guardarlo y, si guardar falla, vuelve al estado real | Respuesta inmediata sin mostrar un estado falso | — |
| No bloquear solicitudes de red ni eludir la detección de bloqueadores | Fuera de los objetivos del proyecto | — |

## 11. Límites conocidos y lo que falta comprobar

### Límites aceptados

- **Anuncio previo que carga antes que su marca.** En un video recién abierto, si el contenido del anuncio aparece antes que la marca de anuncio, no se distingue del video elegido: queda en silencio y se pulsa «Omitir» si aparece, pero no se adelanta. En un corte intermedio sí se adelanta. Es deliberado: proteger el video elegido pesa más.
- **Anuncio sin señal.** Un anuncio que no muestra su capa, en una página cuyo video elegido aún no se conoce, queda en silencio de inmediato pero no se adelanta hasta unos 2 s después (2,5 s como máximo). En local QA midió de 2,0 a 2,1 s. En YouTube real no apareció ninguno con seguridad, así que ese plazo solo está probado en local.
- **Marca de anuncio que tarda en quitarse.** Con la marca puesta hasta 1500 ms, el video elegido no se mueve. Con más demora puede adelantarse a su final, y vuelve a donde estaba en menos de 1 segundo: se ve como un salto breve al final y de vuelta. Quedan tres casos aceptados en que eso no se cumple, medidos por QA en la imitación. **Ninguno se ha visto en YouTube real (ver «Comprobado en YouTube real»); si alguno aparece ahí, deja de ser aceptable y hay que corregirlo.**

  | Caso | Qué pasa | Qué midió QA |
  |---|---|---|
  | (a) Anuncio previo sin capa, con el video elegido aún desconocido, que sigue cargado más de unos 450 ms después de irse la marca | No se distingue del video elegido: vuelve a correr, con sonido, hasta que carga el video | Con 300 ms, nada. Con 800 ms suena unos 320 ms; con 1700 ms, unos 1200 ms. Después el video elegido queda bien |
  | (b) El contenido cambia antes que la dirección de la página | El dato «ya se conocía el video elegido» es falso y cuenta como señal: el video elegido se adelanta, y se devuelve por el respaldo de 2,5 s, no en 1 s | Vuelve entre 0,8 y 3,1 s |
  | (c) La capa de anuncio aparece sobre el video elegido | Se trata como anuncio. **Es el único caso que no se recupera solo** | El video queda en su final y no vuelve en 8 de 9 combinaciones. Si la capa ya estaba puesta de antes, con la versión 0.1.1 el video no se mueve (probado con marca de 700 y 1500 ms) |

  Si (c) aparece en YouTube real, la corrección prevista es aplicarle a la capa el mismo respaldo de 2,5 s de (b).
- **Pausar justo después de un adelanto equivocado.** Si la persona pausa la extensión en esa espera de menos de 1 segundo, el video queda en su final (6.3). Desde M-03 es más difícil que ocurra.
- **Anuncio que carga mucho antes que su marca.** Si el anuncio carga más de unos 500 ms antes de que aparezca su marca, queda en silencio pero no se adelanta. QA lo midió con 509 ms, igual en la versión anterior; el criterio exige hasta 400 ms.
- **Plazos y pausas de la página.** Los plazos se cuentan sin las pausas de la propia página de YouTube (6.1). Con ellas, un anuncio puede tardar unos 2 s en cortarse.
- **Anuncio casi tan largo como el video.** Un anuncio cuya duración difiere en menos de 1 segundo de la del video queda en silencio y no se adelanta.
- **Avance automático al video siguiente.** El salto de patrocinios supone que la dirección de la página cambia antes que el contenido. Se comprobó al hacer clic en otro video, no cuando YouTube avanza solo; si ahí el orden fuera el inverso, los patrocinios de ese video no se saltarían.
- **YouTube cambia su HTML.** La extensión deja de saltar anuncios, sin romper la página, hasta que se corrija `selectores.js`.
- **Tarjeta final del anunciante.** Al cortar un anuncio antes de tiempo, YouTube suele mostrar una tarjeta del anunciante de 7 s, con un botón «Saltar»; con dos anuncios son dos tarjetas, 14 s. La extensión pulsa ese botón, una vez y de inmediato, pero YouTube no reacciona a la pulsación hecha por código; un clic de la persona la cierra al instante. Además, el video puede tardar unos segundos en cargar después del último anuncio. Se acepta: no hay nada que adelantar en la tarjeta, y otra salida pediría permisos nuevos. Igual se gana tiempo: QA midió en un Chrome normal entre 10 y 17 s de espera total en cortes con 30 a 75 s de anuncios, y con un anuncio corto se gana poco (12 s en vez de 16 en un caso). Sin la extensión no vio ninguna de las dos esperas.
- **Avisos de YouTube contra bloqueadores.** Pueden aparecer, y usar la extensión puede ir contra las condiciones de uso de YouTube. Riesgo aceptado por ser de uso personal; no se eluden.
- **Datos de la comunidad.** Los tramos de SponsorBlock pueden faltar o tener errores. Ante la duda, no se salta.

### Comprobado en YouTube real

Cada punto dice con qué versión y dónde se vio. La versión 0.1.0 es la anterior a M-03.

**Con la versión 0.1.1, en un Chromium aislado y sin cuenta (QA):**

- **Anuncios previos verdaderos:** 14 anuncios en 6 videos, los 14 cortados. Tardaron de 0,39 a 0,77 s sin contar las pausas de la página, y hasta 2,07 s contándolas; el plazo es 1 s. Después del corte, en los 6 videos el video siguió y con sonido. Los anuncios no aparecen a pedido: fueron 156 cargas de 126 videos, y 148 no trajeron ninguno.
- **Marca de anuncio demorada sobre el video elegido.** La marca fue simulada: QA puso las dos clases de anuncio sobre el video elegido al cargar, porque en los anuncios reales que vio la marca siempre se fue a tiempo.

  | Versión y duración de la marca | Casos | Se adelantó | Pasó a otro video |
  |---|---|---|---|
  | 0.1.1, hasta 1500 ms | 16 válidos, en 5 videos | 0 | 0 |
  | 0.1.1, más de 1500 ms | 9 | 2; volvieron en 746 y 786 ms | 0 |
  | 0.1.0, hasta 1500 ms | 8 válidos, en 5 videos | 5; los que volvieron tardaron de 1,5 a 6,1 s | 1 |

  Un caso es válido si no hubo anuncio real, la extensión alcanzó a silenciar y la marca duró al menos 450 ms descontando las pausas de la página. Contando todos los casos de 0.1.1 con marca de hasta 1500 ms, son 27 y ninguno se movió.
- **Causa probable de la falla de la devolución en 0.1.0** (vista con esa versión): al llevar el video elegido a su final, YouTube no entrega esos datos y `seeking` queda en verdadero; el evento `seeked` no llegó en ninguno de 29 casos. La devolución esperaba a que el salto terminara.
- **La capa como señal.** QA la registró en 13 de sus 14 anuncios; en el otro, el corte llegó antes de 2 s, así que lo probable es que la extensión la viera y el registro no. No se vio sobre el video elegido en 156 cargas.
- **Medición previa de la capa, anterior a M-03:** 41 de 44 anuncios reales mostraron su capa; los otros 3 se cortaron antes de que saliera. De esos 44, 14 los registró `dev` sin la extensión y 30 salen de registros anteriores de QA, que recalculó el total. Alcance: son anuncios de solo 5 videos.

**Con la versión 0.1.0, en un Chrome normal (QA), solo observando el reproductor.** QA no pudo confirmar cuál de las dos últimas entregas con ese número de versión ejecutaba ese Chrome. M-03 no cambia el código de patrocinios ni el que repone sonido y velocidad, pero nada de esto se repitió con 0.1.1:

- **Anuncios previos:** 12 anuncios de 10 a 60 s, en 7 cargas de 6 videos, cortados en 0,4 a 2,7 s desde que se conoce su duración. 5 de 10 pasaron de 1 s; donde se midió, coincide con pausas de la página.
- **Anuncio intermedio:** un corte con 2 anuncios (15 y 54 s). El video volvió a la posición en que estaba.
- **Sonido y velocidad:** el sonido se repuso siempre, y la velocidad 1,5 se repuso tras el corte. El volumen de la persona no cambió.
- **Patrocinio real:** dos tramos saltados en un video, con el aviso «Patrocinio saltado» a la vista. Al retroceder con el teclado, el patrocinio se vio completo, sin saltos.
- **Cambio de video sin recargar:** los anuncios se siguen saltando. En unas 45 navegaciones, la dirección de la página cambió siempre antes que el contenido: el orden contrario al del límite (b).
- **Avance automático:** al terminar un video, YouTube pasó al siguiente, que partió desde el comienzo y con la velocidad elegida. No se registró si se saltaron sus patrocinios.
- **Límites (a), (b) y (c):** no se vio ninguno. La capa solo apareció sobre anuncios.
- **Tarjeta final del anunciante:** salió en 7 de 8 cortes (ver «Límites aceptados»).
- **Avisos contra bloqueadores:** no apareció ninguno.

**Otros:**

- La persona que la usa probó la versión 0.1.0 en su Chrome y funciona bien. No detalló qué casos vio: no cuenta como comprobación de ninguno de los puntos de «Sin comprobar».
- Los selectores, en un anuncio real (5.3).
- Un patrocinio real saltado por `dev` con una versión anterior, en un Chromium aislado y sin sesión: mostró el aviso 3 segundos, consultó solo el prefijo y no arrastró tramos al pasar a otro video. Ese Chromium quedó cargando después del salto; ocurre igual sin la extensión, así que no se atribuye a ella.

### Comprobado solo en local

- Todos los escenarios de la especificación (36 de 36), contra la imitación del reproductor.
- El plazo de un anuncio sin señal: silencio y «Omitir» en menos de 0,1 s, y adelanto en 2,0 a 2,1 s.
- La devolución del video elegido cuando el salto a su final no termina nunca y la marca dura 2,5 o 3,5 s: vuelve en 0,81 s como máximo.
- Con la marca demorada sobre el video elegido, sus patrocinios se saltan igual, una sola vez y con un solo aviso (18 de 18 casos).
- Los tres casos aceptados (a), (b) y (c).
- Transmisiones en vivo: QA informa que una transmisión real queda intacta y que un anuncio en vivo se salta. Su informe no precisa si ese anuncio era de YouTube, así que no se cuenta como prueba con anuncios reales.

### Sin comprobar

- **Con la versión 0.1.1:** un anuncio intermedio real, un patrocinio real, un Chrome normal (incluido el de la persona que la usa), y que se reponga una velocidad distinta de la normal. El anuncio intermedio y el patrocinio se vieron funcionar con 0.1.0. En el Chromium de pruebas no se pudo provocar un anuncio intermedio: YouTube mostró un error al avanzar a la mitad del video, también sin la extensión.
- Un anuncio real sin señal: el plazo de 2,5 s solo está probado en local.
- Una marca de anuncio que se demore sola sobre el video elegido: en YouTube real solo se probó simulándola.
- Que YouTube acepte la pulsación de «Omitir» hecha por código en un anuncio. Los anuncios se cortaron, pero no se registró por cuál de las dos vías. En la tarjeta final no la acepta.
- Un video que la persona tenía en silencio antes del anuncio, y con el volumen a la mitad.
- Los límites (a), (b) y (c) en YouTube real: no se vieron, pero la muestra no permite descartarlos.
- Que se salten los patrocinios de un video al que YouTube avanzó solo.
- El aviso en pantalla completa real: en la prueba de QA el video no entró en pantalla completa.
- El estado en pausa después de reiniciar Chrome, en un Chrome normal.
- Los pasos de instalación uno por uno y el texto exacto de los botones de Chrome: la extensión está instalada en un Chrome normal, pero no se registró cómo. Tampoco el clic en el ícono de la barra ni Chrome 120, la versión mínima del manifiesto. Las pruebas usaron el Chromium de Playwright y abrieron la ventana como página.

## 12. Historial de cambios

| Fecha | ID | Resumen |
|---|---|---|
| 2026-12-26 | YT-SKIP | Estructura inicial a partir de la especificación aprobada. Sin código todavía. |
| 2026-12-26 | YT-SKIP E-01 | Base de la extensión: manifiesto, estado guardado, ventana para activar o pausar y pruebas. Se ajustan los requisitos citados a la especificación precisada y se anota la licencia de los datos de SponsorBlock. |
| 2026-12-26 | YT-SKIP E-02, E-03, M-01 | Salto de anuncios, salto de patrocinios con SponsorBlock desde un service worker, aviso, y protección del video elegido en las transiciones de anuncios. Se describen las interfaces y los flujos reales, las constantes, las pruebas con la imitación del reproductor y los límites conocidos. |
| 2026-12-27 | YT-SKIP M-02 | El video elegido vuelve a su posición si se adelantó por error con la marca de anuncio demorada. Se agregan el selector de la capa de anuncio, cuatro constantes, las pruebas de demoras y relevos, tres casos límite aceptados y una observación de QA. Candidata `43e099e`. |
| 2026-12-27 | YT-SKIP D-01 | Cierre sobre `43e099e`, validado por QA en local y probado en uso por la persona que la usa. Se actualiza el estado, se deja de citar la ruta de la especificación y se toman los pantallazos definitivos del manual. |
| 2026-12-27 | YT-SKIP M-03 | Versión 0.1.1. Sin una señal de que es un anuncio no se adelanta de inmediato: el video elegido ya no se mueve con la marca demorada hasta 1500 ms, y un anuncio sin señal tarda hasta 2,5 s. La devolución de M-02 queda como respaldo y no depende de que el salto termine. Constante nueva `DURACION_SIN_SENAL`; `REINTENTO` pasa a 1250 ms desde la devolución. Pruebas nuevas en `senal.test.js`. Candidata `359544e`. |
| 2026-12-27 | YT-SKIP D-01 | Segunda vuelta, sobre `359544e`. Se separa lo comprobado en YouTube real por versión, con las cifras de QA; se agregan la tarjeta final del anunciante, el anuncio sin señal, la segunda prueba intermitente y cómo se cuentan los plazos. |
