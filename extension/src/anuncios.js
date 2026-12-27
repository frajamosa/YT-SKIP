// Salto de anuncios: pulsa «Omitir» y, si el anuncio sigue, lo silencia y lo lleva al final.
(() => {
  // Tiempo que se le da a la pulsación antes de adelantar.
  const ESPERA_PULSACION = 300;
  // La duración debe mantenerse un tiempo antes de adelantar: la marca de anuncio y el
  // contenido del <video> no cambian en el mismo instante. Lo primero que reemplaza a un
  // video ya conocido es un anuncio. Lo que viene después podría ser el video elegido con
  // la marca todavía puesta, y se espera más.
  const ESTABLE_PRIMERO = 200;
  const ESTABLE_DUDOSO = 400;
  // Lo que lleva menos que esto antes de la marca puede ser ya el anuncio, no el video elegido.
  const CONFIRMAR_ELEGIDO = 500;
  // Volver a velocidad normal justo antes del anuncio es cosa del reproductor, no de la persona.
  const VELOCIDAD_ESTABLE = 100;
  const MARGEN_FINAL = 0.1;

  const conocida = (duracion) => Number.isFinite(duracion) && duracion > 0;

  // YouTube precisa la duración sobre la marcha (se vio pasar de 1064 a 1064,101).
  const mismaDuracion = (una, otra) => Math.abs(una - otra) < 1;

  function debeAdelantar({ duracion, posicion, duracionVideo, msDuracion, msPulsacion, espera = ESTABLE_DUDOSO }) {
    return conocida(duracion)
      // Misma duración que el video elegido: todavía es ese video, no el anuncio.
      && !mismaDuracion(duracion, duracionVideo)
      && msDuracion >= espera
      && msPulsacion >= ESPERA_PULSACION
      && posicion < duracion - MARGEN_FINAL;
  }

  function crearSaltoAnuncios({ selectores = globalThis.YTSkip.selectores, ahora = () => performance.now() } = {}) {
    // Lo que muestra el <video> cuando no hay anuncio, y lo que mostraba antes de eso.
    const sinElegido = { id: null, duracion: NaN, duracionDesde: 0, velocidad: null, velocidadAnterior: null, velocidadDesde: 0 };
    let visto = sinElegido;
    let previo = sinElegido;
    let anuncio = null;

    function anotar(video, id) {
      if (!conocida(video.duration)) return;
      if (!mismaDuracion(video.duration, visto.duracion)) {
        if (confirmado()) previo = visto;
        visto = { ...sinElegido, id, duracionDesde: ahora() };
      }
      visto.duracion = video.duration;
      if (video.playbackRate !== visto.velocidad) {
        visto.velocidadAnterior = visto.velocidad;
        visto.velocidad = video.playbackRate;
        visto.velocidadDesde = ahora();
      }
    }

    const confirmado = () => conocida(visto.duracion) && ahora() - visto.duracionDesde >= CONFIRMAR_ELEGIDO;

    // Algo recién aparecido en la misma página del video que ya se veía es el anuncio, que
    // cargó antes que su marca. Ante la duda es el video elegido, y no se adelanta.
    const llegoElAnuncio = () => !confirmado() && Boolean(visto.id) && visto.id === previo.id;

    // Velocidad que eligió la persona; null si no se sabe, y entonces no se repone.
    function velocidadElegida() {
      const { velocidad, velocidadAnterior, velocidadDesde } = visto;
      if (velocidad !== 1) return velocidad;
      if (!confirmado()) return previo.velocidad;
      return ahora() - velocidadDesde < VELOCIDAD_ESTABLE ? velocidadAnterior ?? velocidad : velocidad;
    }

    function empezar(video) {
      anuncio = {
        video,
        silencio: video.muted,
        velocidad: velocidadElegida(),
        duracionVideo: (llegoElAnuncio() ? previo : visto).duracion,
        espera: confirmado() ? ESTABLE_PRIMERO : ESTABLE_DUDOSO,
        duracion: NaN,
        duracionDesde: 0,
        pulsado: null,
        pulsadoEn: -Infinity,
      };
    }

    function reponer(video, { silencio, velocidad }) {
      if (video.muted !== silencio) video.muted = silencio;
      if (velocidad !== null && video.playbackRate !== velocidad) video.playbackRate = velocidad;
    }

    // Deja el reproductor como estaba antes del anuncio. YouTube puede haber cambiado el
    // elemento <video> justo al terminar, y el nuevo hereda nuestro silencio.
    function terminar(video = null) {
      if (!anuncio) return;
      const terminado = anuncio;
      anuncio = null;
      reponer(terminado.video, terminado);
      if (video && video !== terminado.video) reponer(video, terminado);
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

    // «id» es el video que indica la página, o null fuera de ella.
    function revisar(reproductor, id = null) {
      const video = selectores.video(reproductor);
      if (!selectores.anuncioInterrumpe(reproductor)) {
        terminar(video);
        if (video && !selectores.hayAnuncio(reproductor)) anotar(video, id);
        return;
      }
      if (!video) return;

      if (!anuncio) empezar(video);
      anuncio.video = video;
      if (!mismaDuracion(video.duration, anuncio.duracion) && !Object.is(video.duration, anuncio.duracion)) {
        // Empieza otro anuncio, o se acaba de conocer la duración de este.
        if (conocida(anuncio.duracion)) {
          anuncio.pulsado = null;
          if (!mismaDuracion(anuncio.duracion, anuncio.duracionVideo)) anuncio.espera = ESTABLE_DUDOSO;
        }
        anuncio.duracionDesde = ahora();
      }
      anuncio.duracion = video.duration;
      if (!video.muted) video.muted = true;

      pulsar(reproductor);
      if (!anuncio) return;

      const adelantar = debeAdelantar({
        duracion: video.duration,
        posicion: video.currentTime,
        duracionVideo: anuncio.duracionVideo,
        msDuracion: ahora() - anuncio.duracionDesde,
        msPulsacion: ahora() - anuncio.pulsadoEn,
        espera: anuncio.espera,
      });
      if (adelantar && !video.seeking) video.currentTime = video.duration;
    }

    return { revisar, terminar: () => terminar(), enCurso: () => anuncio !== null };
  }

  globalThis.YTSkip ??= {};
  Object.assign(globalThis.YTSkip, { crearSaltoAnuncios, debeAdelantar });
})();
