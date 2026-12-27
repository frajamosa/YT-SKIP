// Script que corre en www.youtube.com: conecta la página con la lógica de salto.
(() => {
  const { estado, selectores, crearSaltoAnuncios, crearSaltoPatrocinios, avisar } = globalThis.YTSkip;

  // Con el video normal solo se busca el reproductor; durante un anuncio se revisa seguido.
  const REVISION_NORMAL = 500;
  const REVISION_ANUNCIO = 50;

  const anuncios = crearSaltoAnuncios();
  const patrocinios = crearSaltoPatrocinios({
    consultar: (id) => chrome.runtime.sendMessage({ tipo: 'tramos', id }),
    avisar: () => avisar(selectores.reproductor(), 'Patrocinio saltado'),
  });
  const observador = new MutationObserver(revisar);
  let activa = false;
  let observado = null;
  let temporizador = null;

  // YouTube puede cambiar en cualquier momento: un fallo nuestro no debe llegar a la página.
  function sinFallar(accion) {
    try {
      accion();
    } catch {
      // Se reintenta en la próxima revisión.
    }
  }

  function revisarPagina() {
    const reproductor = selectores.reproductor();
    if (reproductor !== observado) {
      observador.disconnect();
      observado = reproductor;
      if (reproductor) observador.observe(reproductor, { attributes: true, attributeFilter: ['class'] });
    }
    anuncios.revisar(reproductor, selectores.idVideo());
    patrocinios.pedirTramos();
    patrocinios.revisar(selectores.video(reproductor), selectores.hayAnuncio(reproductor));
  }

  // También en pausa, para no confundir de video al reactivar.
  function seguirVideo() {
    patrocinios.cambiarVideo(selectores.idVideo(), selectores.video(selectores.reproductor()));
  }

  function revisar() {
    clearTimeout(temporizador);
    sinFallar(seguirVideo);
    if (!activa) return;
    sinFallar(revisarPagina);
    temporizador = setTimeout(revisar, anuncios.enCurso() ? REVISION_ANUNCIO : REVISION_NORMAL);
  }

  function cambiarEstado(nueva) {
    if (nueva === activa) return;
    activa = nueva;
    if (!activa) {
      observador.disconnect();
      observado = null;
      sinFallar(anuncios.terminar);
    }
    revisar();
  }

  // Estos eventos no suben por el documento, pero sí se pueden capturar; así sirven aunque
  // YouTube reemplace el <video>, y siguen llegando con la pestaña en segundo plano.
  function alCambiarVideo({ target }) {
    if (target === selectores.video(selectores.reproductor())) revisar();
  }
  for (const evento of ['timeupdate', 'durationchange', 'ratechange', 'playing']) {
    document.addEventListener(evento, alCambiarVideo, true);
  }
  document.addEventListener('loadstart', ({ target }) => {
    if (target !== selectores.video(selectores.reproductor())) return;
    sinFallar(seguirVideo);
    patrocinios.contenidoNuevo(selectores.idVideo());
  }, true);
  document.addEventListener('yt-navigate-finish', revisar);
  // Al salir en mitad de un anuncio, YouTube no debe recordar nuestro silencio.
  window.addEventListener('pagehide', () => sinFallar(anuncios.terminar));

  let recibido = false;
  estado.alCambiar((nueva) => {
    recibido = true;
    cambiarEstado(nueva);
  });
  estado.leer().then((guardada) => {
    if (!recibido) cambiarEstado(guardada);
  }, () => {});
})();
