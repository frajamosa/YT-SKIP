# YT-SKIP

Extensión de Chrome, de uso personal, que salta los anuncios de video de YouTube y los patrocinios grabados dentro del video.

> **Estado.** Versión 0.1.1. Todos los escenarios de la especificación se probaron en local, contra una imitación del reproductor de YouTube. En YouTube real, con esta versión y en un navegador de pruebas, se comprobó que corta los anuncios que aparecen antes del video (14 de 14) y que no mueve el video elegido cuando YouTube tarda hasta 1,5 segundos en retirar la marca de anuncio (demora simulada). La persona que la usa probó la versión anterior (0.1.0) en su Chrome y funciona bien; no se registró qué casos cubrió. Lo que falta comprobar en YouTube real está en «Límites conocidos».

## Qué hace

- Salta los anuncios de video de `www.youtube.com`: pulsa «Omitir» cuando se puede y, si el anuncio sigue, lo silencia y lo adelanta hasta su final.
- Salta los patrocinios grabados dentro del video, usando los tramos que la comunidad marca en SponsorBlock, y muestra por unos segundos el aviso «Patrocinio saltado».
- Al terminar el anuncio deja el sonido y la velocidad como estaban. No toca el nivel de volumen.
- Se activa o se pone en pausa desde su ícono en Chrome, sin recargar las pestañas abiertas. La elección se conserva al cerrar Chrome.

## Qué no hace

- No quita banners de la portada, de la búsqueda ni de la barra lateral.
- No salta autopromoción, introducciones ni otras categorías de SponsorBlock.
- No envía ni vota tramos en SponsorBlock, ni detecta patrocinios que nadie marcó.
- No funciona en YouTube Music, YouTube Kids, videos incrustados en otros sitios ni apps móviles.
- No bloquea solicitudes de red ni elude los avisos de YouTube contra bloqueadores.
- No está en Chrome Web Store.

## Instalación

Se instala en Chrome como extensión sin empaquetar. Necesitas Chrome 120 o superior.

1. Descarga este repositorio. En su página de GitHub, pulsa el botón **Code** y luego **Download ZIP**, y descomprime el archivo. Si usas Git:

   ```
   git clone https://github.com/frajamosa/YT-SKIP.git
   ```

2. Deja la carpeta en un lugar del que no la vayas a mover ni borrar: Chrome lee la extensión desde ahí cada vez que se abre.
3. En Chrome, escribe `chrome://extensions` en la barra de direcciones y pulsa Enter.
4. Enciende el interruptor del modo de desarrollador, arriba a la derecha. Aparece una fila de botones.
5. Pulsa el primer botón de esa fila, el que sirve para cargar una extensión sin empaquetar, y elige la carpeta `extension` (la que contiene `manifest.json`), no la carpeta completa del repositorio. Debe aparecer una tarjeta «YT-SKIP».
6. Si el ícono de YT-SKIP no aparece en la barra de Chrome, pulsa el ícono de extensiones (la pieza de rompecabezas) y luego el alfiler junto a YT-SKIP.
7. Recarga las pestañas de YouTube que ya tenías abiertas: Chrome no pone la extensión en páginas cargadas antes de instalarla.

![Página de extensiones con el modo de desarrollador encendido, la fila de botones y la tarjeta de YT-SKIP](docs/YT-SKIP/img/pagina-extensiones.png)

*Imagen tomada en un Chromium de pruebas (versión 159, en español). En tu Chrome el texto de los botones puede ser otro; la posición es la misma.*

Para comprobar que quedó bien, pulsa el ícono de YT-SKIP: se abre una ventana pequeña que dice «Activa».

### Actualizar

1. Trae la versión nueva a la misma carpeta: descárgala otra vez y reemplaza el contenido o, con Git, ejecuta `git pull` dentro de ella.
2. En `chrome://extensions`, pulsa la flecha circular en la tarjeta de YT-SKIP.
3. Recarga las pestañas de YouTube abiertas.

Tu elección de activa o en pausa se conserva.

### Quitar

En `chrome://extensions`, pulsa el botón de quitar en la tarjeta de YT-SKIP. Después puedes borrar la carpeta.

Más detalle, incluido cómo volver a una versión anterior: [`docs/YT-SKIP/paso-a-produccion.md`](docs/YT-SKIP/paso-a-produccion.md).

## Uso

No hay que hacer nada: con la extensión activa, los anuncios y los patrocinios se saltan solos.

Para ponerla en pausa o volver a activarla, pulsa el ícono de YT-SKIP y luego el interruptor. El cambio vale de inmediato en todas las pestañas.

Si retrocedes a un patrocinio que ya se saltó, se reproduce completo.

