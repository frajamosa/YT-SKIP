# YT-SKIP — Instalación y actualización

Versión 0.1.1.

> **Qué se comprobó de estos pasos.** La extensión está instalada en un Chrome normal, y la persona que la usa probó ahí la versión anterior (0.1.0) y funciona bien. No se registró qué pasos siguió ni qué casos vio. La versión 0.1.1 se probó en un navegador de pruebas, no en un Chrome normal. Los botones se describen por su función y su posición, porque su texto exacto en Chrome no está confirmado. Chrome 120, la versión mínima que declara el manifiesto, no se probó.

YT-SKIP no tiene servidores ni base de datos. Ponerla en uso es cargarla en Chrome desde una carpeta del computador; actualizarla es reemplazar esa carpeta y recargarla.

## 1. Qué se instala

La carpeta `extension/` del repositorio. Es lo único que Chrome carga; el resto del repositorio (pruebas, documentos, especificación) no forma parte de la extensión.

## 2. Requisitos

- Google Chrome 120 o superior, en computador.
- El repositorio descargado en una carpeta que **no se vaya a mover ni borrar**: Chrome lee la extensión desde ahí cada vez que se abre.
- Git, solo si se quiere descargar y actualizar con comandos. Sin Git se puede descargar el repositorio como archivo comprimido desde GitHub y descomprimirlo.
- No se necesita Node.js para usar la extensión. Solo hace falta para ejecutar las pruebas (ver `docs/documento-tecnico.md`, sección 9).

## 3. Instalar

1. Descargar el repositorio. Con Git, en una terminal, dentro de la carpeta donde quedará:

   ```
   git clone https://github.com/frajamosa/YT-SKIP.git
   ```

   Resultado esperado: una carpeta `YT-SKIP` que contiene la carpeta `extension`.

2. En Chrome, abrir la dirección `chrome://extensions`.

3. Activar el interruptor del modo de desarrollador, arriba a la derecha. Resultado esperado: aparece una fila de botones nuevos.

4. Pulsar el botón para cargar una extensión sin empaquetar (el primero de esa fila) y elegir la carpeta `extension`, la que contiene el archivo `manifest.json`. Resultado esperado: aparece una tarjeta «YT-SKIP», con la versión 0.1.1 y sin errores.

   ![Página de extensiones con el modo de desarrollador encendido, la fila de botones y la tarjeta de YT-SKIP](img/pagina-extensiones.png)

   *Imagen tomada en un Chromium de pruebas (versión 159, en español). En Chrome el texto de los botones puede ser otro; la posición es la misma.*

5. Si el ícono de YT-SKIP no aparece en la barra de Chrome: pulsar el ícono de extensiones (la pieza de rompecabezas) y luego el alfiler junto a YT-SKIP.

6. Recargar las pestañas de YouTube que ya estaban abiertas. Chrome no pone la extensión en páginas cargadas antes de instalarla.

## 4. Verificar

1. Pulsar el ícono de YT-SKIP. Resultado esperado: se abre una ventana con el texto «Activa» y el interruptor encendido.
2. En `chrome://extensions`, la tarjeta de YT-SKIP no muestra el botón de errores.
3. En la misma tarjeta aparece un enlace al service worker, sin errores.
4. Abrir en YouTube un video con patrocinio conocido. Resultado esperado: al llegar al patrocinio, el video salta y aparece por 3 segundos el aviso «Patrocinio saltado».
5. Cuando aparezca un anuncio de video. Resultado esperado: queda sin sonido y se corta en uno o dos segundos; si la extensión no tiene una señal clara de que es un anuncio, unos 2 segundos después (2,5 como máximo); el video sigue con el sonido y la velocidad que tenía. Antes de que parta el video suele quedar una tarjeta del anunciante, unos 7 segundos por anuncio, con un botón «Saltar» que la cierra al pulsarlo a mano. Es de YouTube y no indica una falla de la extensión.

Los anuncios no aparecen a pedido: puede hacer falta abrir varios videos. Los pasos 4 y 5 se vieron cumplirse en un Chrome normal con la versión anterior (0.1.0), sin medir cuánto dura el aviso; con la 0.1.1 solo se vio el paso 5, en un navegador de pruebas.

## 5. Actualizar

1. Traer la versión nueva a **la misma carpeta**. Con Git, dentro de la carpeta `YT-SKIP`:

   ```
   git pull
   ```

   Sin Git: descargar de nuevo y reemplazar el contenido de la carpeta.

2. En `chrome://extensions`, pulsar el botón de recargar (la flecha circular) en la tarjeta de YT-SKIP. Resultado esperado: la tarjeta muestra el número de la versión nueva (hoy, 0.1.1). Si sigue mostrando el anterior, Chrome está leyendo otra carpeta.

3. Recargar las pestañas de YouTube abiertas. Si no se recargan, en ellas sigue funcionando la versión anterior, desconectada: no responde al control de activar o pausar.

El estado elegido (activa o en pausa) se conserva al actualizar.

## 6. Volver atrás

Según lo que se necesite:

- **Dejar de usarla un momento**: ponerla en pausa desde su ventana. No requiere recargar nada.
- **Apagarla del todo sin perder nada**: en `chrome://extensions`, apagar el interruptor de la tarjeta de YT-SKIP y recargar las pestañas de YouTube.
- **Volver a la versión anterior**: dejar en la carpeta la versión anterior (con Git, `git checkout <commit o etiqueta anterior>`), y repetir los pasos 2 y 3 de «Actualizar».
- **Quitarla**: en `chrome://extensions`, pulsar el botón de quitar en la tarjeta de YT-SKIP. Chrome debería borrar también el estado guardado (no se probó). Después se puede borrar la carpeta.

## 7. Configuración

No hay variables de configuración, claves ni cuentas. El único ajuste es activa o en pausa, desde la ventana de la extensión.
