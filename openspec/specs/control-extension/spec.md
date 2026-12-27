# control-extension Specification

## Purpose
Permitir que la persona active o pause la extensión, con permisos mínimos y sin enviar datos que identifiquen a la persona o al video exacto.
## Requirements
### Requirement: Activar y pausar
La extensión SHALL ofrecer, desde su ícono en Chrome, un control para activarla o pausarla que tenga efecto sin recargar las pestañas de YouTube abiertas.

#### Scenario: Primera instalación
- **WHEN** la extensión se instala por primera vez
- **THEN** queda activa

#### Scenario: Pausar
- **WHEN** la persona la pausa y luego aparece un anuncio
- **THEN** la extensión no interviene

#### Scenario: Pausar durante un anuncio
- **WHEN** la persona la pausa mientras se salta un anuncio
- **THEN** se restauran el silencio y la velocidad previos y la extensión deja de intervenir

#### Scenario: Reactivar
- **WHEN** la persona la reactiva con YouTube abierto
- **THEN** el siguiente anuncio se salta sin recargar

### Requirement: Recordar el estado
La extensión SHALL conservar el estado elegido al cerrar y volver a abrir Chrome.

#### Scenario: Reinicio del navegador
- **WHEN** la persona la pausa, cierra Chrome y lo vuelve a abrir
- **THEN** sigue pausada

### Requirement: Estado visible
La extensión SHALL mostrar en su ventana si está activa o en pausa, con un control utilizable con teclado.

#### Scenario: Abrir la ventana
- **WHEN** la persona pulsa el ícono
- **THEN** ve el estado actual y puede cambiarlo con mouse o teclado

### Requirement: Permisos mínimos y privacidad
La extensión MUST limitarse al permiso de almacenamiento y a los sitios www.youtube.com y la API de SponsorBlock, y MUST NOT cargar código remoto ni enviar datos a otro destino.

#### Scenario: Revisión de permisos
- **WHEN** se revisa el manifiesto
- **THEN** el único permiso es el de almacenamiento y los únicos sitios son www.youtube.com y la API de SponsorBlock

#### Scenario: Revisión de red
- **WHEN** la extensión funciona
- **THEN** sus únicas solicitudes de red propias van a la API de SponsorBlock

