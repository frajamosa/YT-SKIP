// Único lugar con datos del HTML de YouTube. Si YouTube cambia, se corrige aquí.
//
// Comprobado el 26-dic-2026 en www.youtube.com:
// - Visto en vivo, con un anuncio real: REPRODUCTOR, VIDEO, las dos marcas de anuncio
//   y .ytp-skip-ad-button, que existe oculto antes de poder usarse. El anuncio usa el
//   mismo <video> que el video elegido. CAPA_ANUNCIO está sobre el anuncio desde que lleva
//   un instante en pantalla hasta que se va; no se vio con el video elegido.
// - Visto solo en el código del reproductor: las otras dos clases del botón.
(() => {
  const REPRODUCTOR = 'movie_player';
  const VIDEO = 'video.html5-main-video';
  // MARCA_ANUNCIO sola también aparece con el video elegido en curso; las dos juntas
  // significan que el anuncio ocupa el lugar del video.
  const MARCA_ANUNCIO = 'ad-showing';
  const MARCA_INTERRUMPE = 'ad-interrupting';
  const CAPA_ANUNCIO = '.ytp-ad-player-overlay-layout';
  const BOTON_OMITIR = '.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button';

  const RUTA_VIDEO = '/watch';

  function utilizable(boton) {
    return !boton.disabled
      && boton.getAttribute('aria-disabled') !== 'true'
      && boton.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }

  globalThis.YTSkip ??= {};
  globalThis.YTSkip.selectores = {
    reproductor: (documento = document) => documento.getElementById(REPRODUCTOR),
    video: (reproductor) => reproductor?.querySelector(VIDEO) ?? null,
    // Fuera de la página del video devuelve null.
    idVideo: ({ pathname, search } = location) => (pathname === RUTA_VIDEO ? new URLSearchParams(search).get('v') : null),
    hayAnuncio: (reproductor) => Boolean(reproductor?.classList.contains(MARCA_ANUNCIO)),
    anuncioInterrumpe: (reproductor) => Boolean(reproductor?.classList.contains(MARCA_ANUNCIO)
      && reproductor.classList.contains(MARCA_INTERRUMPE)),
    capaAnuncio: (reproductor) => Boolean(reproductor?.querySelector(CAPA_ANUNCIO)),
    botonOmitir: (reproductor) => [...(reproductor?.querySelectorAll(BOTON_OMITIR) ?? [])].find(utilizable) ?? null,
  };
})();
