import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/src/selectores.js';
import '../extension/src/anuncios.js';

const { crearSaltoAnuncios, debeAdelantar, selectores } = globalThis.YTSkip;

class ClasesFalsas extends Set {
  contains(clase) { return this.has(clase); }
}

// Imita lo que se usa del DOM. El reloj avanza a mano, de a 100 ms por revisión.
function escena({ muted = false, velocidad = 1, duracionVideo = 200 } = {}) {
  const e = {
    id: 'aaaaaaaaaaa',
    reloj: 1000,
    adelantos: [],
    pulsaciones: [],
    video: {
      muted, playbackRate: velocidad, duration: duracionVideo, seeking: false, volume: 0.4,
      get currentTime() { return this.posicion; },
      set currentTime(valor) { this.posicion = valor; e.adelantos.push([e.reloj, valor]); },
      posicion: 50,
    },
    botones: [],
    clases: new ClasesFalsas(),
  };
  e.reproductor = {
    classList: e.clases,
    querySelector: (selector) => (selector.startsWith('video') ? e.video : e.capa ?? null),
    querySelectorAll: () => e.botones,
  };
  e.salto = crearSaltoAnuncios({ ahora: () => e.reloj });
  e.revisar = (veces = 1) => {
    for (let i = 0; i < veces; i += 1) {
      e.salto.revisar(e.reproductor, e.id);
      e.reloj += 100;
    }
  };
  e.anuncio = (duracion) => {
    e.clases.add('ad-showing').add('ad-interrupting');
    e.video.duration = duracion;
    e.video.posicion = 0;
  };
  e.finAnuncio = (duracion = duracionVideo) => {
    e.clases.clear();
    e.video.duration = duracion;
    e.video.posicion = 50;
  };
  e.boton = ({ visible = true, disabled = false, aria = null, alPulsar = () => {} } = {}) => {
    const boton = {
      visible, disabled, aria,
      getAttribute: (nombre) => (nombre === 'aria-disabled' ? boton.aria : null),
      checkVisibility: () => boton.visible,
      click: () => { e.pulsaciones.push(e.reloj); alPulsar(); },
    };
    e.botones = [boton];
    return boton;
  };
  e.revisar(5);
  return e;
}

test('pulsa el botón apenas está visible y habilitado', () => {
  const e = escena();
  e.anuncio(15);
  e.boton({ alPulsar: () => e.finAnuncio() });
  const inicio = e.reloj;
  e.revisar(10);
  assert.deepEqual(e.pulsaciones, [inicio]);
  assert.deepEqual(e.adelantos, []);
});

test('no pulsa un botón oculto o deshabilitado', () => {
  const e = escena();
  e.anuncio(NaN);
  const boton = e.boton({ visible: false });
  e.revisar(5);
  boton.visible = true;
  boton.disabled = true;
  e.revisar(5);
  boton.disabled = false;
  boton.aria = 'true';
  e.revisar(5);
  assert.equal(e.pulsaciones.length, 0);
  boton.aria = null;
  e.revisar(5);
  assert.equal(e.pulsaciones.length, 1);
});

test('si YouTube ignora la pulsación, adelanta el anuncio en menos de 1 segundo', () => {
  const e = escena();
  e.anuncio(15);
  e.boton();
  const inicio = e.reloj;
  e.revisar(10);
  assert.equal(e.pulsaciones.length, 1);
  assert.equal(e.video.muted, true);
  assert.equal(e.adelantos.length, 1);
  assert.equal(e.adelantos[0][1], 15);
  assert.ok(e.adelantos[0][0] - inicio < 1000);
});

test('anuncio sin botón: silencia y adelanta', () => {
  const e = escena();
  e.anuncio(15);
  const inicio = e.reloj;
  e.revisar(1);
  assert.equal(e.video.muted, true);
  e.revisar(9);
  assert.equal(e.video.currentTime, 15);
  assert.ok(e.adelantos[0][0] - inicio < 1000);
});

