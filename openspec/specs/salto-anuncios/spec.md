# salto-anuncios Specification

## Purpose
Saltar automáticamente los anuncios de video de www.youtube.com sin alterar la reproducción del video que la persona eligió.
## Requirements
### Requirement: Omitir anuncios con botón
La extensión SHALL accionar el botón de omitir en un máximo de 1 segundo desde que esté visible y habilitado, sin depender del idioma de la página.

#### Scenario: Aparece el botón
- **WHEN** hay un anuncio y el botón de omitir queda visible y habilitado
- **THEN** la extensión lo acciona en un máximo de 1 segundo

#### Scenario: YouTube ignora la pulsación
- **WHEN** el botón se accionó y el anuncio sigue en reproducción
- **THEN** la extensión adelanta el anuncio como si no tuviera botón

### Requirement: Adelantar anuncios sin botón
La extensión SHALL silenciar y adelantar hasta su final los anuncios que no se pueden omitir, en un máximo de 1 segundo desde que se conoce su duración, si hay una señal de que es un anuncio: YouTube muestra su capa de anuncio, o dura distinto del video elegido ya conocido. Sin esa señal SHALL silenciarlo de inmediato y adelantarlo solo si la marca de anuncio dura más de 1,5 segundos, en un máximo de 2,5 segundos. Los plazos no cuentan las pausas de la propia página.

#### Scenario: Anuncio no omitible
- **WHEN** empieza un anuncio sin botón de omitir y con duración conocida
- **THEN** queda silenciado y avanza hasta su final

#### Scenario: Anuncio sin señal
- **WHEN** empieza un anuncio previo que no muestra la capa de anuncio y todavía no se conoce el video elegido
- **THEN** queda silenciado de inmediato y avanza hasta su final entre 1,5 y 2,5 segundos después de conocerse su duración

#### Scenario: Duración aún desconocida
- **WHEN** empieza un anuncio cuya duración todavía no está disponible
- **THEN** queda silenciado, no se produce ningún error y se adelanta cuando la duración esté disponible

#### Scenario: Varios anuncios seguidos
- **WHEN** termina un anuncio y empieza otro
- **THEN** el segundo también se salta

### Requirement: No alterar el video elegido
La extensión MUST NOT silenciar, adelantar ni cambiar la velocidad del video elegido, y SHALL restaurar el silencio y la velocidad que había antes del anuncio, aunque la persona los cambie durante el anuncio. MUST NOT modificar el nivel de volumen.

#### Scenario: Video sin anuncios
- **WHEN** se reproduce un video sin anuncio
- **THEN** su posición, sonido y velocidad no cambian por la extensión

#### Scenario: La marca de anuncio se demora en irse
- **WHEN** empieza el video elegido y la marca de anuncio sigue puesta hasta 1,5 segundos sin una señal de anuncio
- **THEN** el video no se mueve de su posición

#### Scenario: Vuelve el video con sonido
- **WHEN** termina un anuncio y antes el sonido estaba activo a velocidad 1.5
- **THEN** el video sigue con sonido y a velocidad 1.5

#### Scenario: La persona ya tenía silencio
- **WHEN** termina un anuncio y antes el reproductor estaba silenciado
- **THEN** el video sigue silenciado

### Requirement: Navegación sin recarga
La extensión SHALL seguir funcionando al pasar de un video a otro sin recargar la página.

#### Scenario: Cambio de video
- **WHEN** la persona abre otro video desde la misma pestaña y este muestra un anuncio
- **THEN** el anuncio se salta sin recargar

### Requirement: Tolerancia a cambios de YouTube
La extensión MUST NOT interrumpir la página ni la reproducción si no encuentra los elementos esperados.

#### Scenario: Elementos ausentes
- **WHEN** el reproductor o el botón no existen o cambiaron
- **THEN** la página sigue funcionando y la extensión no lanza errores no controlados

