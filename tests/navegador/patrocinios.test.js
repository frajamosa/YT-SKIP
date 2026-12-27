import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { abrir, abrirVentana, borrarPerfil, crearPerfil, idExtension } from './navegador.js';
import { abrirYoutube, imitarYoutube } from './youtube.js';

const tramo = (inicio, fin, otros = {}) => ({
  segment: [inicio, fin], category: 'sponsor', actionType: 'skip', videoDuration: 0, locked: 0, votes: 0, UUID: 'x', description: '', ...otros,
});
const prefijo = (id) => createHash('sha256').update(id).digest('hex').slice(0, 5);

// Cada video imitado y lo que responde el servicio.
const VIDEOS = {
  normal_____: { tramos: [tramo(3, 20), tramo(30, 40, { category: 'intro' }), tramo(45, 50, { actionType: 'mute' })] },
  superpuesto: { tramos: [tramo(12, 30), tramo(3, 15)] },
  alfinal____: { tramos: [tramo(50, 65)] },
  conanuncio_: { tramos: [tramo(1, 14)] },
  otralargo__: { tramos: [tramo(3, 20, { videoDuration: 90 })] },
  sintramos__: { status: 404, cuerpo: '[]' },
  caido______: { status: 500, cuerpo: 'error' },
  invalido___: { cuerpo: '<html>' },
  rechazado__: { cortar: true },
  lento______: { tramos: [tramo(1, 50)], demora: 6000 },
  tardio_____: { tramos: [tramo(1, 50)], demora: 1500 },
  destino____: { tramos: [tramo(30, 40)] },
  pausado____: { tramos: [tramo(3, 20)] },
};
const porPrefijo = Object.fromEntries(Object.entries(VIDEOS).map(([id, v]) => [prefijo(id), { id, ...v }]));

async function sponsorblock(ruta, url) {
  const v = porPrefijo[url.pathname.split('/').at(-1)];
  if (v?.demora) await new Promise((listo) => setTimeout(listo, v.demora));
  if (!v || v.cortar) return ruta.abort().catch(() => {});
  return ruta.fulfill({
    status: v.status ?? 200,
    contentType: 'application/json',
    body: v.cuerpo ?? JSON.stringify([
      { videoID: 'ajeno______', segments: [tramo(0, 59)] },
      { videoID: v.id, segments: v.tramos },
    ]),
  }).catch(() => {});
}