for (const desconocida of [NaN, Infinity, 0]) {
  test(`duración aún desconocida (${desconocida}): silencia y espera`, () => {
    const e = escena();
    e.anuncio(desconocida);
    e.revisar(20);
    assert.equal(e.video.muted, true);
    assert.deepEqual(e.adelantos, []);
    e.video.duration = 15;
    const inicio = e.reloj;
    e.revisar(10);
    assert.equal(e.video.currentTime, 15);
    assert.ok(e.adelantos[0][0] - inicio < 1000);
  });
}

test('varios anuncios seguidos: salta todos y restaura lo previo al primero', () => {
  const e = escena({ velocidad: 1.5 });
  e.anuncio(13.6);
  e.video.playbackRate = 1;
  e.revisar(5);
  e.anuncio(NaN);
  e.revisar(3);
  e.anuncio(15.1);
  e.boton();
  e.revisar(6);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [13.6, 15.1]);
  e.finAnuncio();
  e.revisar();
  assert.equal(e.video.muted, false);
  assert.equal(e.video.playbackRate, 1.5);
});

test('el mismo botón se vuelve a pulsar en el anuncio siguiente', () => {
  const e = escena();
  e.anuncio(13.6);
  e.boton();
  e.revisar(5);
  e.anuncio(15.1);
  e.revisar(5);
  assert.equal(e.pulsaciones.length, 2);
});

test('video sin anuncios: no cambia nada', () => {
  const e = escena({ velocidad: 1.25 });
  e.boton();
  e.revisar(50);
  assert.deepEqual([e.adelantos, e.pulsaciones], [[], []]);
  assert.deepEqual([e.video.muted, e.video.playbackRate, e.video.currentTime, e.video.volume], [false, 1.25, 50, 0.4]);
});

test('la persona ya tenía silencio: sigue silenciado', () => {
  const e = escena({ muted: true });
  e.anuncio(15);
  e.revisar(5);
  e.finAnuncio();
  e.revisar();
  assert.equal(e.video.muted, true);
});

test('nunca adelanta el video elegido, aunque la marca de anuncio llegue antes o se vaya después', () => {
  const e = escena({ duracionVideo: 200 });
  e.clases.add('ad-showing').add('ad-interrupting');
  e.revisar(20);
  assert.deepEqual(e.adelantos, []);
  e.anuncio(15);
  e.revisar(5);
  e.video.duration = 200;
  e.video.posicion = 50;
  e.revisar(20);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15]);
});

test('anuncio previo al video: no adelanta lo que recién reemplaza al anuncio', () => {
  const e = escena({ duracionVideo: NaN });
  e.anuncio(15);
  e.revisar(1);
  e.capa = {};
  e.revisar(4);
  e.capa = null;
  e.video.duration = 300;
  e.video.posicion = 0;
  e.revisar(1);
  e.finAnuncio(300);
  e.revisar(5);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15]);
  assert.equal(e.video.muted, false);
});

test('con la marca de anuncio que no interrumpe el video no interviene', () => {
  const e = escena();
  e.clases.add('ad-showing');
  e.revisar(20);
  assert.deepEqual([e.video.muted, e.adelantos], [false, []]);
});

test('ignora la velocidad que el reproductor pone justo antes del anuncio', () => {
  const e = escena({ velocidad: 1.5 });
  e.video.playbackRate = 1;
  e.salto.revisar(e.reproductor);
  e.reloj += 20;
  e.anuncio(15);
  e.revisar(5);
  e.finAnuncio();
  e.revisar();
  assert.equal(e.video.playbackRate, 1.5);
});

test('respeta la velocidad que la persona eligió justo antes del anuncio', () => {
  const e = escena();
  e.video.playbackRate = 1.5;
  e.salto.revisar(e.reproductor);
  e.reloj += 20;
  e.anuncio(15);
  e.video.playbackRate = 1;
  e.revisar(5);
  e.finAnuncio();
  e.revisar();
  assert.equal(e.video.playbackRate, 1.5);
});

