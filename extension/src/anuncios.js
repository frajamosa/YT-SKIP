// Salto de anuncios: pulsa «Omitir» y, si el anuncio sigue, lo silencia y lo lleva al final.
(() => {
  // Tiempo que se le da a la pulsación antes de adelantar.
  const ESPERA_PULSACION = 300;
  // La duración debe mantenerse un tiempo antes de adelantar: la marca de anuncio y el
  // contenido del <video> no cambian en el mismo instante, y lo que aparece podría ser el
  // video elegido con la marca todavía puesta.
  const DURACION_ESTABLE = 400;
  // Sin una señal de que es un anuncio, puede ser el video elegido con la marca todavía
  // puesta: se espera a que ella dure más de lo que se demora en irse (hasta 1500 ms).
  const DURACION_SIN_SENAL = 2000;
  // Lo que lleva menos que esto antes de la marca puede ser ya el anuncio, no el video elegido.
  const CONFIRMAR_ELEGIDO = 500;
  // Volver a velocidad normal justo antes del anuncio es cosa del reproductor, no de la persona.
  const VELOCIDAD_ESTABLE = 100;
  const MARGEN_FINAL = 0.1;
  // Respaldo, por si igual se adelantó el video elegido. Un anuncio que llega al final deja su
  // lugar (YouTube tardó entre 0,5 y 1 s); si lo adelantado sigue ahí y nada indica que era un
  // anuncio, era el video elegido y vuelve a donde estaba.
  const ESPERA_RELEVO = 750;
  // Con el equipo exigido, el adelanto mismo demora: se cuenta además desde que llegó al final.
  const ESPERA_EN_FINAL = 500;
  // Lo que se sabe del video elegido depende de la dirección de la página. Si el contenido
  // cambió antes que ella, tras este tiempo sin marca se devuelve igual. También es lo más que
  // se espera a que termine el salto de un anuncio: en YouTube puede no terminar nunca.
  const RESPALDO = 2500;
  // Si la marca sigue mucho después de devolverlo, sí era un anuncio lento: se adelanta otra vez.
  const REINTENTO = 1250;

  const conocida = (duracion) => Number.isFinite(duracion) && duracion > 0;

  // YouTube precisa la duración sobre la marcha (se vio pasar de 1064 a 1064,101).
  const mismaDuracion = (una, otra) => Math.abs(una - otra) < 1;

  function debeAdelantar({ duracion, posicion, duracionVideo, msDuracion, msPulsacion, conSenal = true }) {
    return conocida(duracion)
      // Misma duración que el video elegido: todavía es ese video, no el anuncio.
      && !mismaDuracion(duracion, duracionVideo)
      && msDuracion >= (conSenal ? DURACION_ESTABLE : DURACION_SIN_SENAL)
      && msPulsacion >= ESPERA_PULSACION
      && posicion < duracion - MARGEN_FINAL;
  }

  function crearSaltoAnuncios({ selectores = globalThis.YTSkip.selectores, ahora = () => performance.now() } = {}) {
    // Lo que muestra el <video> cuando no hay anuncio, y lo que mostraba antes de eso.
    const sinElegido = { id: null, duracion: NaN, duracionDesde: 0, velocidad: null, velocidadAnterior: null, velocidadDesde: 0 };
    let visto = sinElegido;
    let previo = sinElegido;
    let anuncio = null;
    // Último adelanto, hasta que el <video> cambie de contenido.
    let adelanto = null;
    // Contenido que se ve con la marca puesta, para saber si la capa de anuncio es suya.
    let mostrado = null;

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

    // Id del video elegido si ya se vio su duración; null si todavía no se conoce.
    function elegidoConocido() {
      if (llegoElAnuncio()) return previo.id;
      return confirmado() ? visto.id : null;
    }

    function empezar(video) {
      anuncio = {
        video,
        silencio: video.muted,
        velocidad: velocidadElegida(),
        duracionVideo: (llegoElAnuncio() ? previo : visto).duracion,
        elegido: elegidoConocido(),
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

    const mismoContenido = (video, otro) => video === otro.video && video.currentSrc === otro.fuente
      && mismaDuracion(video.duration, otro.duracion);

    // La capa del anuncio aparece un instante después que él. Si ya estaba cuando llegó el
    // contenido, puede ser la del anuncio anterior y no asegura nada.
    function mirarCapa(reproductor, video) {
      if (!mostrado || !mismoContenido(video, mostrado)) {
        mostrado = {
          video, fuente: video.currentSrc, duracion: video.duration, sinCapa: false, suCapa: false,
          // Al abrir la página, el anuncio y su capa suelen estar antes que la extensión.
          capaAnterior: Boolean(mostrado?.capa),
        };
      }
      mostrado.capa = selectores.capaAnuncio(reproductor);
      if (!mostrado.capa) mostrado.sinCapa = true;
      else if (mostrado.sinCapa) mostrado.suCapa = true;
      if (adelanto && mostrado.suCapa) adelanto.conSuCapa = true;
    }

    const esAnuncio = () => adelanto.conSuCapa
      || (adelanto.otroQueElElegido && ahora() - adelanto.sinMarcaDesde < RESPALDO);

    const enElFinal = (video) => video.currentTime >= video.duration - MARGEN_FINAL;

    // Si ya se conoce el video elegido, lo que dura distinto es un anuncio.
    const otroQueElElegido = (id) => id !== null && anuncio.elegido === id;

    // Basta para adelantar: su capa, salvo que venga del contenido anterior.
    const haySenal = (id) => mostrado.suCapa || (mostrado.capa && !mostrado.capaAnterior) || otroQueElElegido(id);

    function adelantar(video, id) {
      adelanto = {
        video,
        fuente: video.currentSrc,
        duracion: video.duration,
        posicion: video.currentTime,
        enPausa: video.paused,
        en: ahora(),
        enFinalDesde: null,
        sinMarcaDesde: null,
        conSuCapa: mostrado.suCapa,
        otroQueElElegido: otroQueElElegido(id),
        conSenal: haySenal(id),
        reintento: Boolean(adelanto?.deshecho || adelanto?.reintento),
        deshecho: false,
        deshechoEn: null,
      };
      video.currentTime = video.duration;
    }

    // Con el equipo exigido, un anuncio tarda en llegar al final. Sin señal de que lo sea no se
    // espera a que termine el salto.
    const llego = (video) => enElFinal(video)
      && (!video.seeking || !adelanto.conSenal || ahora() - adelanto.en >= RESPALDO);

    const tardaElRelevo = () => adelanto.enFinalDesde !== null
      && ahora() - adelanto.enFinalDesde >= ESPERA_EN_FINAL && ahora() - adelanto.en >= ESPERA_RELEVO;

    function deshacerSiEraElElegido(reproductor, video, conMarca) {
      if (!adelanto || !video) return;
      if (!mismoContenido(video, adelanto)) {
        adelanto = null;
        return;
      }
      if (conMarca) adelanto.sinMarcaDesde = null;
      else adelanto.sinMarcaDesde ??= ahora();
      if (adelanto.deshecho) {
        // Se devolvió un anuncio y quedó corriendo sin la marca: no debe volver a oírse.
        if (!conMarca && esAnuncio()) {
          adelanto.deshecho = false;
          video.currentTime = video.duration;
        }
        return;
      }
      if (llego(video)) adelanto.enFinalDesde ??= ahora();
      else adelanto.enFinalDesde = null;
      // Con la marca puesta, a un anuncio que no se va le puede servir empezar de nuevo; sin
      // ella volvería a oírse.
      const seQueda = conMarca ? adelanto.reintento || selectores.capaAnuncio(reproductor) : esAnuncio();
      if (seQueda || !tardaElRelevo()) return;
      adelanto.deshecho = true;
      adelanto.deshechoEn = ahora();
      if (!conMarca) adelanto.otroQueElElegido = false;
      if (!enElFinal(video)) return;
      video.currentTime = adelanto.posicion;
      // Al llegar al final, el navegador lo dejó en pausa.
      if (!adelanto.enPausa && video.paused) video.play().catch(() => {});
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
      const conMarca = selectores.anuncioInterrumpe(reproductor);
      deshacerSiEraElElegido(reproductor, video, conMarca);
      if (!conMarca) {
        terminar(video);
        if (video && !selectores.hayAnuncio(reproductor)) anotar(video, id);
        return;
      }
      if (!video) return;

      if (!anuncio) empezar(video);
      anuncio.video = video;
      if (!mismaDuracion(video.duration, anuncio.duracion) && !Object.is(video.duration, anuncio.duracion)) {
        // Empieza otro anuncio, o se acaba de conocer la duración de este.
        if (conocida(anuncio.duracion)) anuncio.pulsado = null;
        anuncio.duracionDesde = ahora();
      }
      anuncio.duracion = video.duration;
      mirarCapa(reproductor, video);
      if (!video.muted) video.muted = true;

      pulsar(reproductor);
      if (!anuncio) return;

      if (adelanto?.deshecho && ahora() - adelanto.deshechoEn < REINTENTO) return;
      const corresponde = debeAdelantar({
        duracion: video.duration,
        posicion: video.currentTime,
        duracionVideo: anuncio.duracionVideo,
        msDuracion: ahora() - anuncio.duracionDesde,
        msPulsacion: ahora() - anuncio.pulsadoEn,
        conSenal: haySenal(id),
      });
      if (corresponde && !video.seeking) adelantar(video, id);
    }

    return {
      revisar,
      terminar: () => {
        adelanto = null;
        terminar();
      },
      enCurso: () => anuncio !== null || (adelanto !== null && !adelanto.deshecho),
    };
  }

  globalThis.YTSkip ??= {};
  Object.assign(globalThis.YTSkip, { crearSaltoAnuncios, debeAdelantar });
})();