Manual completo: [`docs/YT-SKIP/manual-usuario.md`](docs/YT-SKIP/manual-usuario.md).

## Privacidad

- Sin telemetría y sin código remoto.
- Único permiso: almacenamiento, para recordar si la extensión está activa o en pausa. Ese dato queda en tu Chrome.
- Únicos sitios: `www.youtube.com` y la API de SponsorBlock (`sponsor.ajay.app`).
- Única conexión externa propia: la consulta de tramos a SponsorBlock, una por video. Se envían solo los primeros 5 caracteres del hash SHA-256 del identificador del video; SponsorBlock responde con los tramos de todos los videos que comparten ese inicio y la extensión elige el correcto en tu navegador. No se envían el identificador completo, cookies, la cuenta ni un identificador tuyo.
- Con la extensión en pausa no se consulta SponsorBlock.

SponsorBlock es un servicio de terceros y, como cualquier servidor, ve la dirección IP de quien lo consulta.

Una prueba automática revisa los permisos, los sitios y que el código no nombre ninguna otra dirección.

## Límites conocidos

- **YouTube cambia su página sin aviso.** Cuando eso pase, la extensión puede dejar de saltar anuncios hasta que se corrija. No debería interrumpir la página ni la reproducción.
- **Avisos contra bloqueadores.** YouTube puede mostrarlos, y usar la extensión puede ir contra sus condiciones de uso. Es un riesgo aceptado por tratarse de un uso personal; la extensión no intenta eludirlos.
- **Tarjeta del anunciante.** Después de cortar un anuncio, YouTube suele mostrar una tarjeta del anunciante de unos 7 segundos por anuncio. La extensión no puede cerrarla; se cierra sola o pulsando a mano su botón «Saltar». Igual se espera menos que viendo los anuncios completos.
- **Anuncios que tardan más o no se adelantan.** La extensión adelanta de inmediato solo lo que da una señal clara de ser un anuncio. Sin esa señal, el anuncio queda en silencio y se adelanta unos 2 segundos después (2,5 como máximo), para no saltarse por error el video que elegiste. Y si dura casi lo mismo que el video, o carga bastante antes de que YouTube lo marque como anuncio, queda en silencio y corre completo.
- **Video que salta a su final.** Si YouTube tarda en retirar la marca de anuncio, la extensión espera y el video elegido no se mueve; así se comprobó en YouTube real con demoras simuladas de hasta 1,5 segundos. Con una demora mayor, el video puede saltar a su final, y la extensión lo devuelve a donde estaba en menos de un segundo. Hay tres casos raros en que vuelve más tarde, no vuelve, o un anuncio ya saltado se oye un instante; no se han visto en YouTube real. El detalle está en la sección 11 del [documento técnico](docs/documento-tecnico.md).
- **Patrocinios.** Los tramos los marca la comunidad: pueden faltar o tener errores. Si SponsorBlock no responde en 5 segundos o entrega datos inválidos, no se salta ningún patrocinio y los anuncios se siguen saltando. Puede que no se salten en un video al que YouTube avanzó solo.
- **Sin comprobar con esta versión en YouTube real.** Entre otros: un anuncio en mitad del video, un patrocinio, un Chrome normal y el aviso en pantalla completa. El anuncio en mitad del video y el patrocinio sí se vieron funcionar con la versión anterior (0.1.0), en un Chrome normal. Tampoco se han visto, con ninguna versión, un anuncio sin señal ni los tres casos raros de «Video que salta a su final». La lista completa, con qué versión se vio cada cosa, está en la sección 11 del documento técnico.

## Reconocimiento

Usa datos de [SponsorBlock](https://sponsor.ajay.app/), bajo licencia [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Los tramos de patrocinio los marca la comunidad de SponsorBlock. Su API y su base de datos se rigen por esa licencia, que no permite el uso comercial, según la [página oficial de la licencia](https://github.com/ajayyy/SponsorBlock/wiki/Database-and-API-License) (consultada el 26 de diciembre de 2026). Este proyecto es personal y sin fines comerciales, no está afiliado a SponsorBlock y no envía ni vota tramos.

## Desarrollo

- Manifest V3 y JavaScript puro, sin framework, sin bundler y sin dependencias en la extensión.
- La extensión que se carga en Chrome vive en `extension/`; las pruebas, en `tests/`.
- Pruebas, con Node.js 21 o superior: `npm ci` una vez; luego `npm test` (sin navegador) y `npm run test:navegador` (en un Chromium real, con una imitación local de YouTube; no sale a internet).
- Documento técnico: [`docs/documento-tecnico.md`](docs/documento-tecnico.md).
- Especificación: carpeta [`openspec/`](openspec/), cambio «saltar-anuncios-video».
