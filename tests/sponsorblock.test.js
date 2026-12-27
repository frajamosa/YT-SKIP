import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import '../extension/src/sponsorblock.js';

const { consultarTramos, leerTramos, prefijoHash } = globalThis.YTSkip;
const ID = 'dQw4w9WgXcQ';
const tramo = (segment, otros = {}) => ({ segment, category: 'sponsor', actionType: 'skip', videoDuration: 60, UUID: 'x', ...otros });
const responder = (cuerpo, status = 200) => async () => new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status });

test('la consulta lleva solo 5 caracteres del hash y parámetros fijos', async () => {
  const pedidos = [];
  await consultarTramos(ID, { pedir: async (url, opciones) => { pedidos.push([url, opciones]); return new Response('[]'); } });
  const [[url, opciones]] = pedidos;
  const hash = createHash('sha256').update(ID).digest('hex');
  assert.equal(await prefijoHash(ID), hash.slice(0, 5));
  assert.equal(url, `https://sponsor.ajay.app/api/skipSegments/${hash.slice(0, 5)}?category=sponsor&actionType=skip&service=YouTube`);
  assert.ok(!url.includes(ID) && !url.includes(hash.slice(0, 6)));
  assert.deepEqual([opciones.credentials, opciones.referrerPolicy, opciones.body, opciones.headers], ['omit', 'no-referrer', undefined, undefined]);
});

test('elige en el navegador el video exacto entre los del mismo prefijo', async () => {
  const cuerpo = [
    { videoID: 'otrovideo_1', segments: [tramo([1, 2])] },
    { videoID: ID, segments: [tramo([10, 20])] },
  ];
  assert.deepEqual(await consultarTramos(ID, { pedir: responder(cuerpo) }), [{ inicio: 10, fin: 20, duracion: 60 }]);
  assert.deepEqual(await consultarTramos(ID, { pedir: responder(cuerpo.slice(0, 1)) }), []);
});

test('solo patrocinio y solo la acción de saltar', () => {
  const segments = [
    ...['selfpromo', 'intro', 'outro', 'interaction', 'preview', 'filler'].map((category) => tramo([1, 5], { category })),
    ...['mute', 'full', 'poi', 'chapter', undefined].map((actionType) => tramo([1, 5], { actionType })),
    tramo([10, 20]),
  ];
  assert.deepEqual(leerTramos([{ videoID: ID, segments }], ID), [{ inicio: 10, fin: 20, duracion: 60 }]);
});

test('respuesta mixta: ignora solo los tramos inválidos', () => {
  const segments = [
    null, 5, 'texto', {}, tramo(null), tramo([]), tramo([5]), tramo(['1', '5']), tramo([null, 5]),
    tramo([-1, 5]), tramo([5, 5]), tramo([9, 5]), tramo([0, 0]),
    tramo([10, 20], { videoDuration: 0 }), tramo([30, 40], { videoDuration: 'x' }),
  ];
  assert.deepEqual(leerTramos([null, 3, { videoID: ID }, { videoID: ID, segments }], ID), [
    { inicio: 10, fin: 20, duracion: 0 }, { inicio: 30, fin: 40, duracion: 0 },
  ]);
});

test('sin tramos o con el servicio fallando devuelve una lista vacía', async () => {
  const casos = {
    'sin tramos': responder('[]', 404),
    'error del servidor': responder('error', 500),
    'demasiadas consultas': responder('', 429),
    'no es JSON': responder('<html>'),
    'otra forma': responder({ error: true }),
    nulo: responder('null'),
    'sin conexión': async () => { throw new TypeError('Failed to fetch'); },
  };
  for (const [nombre, pedir] of Object.entries(casos)) {
    assert.deepEqual(await consultarTramos(ID, { pedir }), [], nombre);
  }
});

test('abandona la consulta al pasar el límite, también si se corta a mitad del cuerpo', async () => {
  const colgado = (url, { signal }) => new Promise((_, rechazar) => {
    signal.addEventListener('abort', () => rechazar(signal.reason));
  });
  const cuerpoColgado = async (url, { signal }) => new Response(new ReadableStream({
    start: (control) => signal.addEventListener('abort', () => control.error(signal.reason)),
  }));
  const vivo = setInterval(() => {}, 50);
  assert.deepEqual(await consultarTramos(ID, { pedir: colgado, limite: 30 }), []);
  assert.deepEqual(await consultarTramos(ID, { pedir: cuerpoColgado, limite: 30 }), []);
  clearInterval(vivo);
});

test('no consulta con un identificador que no es de un video', async () => {
  for (const id of [null, undefined, '', 'corto', 'dQw4w9WgXcQ1', '../../../..', 12345678901]) {
    assert.deepEqual(await consultarTramos(id, { pedir: () => assert.fail('no debe consultar') }), []);
  }
});
