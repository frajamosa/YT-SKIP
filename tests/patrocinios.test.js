import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/src/patrocinios.js';

const { crearSaltoPatrocinios, unirTramos } = globalThis.YTSkip;
const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';
const tramo = (inicio, fin, duracion = 0) => ({ inicio, fin, duracion });
const asentar = () => new Promise((listo) => setImmediate(listo));

function escena({ tramos = {}, consultar } = {}) {
  const e = { reloj: 1000, avisos: 0, consultas: [], saltos: [] };
  e.video = {
    duration: 60, paused: false, seeking: false, posicion: 0,
    get currentTime() { return this.posicion; },
    set currentTime(valor) { this.posicion = valor; e.saltos.push(valor); },
  };
  e.salto = crearSaltoPatrocinios({
    consultar: (id) => { e.consultas.push(id); return consultar ? consultar(id) : Promise.resolve(tramos[id] ?? []); },
    avisar: () => { e.avisos += 1; },
    ahora: () => e.reloj,
  });
  e.ver = async (id) => {
    e.salto.cambiarVideo(id, e.video);
    e.salto.contenidoNuevo(id);
    e.salto.pedirTramos();
    await asentar();
    e.en(0);
    e.en(0);
  };
  e.en = (posicion, hayAnuncio = false) => {
    e.reloj += 250;
    e.video.posicion = posicion;
    e.salto.revisar(e.video, hayAnuncio);
    return e.video.posicion;
  };
  return e;
}

test('salta el tramo marcado y avisa una vez', async () => {
  const e = escena({ tramos: { [A]: [tramo(10, 20)] } });
  await e.ver(A);
  assert.equal(e.en(9.9), 9.9);
  assert.equal(e.en(10.1), 20);
  assert.equal(e.en(20), 20);
  assert.deepEqual([e.saltos, e.avisos], [[20], 1]);
});

test('salta un tramo que empieza en 0 o al que se entra moviendo la posición', async () => {
  const e = escena({ tramos: { [A]: [tramo(0, 5), tramo(10, 20)] } });
  await e.ver(A);
  assert.deepEqual(e.saltos, [5]);
  assert.equal(e.en(15), 20);
});

test('une tramos superpuestos, contiguos, contenidos y desordenados', () => {
  const unir = (...t) => unirTramos(t.map(([i, f]) => tramo(i, f)), 60).map(({ inicio, fin }) => [inicio, fin]);
  assert.deepEqual(unir([10, 20], [15, 30]), [[10, 30]]);
  assert.deepEqual(unir([10, 20], [20, 30]), [[10, 30]]);
  assert.deepEqual(unir([10, 40], [15, 20]), [[10, 40]]);
  assert.deepEqual(unir([30, 40], [15, 25], [10, 20]), [[10, 25], [30, 40]]);
});

test('ignora tramos cuya duración anotada difiere en más de 2 segundos', () => {
  const quedan = (duracion) => unirTramos([tramo(10, 20, duracion)], 60).length;
  assert.deepEqual([0, 58, 62, 57.9, 62.1, 300].map(quedan), [1, 1, 1, 0, 0, 0]);
});

test('tramo que termina con el video o después: llega al final una sola vez', async () => {
  for (const fin of [60, 65]) {
    const e = escena({ tramos: { [A]: [tramo(50, fin)] } });
    await e.ver(A);
    e.en(51);
    e.en(60);
    e.en(60);
    assert.deepEqual(e.saltos, [60]);
  }
});

test('si la persona retrocede, el tramo se ve completo y los demás se saltan', async () => {
  const e = escena({ tramos: { [A]: [tramo(10, 20), tramo(15, 30), tramo(40, 50)] } });
  await e.ver(A);
  e.en(10);
  for (const t of [5, 10, 15, 25, 29.9, 12]) assert.equal(e.en(t), t);
  assert.equal(e.en(40), 50);
  // Repetir el mismo video sigue siendo la misma reproducción.
  e.salto.contenidoNuevo(A);
  assert.equal(e.en(12), 12);
});

test('volver a un video después de ver otro empieza una reproducción nueva', async () => {
  const e = escena({ tramos: { [A]: [tramo(10, 20)] } });
  await e.ver(A);
  e.en(10);
  await e.ver(B);
  assert.equal(e.en(10), 10);
  await e.ver(A);
  assert.equal(e.en(10), 20);
});

test('una respuesta atrasada no se aplica a otro video', async () => {
  const listos = {};
  const e = escena({ consultar: (id) => new Promise((listo) => { listos[id] = listo; }) });
  await e.ver(A);
  await e.ver(B);
  listos[A]([tramo(10, 20)]);
  await asentar();
  assert.equal(e.en(12), 12);
  listos[B]([tramo(30, 40)]);
  await asentar();
  assert.equal(e.en(12), 12);
  assert.equal(e.en(31), 40);
});

test('no aplica los tramos nuevos mientras el <video> muestra todavía el anterior', async () => {
  const e = escena({ tramos: { [B]: [tramo(10, 20)] } });
  await e.ver(A);
  e.salto.cambiarVideo(B, e.video);
  e.salto.pedirTramos();
  await asentar();
  assert.equal(e.en(12), 12);
  e.salto.contenidoNuevo(B);
  assert.equal(e.en(12), 20);
});

test('durante un anuncio no salta ni marca el tramo; después sí lo salta', async () => {
  const e = escena({ tramos: { [A]: [tramo(10, 20)] } });
  await e.ver(A);
  assert.equal(e.en(12, true), 12);
  // La marca de anuncio se va un instante antes que su contenido.
  e.video.duration = 15;
  assert.equal(e.en(12, false), 12);
  e.video.duration = 60;
  assert.equal(e.en(0), 0);
  assert.equal(e.en(12), 20);
  assert.equal(e.avisos, 1);
});

test('no interviene con el video detenido, buscando o sin duración', async () => {
  const e = escena({ tramos: { [A]: [tramo(10, 20)] } });
  await e.ver(A);
  e.video.paused = true;
  assert.equal(e.en(12), 12);
  e.video.paused = false;
  e.video.seeking = true;
  assert.equal(e.en(12), 12);
  e.video.seeking = false;
  e.video.duration = NaN;
  e.en(12);
  assert.equal(e.en(12), 12);
  e.salto.revisar(null, false);
});

test('consulta una vez por video y nunca sin video', async () => {
  const e = escena();
  e.salto.pedirTramos();
  await e.ver(A);
  e.salto.pedirTramos();
  await e.ver(B);
  assert.deepEqual(e.consultas, [A, B]);
});

test('si la consulta falla no hay saltos ni errores', async () => {
  for (const consultar of [() => { throw new Error('x'); }, () => Promise.reject(new Error('x')), async () => undefined]) {
    const e = escena({ consultar });
    await e.ver(A);
    assert.equal(e.en(12), 12);
  }
});

test('reproductor en miniatura: conserva los tramos del mismo video y los suelta si cambia', async () => {
  const e = escena({ tramos: { [A]: [tramo(10, 20), tramo(30, 40)] } });
  await e.ver(A);
  e.salto.cambiarVideo(null, e.video);
  assert.equal(e.en(12), 20);
  e.salto.contenidoNuevo(null);
  assert.equal(e.en(32), 32);
});
