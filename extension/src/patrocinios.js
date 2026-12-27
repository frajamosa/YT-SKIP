// Salto de patrocinios: lleva la reproducción al final de cada tramo, una sola vez.
(() => {
  // Diferencia máxima entre la duración anotada con el tramo y la del video.
  const MARGEN_DURACION = 2;
  // El video debe llevar este tiempo en pantalla: al terminar un anuncio, la marca y el
  // contenido del <video> no cambian en el mismo instante.
  const VIDEO_ESTABLE = 200;

  // Une los tramos que se superponen o se tocan, y descarta los de otra versión del video.
  function unirTramos(tramos, duracionVideo) {
    const unidos = [];
    const vigentes = tramos
      .filter(({ duracion }) => !(duracion > 0 && Math.abs(duracion - duracionVideo) > MARGEN_DURACION))
      .sort((a, b) => a.inicio - b.inicio);
    for (const { inicio, fin } of vigentes) {
      const ultimo = unidos.at(-1);
      if (ultimo && inicio <= ultimo.fin) ultimo.fin = Math.max(ultimo.fin, fin);
      else unidos.push({ inicio, fin });
    }
    return unidos;
  }

  const contiene = ({ inicio, fin }, posicion) => posicion >= inicio && posicion < fin;

  function crearSaltoPatrocinios({ consultar, avisar, ahora = () => performance.now() }) {
    const sinVideo = () => ({ id: null, tramos: null, consultado: false, saltados: [], anterior: null });
    let actual = sinVideo();
    let primera = true;
    let duracion = NaN;
    let duracionDesde = 0;

    // Registra qué video indica la página. Al cambiar de video, la dirección cambia antes
    // que el contenido: hasta que este cambie, el <video> sigue mostrando el anterior.
    function cambiarVideo(id, video) {
      if (id && id !== actual.id) {
        actual = { ...sinVideo(), id, anterior: primera ? null : video };
      }
      primera = false;
    }

    // El <video> empezó a cargar otro contenido.
    function contenidoNuevo(idPagina) {
      actual.anterior = null;
      // Fuera de la página del video (reproductor en miniatura) no se sabe cuál es el nuevo.
      if (!idPagina) actual = sinVideo();
    }

    async function pedirTramos() {
      if (!actual.id || actual.consultado) return;
      const pedido = actual;
      pedido.consultado = true;
      try {
        pedido.tramos = await consultar(pedido.id);
      } catch {
        // Sin tramos, el video queda como está.
      }
    }

    function revisar(video, hayAnuncio) {
      if (!video || hayAnuncio) {
        duracion = NaN;
        return;
      }
      if (!Object.is(video.duration, duracion)) {
        duracion = video.duration;
        duracionDesde = ahora();
      }
      if (!Number.isFinite(duracion) || ahora() - duracionDesde < VIDEO_ESTABLE) return;
      if (actual.anterior === video || !actual.tramos?.length || video.paused || video.seeking) return;

      const posicion = video.currentTime;
      if (actual.saltados.some((tramo) => contiene(tramo, posicion))) return;
      const tramo = unirTramos(actual.tramos, duracion).find((t) => contiene(t, posicion));
      if (!tramo) return;
      actual.saltados.push(tramo);
      video.currentTime = Math.min(tramo.fin, duracion);
      avisar();
    }

    return { cambiarVideo, contenidoNuevo, pedirTramos, revisar };
  }

  globalThis.YTSkip ??= {};
  Object.assign(globalThis.YTSkip, { crearSaltoPatrocinios, unirTramos });
})();
