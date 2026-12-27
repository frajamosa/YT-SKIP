# salto-patrocinios Specification

## Purpose
Saltar los tramos de patrocinio grabados dentro de un video de www.youtube.com, usando los tramos que la comunidad marca en SponsorBlock.
## Requirements
### Requirement: Saltar tramos de patrocinio
La extensión SHALL llevar la reproducción al final de cada tramo de la categoría patrocinio en un máximo de 1 segundo desde que se entra en él. MUST NOT saltar tramos de otras categorías ni con una acción distinta de saltar (`skip`).

#### Scenario: Tramo marcado
- **WHEN** la reproducción entra en un tramo marcado como patrocinio
- **THEN** continúa desde el final del tramo en un máximo de 1 segundo

#### Scenario: Tramos superpuestos o seguidos
- **WHEN** dos tramos de patrocinio se superponen o son contiguos
- **THEN** la reproducción continúa desde el final del último

#### Scenario: Otra categoría
- **WHEN** el video tiene tramos de autopromoción, introducción u otra categoría distinta
- **THEN** esos tramos se reproducen completos

#### Scenario: Tramo al final del video
- **WHEN** el tramo termina junto con el video o después de su duración
- **THEN** el video termina con normalidad, sin errores ni repeticiones

### Requirement: Respetar la decisión de la persona
La extensión SHALL avisar brevemente cuando salta un patrocinio y MUST NOT volver a saltar un tramo ya saltado si la persona retrocede hasta él durante la misma reproducción. La reproducción termina al cambiar de video o recargar; repetir el mismo video o pausar y reactivar la extensión no la termina.

#### Scenario: Aviso
- **WHEN** se salta un patrocinio
- **THEN** aparece un aviso breve que no tapa los controles ni quita el foco

#### Scenario: Duración del aviso
- **WHEN** aparece el aviso
- **THEN** desaparece solo entre 2 y 5 segundos después

#### Scenario: La persona retrocede
- **WHEN** la persona retrocede a un tramo ya saltado
- **THEN** el tramo se reproduce completo

### Requirement: Tramos del video correcto
La extensión SHALL aplicar solo los tramos del video que se está viendo, y MUST NOT aplicarlos mientras se muestra un anuncio de YouTube.

#### Scenario: Cambio rápido de video
- **WHEN** la respuesta de un video llega después de que la persona abrió otro
- **THEN** esa respuesta no se aplica al video nuevo

#### Scenario: Anuncio en curso
- **WHEN** se muestra un anuncio de YouTube cuyo tiempo coincide con un tramo
- **THEN** se trata como anuncio y no como patrocinio

#### Scenario: Duración del video distinta
- **WHEN** la duración registrada con el tramo es mayor que 0 y difiere en más de 2 segundos de la del video
- **THEN** ese tramo no se salta

### Requirement: Funcionar sin el servicio
La extensión SHALL dejar el video como está si no hay tramos o si SponsorBlock no responde bien, y SHALL seguir saltando anuncios.

#### Scenario: Video sin tramos
- **WHEN** nadie ha marcado patrocinios en el video
- **THEN** se reproduce completo y sin mensajes de error

#### Scenario: Servicio caído
- **WHEN** SponsorBlock no responde, tarda más de 5 segundos o entrega datos inválidos
- **THEN** no se salta ningún patrocinio, no hay errores no controlados y los anuncios se siguen saltando

#### Scenario: Respuesta mixta
- **WHEN** la respuesta mezcla tramos válidos e inválidos
- **THEN** se ignoran solo los inválidos

### Requirement: Consulta con privacidad
La extensión SHALL consultar los tramos enviando solo un prefijo de 5 caracteres del hash SHA-256 del identificador del video, y MUST NOT enviar el identificador completo, la cuenta ni un identificador de la persona.

#### Scenario: Consulta de tramos
- **WHEN** se abre un video con la extensión activa
- **THEN** la solicitud lleva solo el prefijo del hash, la categoría y, si hace falta, parámetros fijos que no identifican (`actionType=skip`, `service=YouTube`), sin cookies ni `Referer` con el identificador del video, y la coincidencia exacta se resuelve en el navegador

#### Scenario: Extensión en pausa
- **WHEN** la extensión está en pausa
- **THEN** no consulta SponsorBlock ni salta patrocinios

#### Scenario: Reactivar con un video abierto
- **WHEN** la persona reactiva la extensión con un video abierto
- **THEN** se consultan sus tramos sin recargar