test('vale lo previo aunque la persona lo cambie durante el anuncio', () => {
  for (const muted of [true, false]) {
    const e = escena({ muted, velocidad: 1.25 });
    e.anuncio(15);
    e.revisar(5);
    e.video.muted = !muted;
    e.video.playbackRate = 2;
    e.finAnuncio();
    e.revisar();
    assert.deepEqual([e.video.muted, e.video.playbackRate, e.video.volume], [muted, 1.25, 0.4]);
  }
});

test('al pausar durante un anuncio restaura silencio y velocidad', () => {
  for (const [muted, velocidad] of [[false, 1.5], [true, 1.25]]) {
    const e = escena({ muted, velocidad });
    e.anuncio(NaN);
    e.video.playbackRate = 1;
    e.revisar(3);
    assert.equal(e.video.muted, true);
    e.salto.terminar();
    assert.deepEqual([e.video.muted, e.video.playbackRate], [muted, velocidad]);
    assert.equal(e.salto.enCurso(), false);
  }
});

test('elementos ausentes: no lanza errores y restaura si desaparecen a mitad del anuncio', () => {
  const e = escena();
  e.salto.revisar(null);
  e.anuncio(15);
  e.revisar(1);
  const { video } = e;
  e.video = null;
  e.revisar(2);
  e.salto.revisar(null);
  assert.equal(video.muted, false);
  assert.equal(selectores.video(null), null);
  assert.equal(selectores.botonOmitir(null), null);
  assert.equal(selectores.reproductor({ getElementById: () => null }), null);
});

test('YouTube repone la posición: vuelve a adelantar', () => {
  const e = escena();
  e.anuncio(15);
  e.revisar(5);
  e.video.posicion = 3;
  e.revisar(2);
  assert.equal(e.video.currentTime, 15);
});

test('no insiste mientras un adelanto está en curso ni al llegar al final', () => {
  const base = { duracion: 15, posicion: 3, duracionVideo: 200, msDuracion: 500, msPulsacion: Infinity };
  assert.equal(debeAdelantar(base), true);
  assert.equal(debeAdelantar({ ...base, posicion: 14.95 }), false);
  const e = escena();
  e.anuncio(15);
  e.video.seeking = true;
  e.revisar(10);
  assert.deepEqual(e.adelantos, []);
});

// Correcciones M-01.

test('la marca sigue puesta 300 ms sobre el video elegido: queda intacto', () => {
  const casos = {
    'primer video de la página': (e) => e,
    'con otro video visto antes': (e) => { e.video.duration = 200; e.revisar(10); },
    'después de varios anuncios': (e) => { e.anuncio(12); e.revisar(8); },
  };
  for (const [nombre, preparar] of Object.entries(casos)) {
    const e = escena({ duracionVideo: NaN });
    preparar(e);
    e.anuncio(15);
    e.revisar(8);
    e.adelantos.length = 0;
    e.video.duration = 300;
    e.video.posicion = 0;
    e.revisar(4);
    e.finAnuncio(300);
    e.revisar(10);
    assert.deepEqual(e.adelantos, [], nombre);
    assert.equal(e.video.muted, false, nombre);
  }
});

test('el anuncio carga hasta 400 ms antes que su marca: igual se adelanta y repone lo previo', () => {
  for (const antes of [1, 4]) {
    const e = escena({ velocidad: 1.5 });
    e.revisar(5);
    e.video.duration = 15;
    e.video.posicion = 0;
    e.video.playbackRate = 1;
    e.revisar(antes);
    e.clases.add('ad-showing').add('ad-interrupting');
    const inicio = e.reloj;
    e.revisar(10);
    assert.deepEqual(e.adelantos.map(([, a]) => a), [15]);
    assert.ok(e.adelantos[0][0] - inicio < 1000);
    e.finAnuncio();
    e.revisar(10);
    assert.deepEqual([e.adelantos.length, e.video.muted, e.video.playbackRate], [1, false, 1.5]);
  }
});