test('salto de patrocinios con la extensión cargada', { timeout: 120000 }, async (t) => {
  const perfil = crearPerfil();
  const contexto = await abrir(perfil);
  const externas = await imitarYoutube(contexto, { sponsorblock });
  t.after(async () => {
    await contexto.close();
    borrarPerfil(perfil);
  });
  const ventana = await abrirVentana(contexto, await idExtension(contexto));
  await ventana.getByText('Activa', { exact: true }).waitFor();

  const casos = [];
  const caso = (nombre, cuerpo) => casos.push(() => t.test(nombre, async () => {
    const pagina = await abrirYoutube(contexto);
    const s = {
      pagina,
      ver: (id, opciones) => pagina.evaluate(([i, o]) => simulador.verVideo(i, o), [id, opciones]),
      estado: () => pagina.evaluate(() => simulador.estado()),
      ir: (posicion) => pagina.evaluate((p) => { simulador.video().currentTime = p; }, posicion),
      avisos: () => pagina.locator('[data-yt-skip="aviso"]').count(),
      // Espera a que la posición pase de «desde» y devuelve dónde quedó.
      pasa: async (desde) => {
        await pagina.waitForFunction((d) => simulador.video().currentTime >= d, desde, { timeout: 6000 });
        return (await s.estado()).posicion;
      },
      intacto: async (ms = 2500) => {
        const antes = await s.estado();
        await pagina.waitForTimeout(ms);
        const avance = (await s.estado()).posicion - antes.posicion;
        assert.ok(avance > 0 && avance < (ms / 1000) * antes.velocidad + 1, `avanzó ${avance} s`);
      },
      anuncioSeSalta: async () => {
        await pagina.evaluate(() => { simulador.mostrarAnuncios([{ duracion: 15 }]); });
        await pagina.waitForFunction(() => simulador.registro.some((r) => r.tipo === 'terminanAnuncios'), null, { timeout: 4000 });
      },
    };
    await cuerpo(s);
    assert.deepEqual(pagina.fallos, []);
    await pagina.close();
  }));

  caso('salta el tramo, avisa y al retroceder se ve completo', async (s) => {
    await s.ver('normal_____', { desde: 1 });
    await s.pagina.evaluate(() => { simulador.video().playbackRate = 1.5; });
    await s.pagina.locator('#busqueda').focus();
    const demora = await s.pagina.evaluate(async () => {
      const v = simulador.video();
      let entrada = null;
      while (v.currentTime < 20) {
        if (entrada === null && v.currentTime >= 3) entrada = performance.now();
        await new Promise((r) => setTimeout(r, 10));
      }
      return entrada === null ? 0 : performance.now() - entrada;
    });
    assert.ok(demora <= 1000, `tardó ${demora} ms`);

    const aviso = s.pagina.locator('[data-yt-skip="aviso"]');
    await aviso.waitFor();
    const caja = await aviso.boundingBox();
    const controles = await s.pagina.locator('.ytp-chrome-bottom').boundingBox();
    assert.ok(caja.y + caja.height < controles.y, 'no se cruza con los controles');
    assert.equal(await s.pagina.evaluate(() => document.activeElement.id), 'busqueda');
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.velocidad, e.enPausa], [false, 1.5, false]);

    await s.pagina.waitForTimeout(1900);
    assert.equal(await s.avisos(), 1);
    await s.pagina.waitForTimeout(1500);
    assert.equal(await s.avisos(), 0);

    await s.ir(5);
    await s.intacto();
    await s.ir(31);
    await s.intacto(1000);
    await s.ir(46);
    await s.intacto(1000);
    assert.equal(await s.avisos(), 0);
  });

  caso('tramos superpuestos: sigue desde el final del último', async (s) => {
    await s.ver('superpuesto', { desde: 2 });
    assert.ok(await s.pasa(15) >= 30);
  });

  caso('tramo al final: el video termina una sola vez', async (s) => {
    await s.ver('alfinal____', { desde: 49 });
    await s.pagina.waitForFunction(() => simulador.estado().termino, null, { timeout: 4000 });
    await s.pagina.waitForTimeout(1000);
    const finales = await s.pagina.evaluate(() => simulador.registro.filter((r) => r.tipo === 'ended').length);
    assert.equal(finales, 1);
  });

  caso('anuncio cuyo tiempo coincide con un tramo: es anuncio, y luego se salta el tramo', async (s) => {
    await s.ver('conanuncio_', { anuncios: [{ duracion: 15, demora: 500 }] });
    const fin = await s.pagina.evaluate(() => simulador.registro.find((r) => r.tipo === 'anuncioTerminado').como);
    assert.equal(fin, 'final');
    assert.ok(await s.pasa(14) < 20);
    assert.equal(await s.avisos(), 1);
    assert.equal((await s.estado()).silencio, false);
  });

  caso('duración anotada distinta: no se salta', async (s) => {
    await s.ver('otralargo__', { desde: 4 });
    await s.intacto();
  });

  for (const [id, nombre] of [
    ['sintramos__', 'video sin tramos'], ['caido______', 'servicio con error'],
    ['invalido___', 'respuesta inválida'], ['rechazado__', 'sin conexión'],
  ]) {
    caso(`${nombre}: el video queda como está y los anuncios se saltan`, async (s) => {
      await s.ver(id, { desde: 4 });
      await s.intacto(1500);
      await s.anuncioSeSalta();
    });
  }

  caso('respuesta después de 5 segundos: no se aplica', async (s) => {
    await s.ver('lento______', { desde: 2 });
    await s.intacto(7500);
    await s.anuncioSeSalta();
  });

  caso('respuesta atrasada de otro video: no se aplica', async (s) => {
    await s.ver('tardio_____', { desde: 2 });
    await s.ver('destino____', { desde: 2 });
    await s.intacto(2500);
    await s.ir(31);
    assert.ok(await s.pasa(40) < 45);
  });

  const correr = async () => {
    while (casos.length) await casos.shift()();
  };
  await Promise.all([correr(), correr(), correr(), correr()]);

  await t.test('en pausa no consulta ni salta; al reactivar consulta sin recargar', async () => {
    const control = ventana.getByRole('switch');
    const consultas = () => externas.filter((p) => p.url().includes(prefijo('pausado____'))).length;
    await control.click();
    const pagina = await abrirYoutube(contexto);
    await pagina.evaluate(() => simulador.verVideo('pausado____', { desde: 4 }));
    await pagina.waitForTimeout(2000);
    assert.equal(consultas(), 0);
    assert.ok((await pagina.evaluate(() => simulador.estado())).posicion < 10);
    await control.click();
    await pagina.waitForFunction(() => simulador.video().currentTime >= 20, null, { timeout: 3000 });
    assert.equal(consultas(), 1);
    // Pausar y reactivar no olvida lo ya saltado.
    await control.click();
    await control.click();
    await pagina.evaluate(() => { simulador.video().currentTime = 5; });
    await pagina.waitForTimeout(1500);
    assert.ok((await pagina.evaluate(() => simulador.estado())).posicion < 10);
    assert.equal(consultas(), 1);
    assert.deepEqual(pagina.fallos, []);
  });

  await t.test('las peticiones propias van solo a SponsorBlock y no identifican el video ni a la persona', async () => {
    assert.ok(externas.length > 0);
    const prefijos = new Set(Object.keys(VIDEOS).map(prefijo));
    for (const pedido of externas) {
      const url = new URL(pedido.url());
      assert.equal(url.origin, 'https://sponsor.ajay.app');
      assert.ok(prefijos.has(url.pathname.replace('/api/skipSegments/', '')), url.pathname);
      assert.equal(url.search, '?category=sponsor&actionType=skip&service=YouTube');
      const cabeceras = await pedido.allHeaders();
      assert.deepEqual([pedido.method(), pedido.postData(), cabeceras.cookie, cabeceras.referer], ['GET', null, undefined, undefined]);
    }
  });
});
