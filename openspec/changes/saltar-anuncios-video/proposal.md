# Saltar anuncios de video y patrocinios en YouTube

## Why

Los anuncios de video interrumpen la reproducción y obligan a pulsar «Omitir» o a esperar. Se quiere una extensión personal que lo haga sola.

## What Changes

- Detectar cuándo el reproductor muestra un anuncio de video.
- Pulsar «Omitir» cuando exista; si el anuncio sigue, silenciarlo y adelantarlo hasta el final.
- Saltar los patrocinios grabados dentro del video con los tramos que publica SponsorBlock.
- Devolver al video su volumen y velocidad originales.
- Botón en la barra de Chrome para activar o pausar la extensión.

## Capabilities

### New Capabilities
- `salto-anuncios`: detección y salto de los anuncios de video.
- `salto-patrocinios`: salto de los tramos de patrocinio dentro del video.
- `control-extension`: activación, pausa, permisos y privacidad.

### Modified Capabilities

Ninguna.

## Impact

Proyecto nuevo, solo frontend, sin base de datos ni backend propio. Depende de la API pública de SponsorBlock, un servicio de terceros que ve la IP de quien consulta.

Fuera de alcance: banners de la portada, búsqueda y barra lateral; autopromoción, introducciones y otras categorías; enviar o votar tramos en SponsorBlock; detectar patrocinios que nadie marcó; YouTube Music, YouTube Kids, videos incrustados en otros sitios y apps móviles; eludir avisos de YouTube contra bloqueadores; publicar en Chrome Web Store.