test('el <video> se reemplaza al terminar el anuncio: el nuevo queda como antes del anuncio', () => {
  for (const muted of [false, true]) {
    const e = escena({ muted, velocidad: 1.5 });
    e.anuncio(15);
    e.video.playbackRate = 1;
    e.revisar(5);
    const anterior = e.video;
    e.video = { ...anterior, volume: 0.4 };
    e.finAnuncio();
    e.revisar();
    assert.deepEqual([e.video.muted, e.video.playbackRate], [muted, 1.5]);
    assert.equal(anterior.muted, muted);
  }
});

test('nunca toca el volumen: ni al pulsar «Omitir», ni al adelantar, ni al reponer', () => {
  const e = escena();
  const cambios = [];
  Object.defineProperty(e.video, 'volume', { get: () => 0.4, set: (valor) => cambios.push(valor) });
  e.anuncio(15);
  e.boton();
  e.revisar(10);
  e.finAnuncio();
  e.revisar();
  assert.equal(e.pulsaciones.length, 1);
  assert.deepEqual(cambios, []);
});

test('la marca llega con el video elegido recién en pantalla: queda intacto', () => {
  const casos = {
    'primer video de la página': escena({ duracionVideo: NaN }),
    'después de ver otro video': escena({ duracionVideo: 200 }),
  };
  for (const [nombre, e] of Object.entries(casos)) {
    e.revisar(5);
    e.id = 'bbbbbbbbbbb';
    e.video.duration = 300;
    e.video.posicion = 0;
    e.revisar(3);
    e.clases.add('ad-showing').add('ad-interrupting');
    e.revisar(20);
    assert.deepEqual(e.adelantos, [], nombre);
    e.anuncio(15);
    e.revisar(1);
    e.capa = {};
    e.revisar(7);
    assert.deepEqual(e.adelantos.map(([, a]) => a), [15], nombre);
  }
});

test('YouTube precisa la duración sobre la marcha: sigue siendo el mismo video', () => {
  const e = escena({ duracionVideo: 1064 });
  e.revisar(5);
  e.video.duration = 1064.101;
  e.revisar(1);
  e.clases.add('ad-showing').add('ad-interrupting');
  e.revisar(20);
  assert.deepEqual(e.adelantos, []);
});

test('YouTube precisa la duración del anuncio: no se pulsa dos veces ni se demora más', () => {
  const e = escena();
  e.revisar(5);
  e.anuncio(14);
  e.boton();
  const inicio = e.reloj;
  e.revisar(2);
  e.video.duration = 13.641;
  e.revisar(8);
  assert.equal(e.pulsaciones.length, 1);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [13.641]);
  assert.ok(e.adelantos[0][0] - inicio <= 400);
});

test('con otro video visto antes, el video elegido queda intacto aunque ningún anuncio llegue a cargar', () => {
  const casos = {
    'se omite antes de conocer la duración': (e) => {
      e.anuncio(NaN);
      e.boton();
      e.revisar(5);
      assert.equal(e.pulsaciones.length, 1);
    },
    'el anuncio nunca carga': (e) => { e.anuncio(NaN); e.revisar(3); },
    'el video elegido llega junto con la marca': (e) => { e.anuncio(300); },
  };
  for (const [nombre, preparar] of Object.entries(casos)) {
    const e = escena({ duracionVideo: 200 });
    e.revisar(5);
    e.id = 'bbbbbbbbbbb';
    preparar(e);
    e.video.duration = 300;
    e.video.posicion = 0;
    e.revisar(4);
    e.finAnuncio(300);
    e.revisar(10);
    assert.deepEqual(e.adelantos, [], nombre);
    assert.equal(e.video.muted, false, nombre);
  }
});

// Correcciones M-02.

// Agrega a la escena lo que hace falta para llegar al final y volver.
function conFinal(e) {
  e.video.paused = false;
  e.video.play = () => { e.video.paused = false; return Promise.resolve(); };
  e.alFinal = () => { if (e.video.posicion >= e.video.duration) e.video.paused = true; };
  e.avanzar = (veces) => { for (let i = 0; i < veces; i += 1) { e.revisar(); e.alFinal(); } };
  return e;
}

