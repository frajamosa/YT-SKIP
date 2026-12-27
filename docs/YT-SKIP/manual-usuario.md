# YT-SKIP — Manual de uso

Versión 0.1.1.

> YT-SKIP se probó completa en un YouTube de imitación, y la persona que la usa probó la versión anterior (0.1.0) en su Chrome y funciona bien. Las imágenes de este manual se tomaron en un Chrome de pruebas: en el tuyo, algunos textos de Chrome pueden ser distintos.

## Qué es YT-SKIP

YT-SKIP es una extensión para Chrome que salta por ti los anuncios de video de YouTube y los patrocinios que algunos creadores graban dentro de sus videos. Funciona sola: no hay que pulsar nada mientras ves un video.

Funciona en `www.youtube.com`, en Chrome para computador. No funciona en YouTube Music, YouTube Kids, videos de YouTube puestos dentro de otros sitios ni en el celular.

## Cómo instalarla

YT-SKIP no está en la tienda de Chrome: se instala desde una carpeta en tu computador. Necesitas Chrome 120 o más nuevo.

1. Descarga YT-SKIP desde su página en GitHub (<https://github.com/frajamosa/YT-SKIP>): pulsa el botón verde **Code** y luego **Download ZIP**.
2. Descomprime el archivo en una carpeta que no vayas a mover ni borrar. Chrome lee la extensión desde ahí cada vez que se abre.
3. En Chrome, escribe `chrome://extensions` en la barra de direcciones y pulsa Enter.
4. Enciende el interruptor del modo de desarrollador, arriba a la derecha. Aparece una fila de botones nuevos.
5. Pulsa el primero de esos botones, el que sirve para cargar una extensión sin empaquetar, y elige la carpeta `extension`, que está dentro de la carpeta que descomprimiste. Aparece una tarjeta con el nombre YT-SKIP.
6. Si el ícono de YT-SKIP no aparece en la barra de Chrome, pulsa el ícono de la pieza de rompecabezas y luego el alfiler junto a YT-SKIP.
7. Si tenías YouTube abierto, recarga esas pestañas.

![Página de extensiones de Chrome con el modo de desarrollador encendido, la fila de botones y la tarjeta de YT-SKIP](img/pagina-extensiones.png)

*Así se ve después del paso 5. Imagen tomada en un Chrome de pruebas: en el tuyo, el texto de los botones puede ser otro, pero están en el mismo lugar.*

## Cómo actualizarla

1. Descarga la versión nueva igual que antes y reemplaza el contenido de la misma carpeta.
2. En `chrome://extensions`, pulsa la flecha circular en la tarjeta de YT-SKIP.
3. Recarga las pestañas de YouTube que tengas abiertas.

No pierdes tu elección de activa o en pausa.

## Cómo saber si está activa

1. Pulsa el ícono de YT-SKIP en la barra de Chrome. Se abre una ventana pequeña.
2. Mira el texto junto al interruptor:
   - **Activa**: YT-SKIP está trabajando.
   - **En pausa**: YT-SKIP no hace nada.

![Ventana de YT-SKIP con el texto «Activa» y el interruptor encendido](img/ventana-activa.png)

Recién instalada, YT-SKIP queda activa.

Si Chrome está en modo oscuro, la ventana se ve con fondo oscuro. Funciona igual.

## Cómo ponerla en pausa

Sirve cuando quieres ver los anuncios o los patrocinios de un video.

1. Pulsa el ícono de YT-SKIP en la barra de Chrome.
2. Pulsa el interruptor. El texto cambia a **En pausa**.

![Ventana de YT-SKIP con el texto «En pausa» y el interruptor apagado](img/ventana-en-pausa.png)

No hace falta recargar YouTube ni cerrar pestañas. YT-SKIP sigue en pausa aunque cierres Chrome y lo vuelvas a abrir, hasta que la actives de nuevo.

## Cómo volver a activarla

1. Pulsa el ícono de YT-SKIP en la barra de Chrome.
2. Pulsa el interruptor. El texto cambia a **Activa**.

Tampoco hace falta recargar YouTube.

## Cómo usarla con el teclado

Con la ventana de YT-SKIP abierta, pulsa **Tab** hasta que el interruptor quede marcado con un borde y luego pulsa **Espacio** para cambiarlo.

## Qué pasa con los anuncios

Cuando YouTube muestra un anuncio de video, YT-SKIP hace esto por ti:

1. Le quita el sonido.
2. Si aparece el botón para omitir el anuncio, lo pulsa.
3. Si el anuncio sigue, lo adelanta hasta el final.

Casi siempre el anuncio se corta en uno o dos segundos. Puede que alcances a verlo un instante.

Después del anuncio, YouTube suele mostrar una tarjeta del anunciante que dura unos 7 segundos; si hubo dos anuncios, son dos tarjetas. YT-SKIP no puede cerrarla. Puedes esperar a que pase o pulsar tú el botón **Saltar** de la tarjeta, que la cierra al instante. A veces, además, tu video tarda unos segundos en partir. Igual esperas menos que viendo los anuncios completos.

Cuando vuelve tu video, el sonido y la velocidad quedan como los tenías. Si tenías el video en silencio, sigue en silencio. YT-SKIP no cambia el volumen.

Si YouTube tarda en dar por terminado un anuncio, YT-SKIP espera y no toca tu video. En casos raros tu video puede saltar un instante a su final y volver solo a donde estaba: es YT-SKIP corrigiendo un salto equivocado, y no tienes que hacer nada.

A veces YT-SKIP no está segura de si lo que se ve es un anuncio o tu video. En ese caso lo deja en silencio y espera unos 2 segundos antes de adelantarlo, para no saltarse tu video por error. Unas pocas veces no lo adelanta: si pasa, espera a que termine o pulsa tú el botón de omitir.

## Qué pasa con los patrocinios

Un patrocinio es la parte de un video donde su autor promociona una marca. Otras personas marcan dónde empieza y dónde termina cada patrocinio en un servicio gratuito llamado SponsorBlock, y YT-SKIP usa esas marcas.

Cuando el video llega a un patrocinio marcado:

1. YT-SKIP salta al final del patrocinio.
2. Aparece por 3 segundos, arriba del video, el aviso **Patrocinio saltado**. No hay que pulsarlo; se va solo.

![Aviso «Patrocinio saltado» en la parte de arriba del video](img/aviso-patrocinio.png)

*Imagen tomada en un reproductor de imitación, no en YouTube: muestra dónde aparece el aviso y cómo se ve.*

### Cómo ver un patrocinio que se saltó

Retrocede el video hasta esa parte. YT-SKIP no la salta por segunda vez.

Si recargas la página o cambias de video y vuelves, sí la salta de nuevo.

### Por qué a veces un patrocinio no se salta

- Nadie lo ha marcado todavía en SponsorBlock.
- SponsorBlock no respondió a tiempo.
- El video cambió después de que marcaron el patrocinio.

En esos casos el video se ve completo, sin mensajes de error. YT-SKIP solo salta patrocinios: no salta presentaciones, despedidas ni cuando el autor promociona sus propias cosas.

## Mensajes que puedes ver

| Mensaje | Dónde | Qué significa | Qué hacer |
|---|---|---|---|
| Cargando… | Ventana de YT-SKIP | Está leyendo si quedó activa o en pausa. Dura un instante | Nada |
| No se pudo leer el estado | Ventana de YT-SKIP | Chrome no entregó el dato guardado. El interruptor queda bloqueado | Cierra la ventana y vuelve a abrirla. Si sigue igual, reinicia Chrome |
| Patrocinio saltado | Arriba del video, por 3 segundos | YT-SKIP saltó un patrocinio | Nada. Si querías verlo, retrocede el video |

Si pulsas el interruptor y vuelve solo a como estaba, el cambio no se pudo guardar. Inténtalo otra vez.

YouTube puede mostrar sus propios avisos pidiéndote que desactives los bloqueadores de anuncios. Esos avisos son de YouTube, no de YT-SKIP, y YT-SKIP no los quita. Si te aparecen, puedes poner YT-SKIP en pausa.

## Tu privacidad

- YT-SKIP no reúne ni envía datos sobre ti.
- Lo único que guarda es si está activa o en pausa, y lo guarda en tu propio Chrome.
- Para saber dónde están los patrocinios, YT-SKIP le pregunta a SponsorBlock una vez por video. No le dice qué video estás viendo: le envía solo una clave corta que comparten muchos videos, y elige el correcto en tu computador. No envía tu cuenta ni nada que te identifique. Como cualquier sitio de internet, SponsorBlock ve la dirección de tu conexión (tu IP).
- Con YT-SKIP en pausa no se le pregunta nada a SponsorBlock.

## Lo que YT-SKIP no hace

- No quita los anuncios que no son de video: banners de la portada, de la búsqueda o del costado.
- No funciona en YouTube Music, YouTube Kids, videos de YouTube puestos dentro de otros sitios ni en el celular.
- No evita los avisos de YouTube contra bloqueadores.

## Si deja de funcionar

YouTube cambia su página cada cierto tiempo. Si YT-SKIP deja de saltar anuncios, YouTube debería seguir funcionando con normalidad; la extensión necesita una versión nueva. Mientras tanto puedes dejarla en pausa.

Si después de un anuncio tu video se queda en su final, pasa solo al siguiente, o el anuncio vuelve a sonar, pon YT-SKIP en pausa para ese video y avisa a quien mantiene la extensión.
