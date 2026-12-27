// Imita los estados del reproductor de YouTube que se observaron en la página real:
// un solo <video> para anuncio y video elegido, dos clases mientras hay anuncio, botón
// que existe oculto antes de poder usarse y duración desconocida entre un anuncio y otro.
// El medio es un WAV en silencio generado aquí mismo: no se usa material ajeno.
(() => {
  const registro = [];
  const anotar = (tipo, datos = {}) => registro.push({ tipo, ms: performance.now(), ...datos });
  const esperar = (ms) => new Promise((listo) => setTimeout(listo, ms));

  window.erroresPagina = [];
  window.addEventListener('error', (e) => window.erroresPagina.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => window.erroresPagina.push(String(e.reason)));

  function medio(segundos) {
    const muestras = 8000;
    const largo = Math.round(segundos * muestras);
    const bytes = new Uint8Array(44 + largo).fill(128);
    const vista = new DataView(bytes.buffer);
    const texto = (donde, valor) => [...valor].forEach((c, i) => vista.setUint8(donde + i, c.charCodeAt(0)));
    texto(0, 'RIFF'); vista.setUint32(4, 36 + largo, true); texto(8, 'WAVEfmt ');
    vista.setUint32(16, 16, true); vista.setUint16(20, 1, true); vista.setUint16(22, 1, true);
    vista.setUint32(24, muestras, true); vista.setUint32(28, muestras, true);
    vista.setUint16(32, 1, true); vista.setUint16(34, 8, true);
    texto(36, 'data'); vista.setUint32(40, largo, true);
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  }

  // YouTube mostró la capa entre 100 y 500 ms después de conocerse la duración del anuncio.
  const CAPA_TRAS = 150;

  const reproductor = () => document.getElementById('movie_player');
  const video = () => document.querySelector('#movie_player video');
  let actual = { id: null, duracion: 0 };

  function crearVideo() {
    const nuevo = document.createElement('video');
    nuevo.className = 'video-stream html5-main-video';
    for (const evento of ['ended', 'seeking', 'volumechange', 'ratechange']) {
      nuevo.addEventListener(evento, () => anotar(evento, {
        posicion: nuevo.currentTime, duracion: nuevo.duration, silencio: nuevo.muted, velocidad: nuevo.playbackRate,
      }));
    }
    return nuevo;
  }

  function crearReproductor() {
    reproductor()?.remove();
    const nuevo = document.createElement('div');
    nuevo.id = 'movie_player';
    nuevo.className = 'html5-video-player';
    const controles = document.createElement('div');
    controles.className = 'ytp-chrome-bottom';
    const boton = document.createElement('button');
    boton.id = 'reproducir';
    boton.textContent = 'Pausa';
    controles.append(boton);
    nuevo.append(crearVideo(), controles);
    document.getElementById('contenedor').append(nuevo);
  }

  function reemplazarVideo() {
    const anterior = video();
    const nuevo = crearVideo();
    nuevo.muted = anterior.muted;
    nuevo.playbackRate = anterior.playbackRate;
    anterior.pause();
    anterior.replaceWith(nuevo);
  }

  async function poner(segundos, desde = 0) {
    const v = video();
    const velocidad = v.playbackRate;
    v.src = medio(segundos);
    await new Promise((listo) => v.addEventListener('loadedmetadata', listo, { once: true }));
    v.playbackRate = velocidad;
    if (desde) v.currentTime = desde;
    await v.play().catch(() => {});
  }

  // Como YouTube, carga el video por partes: solo están los primeros segundos desde «desde». Al
  // llevarlo a su final, esos datos nunca llegan: «seeking» queda en true, no hay «seeked» ni
  // «ended» y, si en «limite» ms nadie lo saca de ahí, pasa a otro video.
  async function ponerPorPartes(segundos, desde, limite) {
    const v = video();
    const fuente = new MediaSource();
    v.src = URL.createObjectURL(fuente);
    await new Promise((listo) => fuente.addEventListener('sourceopen', listo, { once: true }));
    const partes = fuente.addSourceBuffer('audio/mpeg');
    // MP3 en silencio: cuadros de 417 bytes y 26 ms con solo su cabecera.
    const cuadros = new Uint8Array(417 * 400);
    for (let n = 0; n < cuadros.length; n += 417) cuadros.set([0xff, 0xfb, 0x90, 0x00], n);
    partes.timestampOffset = desde;
    partes.appendBuffer(cuadros);
    await new Promise((listo) => partes.addEventListener('updateend', listo, { once: true }));
    fuente.duration = segundos;
    if (desde) v.currentTime = desde;
    let pasar = null;
    v.addEventListener('seeking', () => {
      clearTimeout(pasar);
      if (v.currentTime < v.duration - 1) return;
      pasar = setTimeout(() => {
        anotar('otroVideo');
        poner(90);
      }, limite);
    });
    v.addEventListener('seeked', () => anotar('seeked', { posicion: v.currentTime, duracion: v.duration }));
    await v.play().catch(() => {});
  }

  // Como en YouTube, la URL cambia unos 300 ms antes que el contenido del <video>.
  async function verVideo(id, { duracion = 60, desde = 0, anuncios = [], historial = true, ...opciones } = {}) {
    if (historial) history.pushState({}, '', `/watch?v=${id}`);
    if (!reproductor()) crearReproductor();
    await esperar(300);
    actual = { id, duracion };
    if (anuncios.length) {
      await mostrarAnuncios(anuncios, { volver: desde, ...opciones });
    } else {
      await poner(duracion, desde);
    }
    document.dispatchEvent(new CustomEvent('yt-navigate-finish'));
  }

  function ponerBoton({ boton, idioma, ignoraPulsacion, inhabilitado }, omitir) {
    if (boton === undefined) return;
    const b = document.createElement('button');
    b.className = 'ytp-skip-ad-button';
    b.textContent = { en: 'Skip', ja: 'スキップ' }[idioma] ?? 'Omitir';
    if (inhabilitado) b.disabled = true;
    else b.style.display = 'none';
    b.addEventListener('click', () => {
      anotar('pulsacion');
      if (!ignoraPulsacion) omitir();
    });
    reproductor().append(b);
    setTimeout(() => {
      b.disabled = false;
      b.style.display = '';
      anotar('botonListo');
    }, boton);
  }

  // Cada anuncio: { duracion, boton: ms hasta que se puede usar, ignoraPulsacion,
  // inhabilitado, idioma, demora: ms con duración desconocida, permanece: ms que sigue en su
  // final con la marca puesta, finales: veces que debe llegar al final, capaTras: ms que tarda en
  // aparecer la capa que YouTube pone sobre los anuncios, capa: true si aparece de inmediato y
  // false si no aparece, tarjeta: ms que, ya cortado el anuncio, queda la tarjeta del anunciante:
  // sin video y con un botón que no reacciona a la pulsación por código }.
  // Termina cuando el <video> llega al final o se pulsa «Omitir».
  // marcaAntes / marcaDespues: ms que la marca de anuncio llega después de la fuente del
  // primer anuncio, o se queda puesta sobre el video elegido.
  // hueco: ms entre que se va la marca y llega el video elegido, con el anuncio aún cargado.
  // reemplazar: al terminar, YouTube pone otro <video> que hereda el silencio.
  // saltoSinFin: el video elegido carga por partes y su salto al final nunca se completa; son
  // los ms que se queda ahí antes de pasar a otro video.
  async function mostrarAnuncios(anuncios, {
    volver = video().currentTime, marcaAntes = 0, marcaDespues = 0, hueco = 0, reemplazar = false, saltoSinFin = 0,
  } = {}) {
    const velocidad = video().playbackRate;
    const marcar = () => {
      reproductor().classList.add('ad-created', 'ad-showing', 'ad-interrupting');
      anotar('empiezanAnuncios');
    };
    if (marcaAntes) setTimeout(marcar, marcaAntes);
    else marcar();
    // La marca llega un instante antes que el anuncio.
    await esperar(30);
    for (const anuncio of anuncios) {
      const v = video();
      v.removeAttribute('src');
      v.load();
      v.playbackRate = 1;
      anotar('anuncio', { duracion: anuncio.duracion });
      if (anuncio.demora) await esperar(anuncio.demora);
      let fin;
      const terminado = new Promise((listo) => { fin = listo; });
      ponerBoton(anuncio, () => fin('omitido'));
      await poner(anuncio.duracion);
      anotar('duracionConocida', { duracion: anuncio.duracion });
      const capa = document.createElement('div');
      capa.className = 'ytp-ad-player-overlay-layout';
      let sigue = true;
      if (anuncio.capa) reproductor().append(capa);
      else if (anuncio.capa !== false) {
        setTimeout(() => { if (sigue) reproductor()?.append(capa); }, anuncio.capaTras ?? CAPA_TRAS);
      }
      let faltan = anuncio.finales ?? 1;
      const alFinal = () => {
        faltan -= 1;
        if (faltan === 0) setTimeout(() => fin('final'), anuncio.permanece ?? 0);
      };
      v.addEventListener('ended', alFinal);
      anotar('anuncioTerminado', { como: await terminado, silencio: v.muted });
      v.removeEventListener('ended', alFinal);
      if (hueco) {
        await esperar(300);
        reproductor().classList.remove('ad-showing', 'ad-interrupting');
        await esperar(hueco);
      }
      sigue = false;
      capa.remove();
      reproductor()?.querySelector('.ytp-skip-ad-button')?.remove();
      if (anuncio.tarjeta) {
        v.removeAttribute('src');
        v.load();
        ponerBoton({ boton: 0, ignoraPulsacion: true });
        await esperar(anuncio.tarjeta);
        anotar('tarjetaTerminada', { silencio: v.muted });
        reproductor()?.querySelector('.ytp-skip-ad-button')?.remove();
      }
    }
    if (!reproductor()) return;
    if (reemplazar) reemplazarVideo();
    if (saltoSinFin) await ponerPorPartes(actual.duracion, volver, saltoSinFin);
    else await poner(actual.duracion, volver);
    video().playbackRate = velocidad;
    if (marcaDespues) await esperar(marcaDespues);
    reproductor().classList.remove('ad-showing', 'ad-interrupting');
    anotar('terminanAnuncios');
  }

  window.simulador = {
    registro, video, reproductor, crearReproductor, reemplazarVideo, verVideo, mostrarAnuncios,
    estado: () => {
      const v = video();
      return {
        silencio: v.muted, velocidad: v.playbackRate, volumen: v.volume, posicion: v.currentTime,
        duracion: v.duration, enPausa: v.paused, termino: v.ended,
        anuncio: reproductor().classList.contains('ad-showing'),
      };
    },
  };
})();