for (const marca of [500, 700, 1000, 1500]) {
  test(`la marca sigue ${marca} ms sobre el video elegido: no se mueve`, () => {
    const e = conFinal(escena({ duracionVideo: NaN }));
    e.anuncio(15);
    e.avanzar(6);
    e.adelantos.length = 0;
    e.video.duration = 300;
    e.video.posicion = 20;
    e.video.paused = false;
    e.avanzar(marca / 100);
    e.clases.clear();
    e.avanzar(30);
    assert.deepEqual(e.adelantos, []);
    assert.deepEqual([e.video.paused, e.video.muted, e.salto.enCurso()], [false, false, false]);
  });
}

for (const [marca, sinCompletar] of [[2500, false], [2500, true], [4000, false], [4000, true]]) {
  test(`la marca sigue ${marca} ms sobre el video elegido: vuelve en 1 segundo (${sinCompletar ? 'el salto no se completa' : 'el salto se completa'})`, () => {
    const e = conFinal(escena({ duracionVideo: NaN }));
    e.anuncio(15);
    e.avanzar(6);
    e.adelantos.length = 0;
    e.video.duration = 300;
    e.video.posicion = 20;
    e.video.paused = false;
    if (sinCompletar) Object.defineProperty(e.video, 'seeking', { get: () => e.video.posicion >= 300 });
    e.avanzar(marca / 100);
    e.clases.clear();
    e.avanzar(30);
    assert.deepEqual(e.adelantos.map(([, a]) => a), [300, 20]);
    assert.ok(e.adelantos[1][0] - e.adelantos[0][0] <= 1000);
    assert.deepEqual([e.video.paused, e.video.muted, e.salto.enCurso()], [false, false, false]);
  });
}

test('sin señal de anuncio: silencia de inmediato y adelanta entre 1,5 y 2,5 segundos', () => {
  const e = escena({ duracionVideo: NaN });
  e.anuncio(15);
  e.boton();
  const inicio = e.reloj;
  e.revisar(1);
  assert.deepEqual([e.video.muted, e.pulsaciones], [true, [inicio]]);
  e.revisar(24);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15]);
  const demora = e.adelantos[0][0] - inicio;
  assert.ok(demora > 1500 && demora <= 2500, `tardó ${demora} ms`);
});

test('la extensión llega cuando el anuncio y su capa ya están: se adelanta en 1 segundo', () => {
  const casos = {
    'al abrir la página': (e) => { e.salto = crearSaltoAnuncios({ ahora: () => e.reloj }); },
    'la página estuvo detenida mientras llegaban': (e) => { e.anuncio(NaN); e.revisar(2); },
  };
  for (const [nombre, preparar] of Object.entries(casos)) {
    const e = escena({ duracionVideo: NaN });
    preparar(e);
    e.anuncio(15);
    e.capa = {};
    const inicio = e.reloj;
    e.revisar(10);
    assert.deepEqual(e.adelantos.map(([, a]) => a), [15], nombre);
    assert.ok(e.adelantos[0][0] - inicio < 1000, nombre);
  }
});

test('el salto de un anuncio con señal no se completa nunca: igual se devuelve, más tarde', () => {
  const e = conFinal(escena());
  Object.defineProperty(e.video, 'seeking', { get: () => e.video.posicion >= e.video.duration });
  e.anuncio(15);
  e.avanzar(40);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15, 0]);
});

test('un anuncio que demora en dejar su lugar se vuelve a adelantar una sola vez', () => {
  const e = conFinal(escena());
  e.anuncio(15);
  e.avanzar(60);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15, 0, 15]);
});

test('el anuncio deja su lugar después de la marca: no se devuelve', () => {
  const e = conFinal(escena());
  e.anuncio(15);
  e.avanzar(6);
  e.clases.clear();
  e.avanzar(1);
  e.finAnuncio();
  e.avanzar(20);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15]);
});

