# Saltar anuncios de video en YouTube

## Why

Los anuncios de video interrumpen la reproducción y obligan a pulsar «Omitir» o a esperar. Se quiere una extensión personal que lo haga sola.

## What Changes

- Detectar cuándo el reproductor muestra un anuncio de video.
- Pulsar «Omitir» cuando exista; si el anuncio sigue, silenciarlo y adelantarlo hasta el final.
- Devolver al video su volumen y velocidad originales.
- Botón en la barra de Chrome para activar o pausar la extensión.

## Capabilities

### New Capabilities
- `salto-anuncios`: detección y salto de los anuncios de video.
- `control-extension`: activación, pausa, permisos y privacidad.

### Modified Capabilities

Ninguna.

## Impact

Proyecto nuevo, solo frontend, sin base de datos ni backend.

Fuera de alcance: banners de la portada, búsqueda y barra lateral; patrocinios dentro del video; YouTube Music, YouTube Kids, videos incrustados en otros sitios y apps móviles; eludir avisos de YouTube contra bloqueadores; publicar en Chrome Web Store.
