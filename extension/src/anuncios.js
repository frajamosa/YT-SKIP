// Salto de anuncios: pulsa «Omitir» y, si el anuncio sigue, lo silencia y lo lleva al final.
(() => {
  // Tiempo que se le da a la pulsación antes de adelantar.
  const ESPERA_PULSACION = 300;
  // La duración debe mantenerse este tiempo: al cambiar entre anuncio y video, la marca
  // de anuncio y el contenido del <video> no cambian en el mismo instante.
  const DURACION_ESTABLE = 200;
  // Volver a velocidad normal justo antes del anuncio es cosa del reproductor, no de la persona.
  const VELOCIDAD_ESTABLE = 100;
  const MARGEN_FINAL = 0.1;

  const conocida = (duracion) => Number.isFinite(duracion) && duracion > 0;

  function debeAdelantar({ duracion, posicion, duracionVideo, msDuracion, msPulsacion }) {
    return conocida(duracion)
      // Misma duración que el video elegido: todavía es ese video, no el anuncio.
      && !(conocida(duracionVideo) && Math.abs(duracion - duracionVideo) < 0.01)
      && msDuracion >= DURACION_ESTABLE
      && msPulsacion >= ESPERA_PULSACION
      && posicion < duracion - MARGEN_FINAL;
  }

  function crearSaltoAnuncios({ selectores = globalThis.YTSkip.selectores, ahora = () => performance.now() } = {}) {
    // Lo último visto del video elegido.
    let elegido = { duracion: NaN, velocidad: null, velocidadAnterior: null, desde: 0 };
    let anuncio = null;

    function anotarVelocidad(video) {
      if (video.playbackRate === elegido.velocidad) return;
      elegido.velocidadAnterior = elegido.velocidad;
      elegido.velocidad = video.playbackRate;
      elegido.desde = ahora();
    }

    function anotarElegido(video) {
      if (!conocida(video.duration)) return;
      elegido.duracion = video.duration;
      anotarVelocidad(video);
    }

    function empezar(video) {
      const reciente = elegido.velocidad === 1 && ahora() - elegido.desde < VELOCIDAD_ESTABLE;
      anuncio = {
        video,
        silencio: video.muted,
        velocidad: reciente ? elegido.velocidadAnterior ?? elegido.velocidad : elegido.velocidad,
        silenciado: false,
        duracion: NaN,
        duracionDesde: 0,
        pulsado: null,
        pulsadoEn: -Infinity,
      };
    }

    // Deja el reproductor como estaba antes del anuncio.
    function terminar() {
      if (!anuncio) return;
      const { video, silencio, velocidad, silenciado } = anuncio;
      anuncio = null;
      if (silenciado && video.muted !== silencio) video.muted = silencio;
      if (velocidad !== null && video.playbackRate !== velocidad) video.playbackRate = velocidad;
    }

    function pulsar(reproductor) {
      const boton = selectores.botonOmitir(reproductor);
      if (!boton || boton === anuncio?.pulsado) return;
      if (anuncio) {
        anuncio.pulsado = boton;
        anuncio.pulsadoEn = ahora();
      }
      boton.click();
    }

    function revisar(reproductor) {
      const video = selectores.video(reproductor);
      if (!selectores.anuncioInterrumpe(reproductor)) {
        terminar();
        if (video && !selectores.hayAnuncio(reproductor)) anotarElegido(video);
        return;
      }
      if (!video) return;

      if (!anuncio) empezar(video);
      anuncio.video = video;
      if (!Object.is(video.duration, anuncio.duracion)) {
        // Empieza otro anuncio, o se acaba de conocer la duración de este.
        if (conocida(anuncio.duracion)) anuncio.pulsado = null;
        anuncio.duracion = video.duration;
        anuncio.duracionDesde = ahora();
      }
      if (!video.muted) {
        video.muted = true;
        anuncio.silenciado = true;
      }

      pulsar(reproductor);
      if (!anuncio) return;

      const adelantar = debeAdelantar({
        duracion: video.duration,
        posicion: video.currentTime,
        duracionVideo: elegido.duracion,
        msDuracion: ahora() - anuncio.duracionDesde,
        msPulsacion: ahora() - anuncio.pulsadoEn,
      });
      if (adelantar && !video.seeking) video.currentTime = video.duration;
    }

    return { revisar, terminar, enCurso: () => anuncio !== null };
  }

  globalThis.YTSkip ??= {};
  Object.assign(globalThis.YTSkip, { crearSaltoAnuncios, debeAdelantar });
})();