test('dos anuncios de igual duración, sin pausa entre ellos: se adelantan ambos', () => {
  const e = conFinal(escena());
  e.anuncio(15);
  e.video.currentSrc = 'uno';
  e.avanzar(9);
  e.anuncio(15);
  e.video.currentSrc = 'dos';
  e.avanzar(7);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15, 15]);
});

test('lo que estaba en pausa se devuelve en pausa', () => {
  const e = conFinal(escena({ duracionVideo: NaN }));
  e.anuncio(300);
  e.video.paused = true;
  e.revisar(30);
  assert.deepEqual([e.adelantos.map(([, a]) => a), e.video.paused], [[300, 0], true]);
});

test('equipo lento: el anuncio tarda en llegar al final y no se devuelve', () => {
  const e = conFinal(escena());
  e.anuncio(15);
  e.avanzar(5);
  e.video.seeking = true;
  e.avanzar(15);
  e.video.seeking = false;
  e.avanzar(4);
  e.finAnuncio();
  e.avanzar(10);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15]);
});

test('con la capa de anuncio en pantalla no se devuelve; al irse la marca, sí', () => {
  const e = conFinal(escena({ duracionVideo: NaN }));
  e.capa = {};
  e.anuncio(300);
  e.avanzar(40);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [300]);
  e.clases.clear();
  e.avanzar(5);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [300, 0]);
});

test('la marca se va y el anuncio sigue cargado: no vuelve a empezar', () => {
  const casos = {
    'anuncio intermedio': () => conFinal(escena()),
    'anuncio previo, con su capa': () => conFinal(escena({ duracionVideo: NaN })),
  };
  for (const [nombre, preparar] of Object.entries(casos)) {
    const e = preparar();
    e.anuncio(15);
    e.avanzar(2);
    if (nombre.includes('capa')) e.capa = {};
    e.avanzar(5);
    e.clases.clear();
    e.avanzar(20);
    assert.deepEqual(e.adelantos.map(([, a]) => a), [15], nombre);
  }
});

test('la capa del anuncio queda pegada sobre el video elegido: no se mueve, y si la marca pasa de 2 s, vuelve', () => {
  for (const [marca, esperado] of [[700, []], [2200, [300, 20]]]) {
    const e = conFinal(escena({ duracionVideo: NaN }));
    e.anuncio(15);
    e.avanzar(1);
    e.capa = {};
    e.avanzar(5);
    e.adelantos.length = 0;
    e.video.duration = 300;
    e.video.posicion = 20;
    e.video.paused = false;
    e.avanzar(marca / 100);
    e.clases.clear();
    e.avanzar(20);
    assert.deepEqual(e.adelantos.map(([, a]) => a), esperado);
    if (esperado.length) assert.ok(e.adelantos[1][0] - e.adelantos[0][0] <= 1000);
  }
});

test('después de un anuncio devuelto, otro de igual duración se adelanta sin esperar', () => {
  const e = conFinal(escena());
  e.video.currentSrc = 'uno';
  e.anuncio(15);
  e.avanzar(14);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15, 0]);
  e.video.currentSrc = 'dos';
  e.video.posicion = 0;
  const inicio = e.reloj;
  e.avanzar(8);
  assert.ok(e.adelantos.length === 3 && e.adelantos[2][0] - inicio <= 500);
});

test('la marca se va mientras un anuncio devuelto corre de nuevo: vuelve a su final', () => {
  const e = conFinal(escena());
  e.anuncio(15);
  e.avanzar(15);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15, 0]);
  e.clases.clear();
  e.avanzar(20);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [15, 0, 15]);
});

test('el contenido cambia antes que la dirección: el video elegido no se queda en su final', () => {
  const e = conFinal(escena());
  e.anuncio(15);
  e.avanzar(6);
  e.adelantos.length = 0;
  e.video.duration = 300;
  e.video.posicion = 20;
  e.video.paused = false;
  e.avanzar(7);
  e.clases.clear();
  e.avanzar(60);
  assert.deepEqual(e.adelantos.map(([, a]) => a), [300, 20]);
  assert.equal(e.video.paused, false);
});
