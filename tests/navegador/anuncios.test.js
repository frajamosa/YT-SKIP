import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, abrirVentana, borrarPerfil, crearPerfil, idExtension } from './navegador.js';
import { abrirYoutube, imitarYoutube } from './youtube.js';

const ID_A = 'aaaaaaaaaaa';
const ID_B = 'bbbbbbbbbbb';

test('salto de anuncios con la extensión cargada', { timeout: 120000 }, async (t) => {
  const perfil = crearPerfil();
  const contexto = await abrir(perfil);
  await imitarYoutube(contexto);
  t.after(async () => {
    await contexto.close();
    borrarPerfil(perfil);
  });
  const ventana = await abrirVentana(contexto, await idExtension(contexto));
  await ventana.getByText('Activa', { exact: true }).waitFor();

  // Cada caso usa su pestaña: corren de a cuatro, para medir tiempos sin sobrecargar el equipo.
  const casos = [];
  const caso = (nombre, cuerpo, ruta) => casos.push(() => t.test(nombre, async () => {
    const pagina = await abrirYoutube(contexto, ruta);
    const sim = {
      pagina,
      ver: (id, opciones) => pagina.evaluate(([i, o]) => simulador.verVideo(i, o), [id, opciones]),
      ajustar: (valores) => pagina.evaluate((v) => Object.assign(simulador.video(), v), valores),
      empezar: (anuncios, opciones) => pagina.evaluate(([a, o]) => { simulador.mostrarAnuncios(a, o); }, [anuncios, opciones]),
      terminar: () => pagina.waitForFunction(() => simulador.registro.at(-1)?.tipo
        && simulador.registro.some((r) => r.tipo === 'terminanAnuncios'), null, { timeout: 8000 }),
      estado: () => pagina.evaluate(() => simulador.estado()),
      registro: (tipo) => pagina.evaluate((x) => simulador.registro.filter((r) => r.tipo === x), tipo),
    };
    await cuerpo(sim);
    assert.deepEqual(pagina.fallos, []);
    await pagina.close();
  }));

  const menosDeUnSegundo = (desde, hasta) => {
    assert.equal(desde.length, hasta.length);
    desde.forEach((d, i) => {
      const demora = hasta[i].ms - d.ms;
      assert.ok(demora >= 0 && demora <= 1000, `tardó ${Math.round(demora)} ms`);
    });
  };

  for (const idioma of ['es', 'en', 'ja']) {
    caso(`pulsa «Omitir» apenas se puede usar (${idioma})`, async (s) => {
      await s.ver(ID_A);
      // Sin duración conocida solo queda el botón.
      await s.empezar([{ duracion: 15, demora: 1500, boton: 0, idioma }]);
      await s.terminar();
      const listo = await s.registro('botonListo');
      menosDeUnSegundo(listo, await s.registro('pulsacion'));
      assert.equal((await s.registro('anuncioTerminado'))[0].como, 'omitido');
    });
  }

  caso('YouTube ignora la pulsación: silencia y adelanta', async (s) => {
    await s.ver(ID_A);
    await s.empezar([{ duracion: 15, boton: 0, ignoraPulsacion: true }]);
    await s.terminar();
    assert.equal((await s.registro('pulsacion')).length, 1);
    const [fin] = await s.registro('anuncioTerminado');
    assert.deepEqual([fin.como, fin.silencio], ['final', true]);
    menosDeUnSegundo(await s.registro('duracionConocida'), [fin]);
  });

  caso('anuncio sin botón: vuelve el video con sonido, volumen, velocidad y posición', async (s) => {
    await s.ver(ID_A, { desde: 20 });
    await s.ajustar({ playbackRate: 1.5, volume: 0.4 });
    await s.empezar([{ duracion: 15 }]);
    await s.terminar();
    menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
    await s.pagina.waitForTimeout(700);
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.velocidad, e.volumen, e.enPausa], [false, 1.5, 0.4, false]);
    assert.ok(e.posicion >= 20 && e.posicion < 25, `posición ${e.posicion}`);
  });

  caso('duración desconocida: silencia, espera y adelanta', async (s) => {
    await s.ver(ID_A);
    await s.empezar([{ duracion: 15, demora: 1500 }]);
    await s.pagina.waitForTimeout(1000);
    assert.equal((await s.estado()).silencio, true);
    await s.terminar();
    menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
  });

  caso('dos anuncios seguidos: salta ambos y recuerda lo previo al primero', async (s) => {
    await s.ver(ID_A);
    await s.ajustar({ playbackRate: 1.5 });
    await s.empezar([{ duracion: 13.6 }, { duracion: 15.1, demora: 300, boton: 0, ignoraPulsacion: true }]);
    await s.terminar();
    menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
    await s.pagina.waitForTimeout(700);
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.velocidad], [false, 1.5]);
  });

  caso('la persona ya tenía silencio', async (s) => {
    await s.ver(ID_A);
    await s.ajustar({ muted: true });
    await s.empezar([{ duracion: 15 }]);
    await s.terminar();
    await s.pagina.waitForTimeout(700);
    assert.equal((await s.estado()).silencio, true);
  });

  caso('video sin anuncios: no cambia nada', async (s) => {
    await s.ver(ID_A, { desde: 5 });
    await s.ajustar({ playbackRate: 1.25 });
    const antes = await s.pagina.evaluate(() => simulador.registro.length);
    await s.pagina.waitForTimeout(3000);
    const despues = await s.pagina.evaluate((n) => simulador.registro.slice(n).filter((r) => r.tipo !== 'ratechange'), antes);
    assert.deepEqual(despues, []);
    assert.equal((await s.estado()).velocidad, 1.25);
  });

  caso('cambio de video sin recargar, desde la portada y reemplazando el <video>', async (s) => {
    await s.ver(ID_A, { anuncios: [{ duracion: 12 }] });
    await s.pagina.evaluate(() => { simulador.registro.length = 0; simulador.reemplazarVideo(); });
    await s.ver(ID_B, { duracion: 80, anuncios: [{ duracion: 15 }] });
    menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
    await s.pagina.waitForTimeout(300);
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.duracion, e.anuncio], [false, 80, false]);
    assert.ok(e.posicion < 5);
  });

  for (const [nombre, previo] of [['primer video de la página', false], ['con otro video visto antes', true]]) {
    caso(`la marca sigue 300 ms sobre el video elegido: queda intacto (${nombre})`, async (s) => {
      if (previo) {
        await s.ver(ID_B, { duracion: 80 });
        await s.pagina.waitForTimeout(700);
      }
      await s.ver(ID_A, { anuncios: [{ duracion: 15 }], marcaDespues: 300 });
      await s.pagina.waitForTimeout(500);
      const e = await s.estado();
      assert.deepEqual([e.silencio, e.duracion, e.termino], [false, 60, false]);
      assert.ok(e.posicion < 5, `posición ${e.posicion}`);
    });
  }

  // M-02: la marca se demora más de lo que se espera antes de adelantar.
  const demorada = {
    'primer video de la página': { anuncios: [{ duracion: 15 }] },
    'con otro video visto antes': { previo: true, anuncios: [{ duracion: 15 }] },
    'después de dos anuncios': { anuncios: [{ duracion: 13 }, { duracion: 15 }] },
    'anuncio omitido': { previo: true, anuncios: [{ duracion: 15, demora: 600, boton: 100 }] },
  };
  for (const [nombre, { previo, anuncios }] of Object.entries(demorada)) {
    for (const marcaDespues of [500, 1000, 1500]) {
      caso(`la marca sigue ${marcaDespues} ms sobre el video elegido: no queda en su final (${nombre})`, async (s) => {
        if (previo) {
          await s.ver(ID_B, { duracion: 80 });
          await s.pagina.waitForTimeout(700);
        }
        await s.ver(ID_A, { desde: 20, anuncios, marcaDespues });
        await s.pagina.waitForTimeout(700);
        const e = await s.estado();
        assert.deepEqual([e.silencio, e.duracion, e.termino, e.enPausa], [false, 60, false, false]);
        assert.ok(e.posicion >= 20 && e.posicion < 25, `posición ${e.posicion}`);
        const saltos = (await s.registro('seeking')).filter((r) => r.duracion === 60);
        const ida = saltos.findIndex((r) => r.posicion > 59);
        if (ida >= 0) menosDeUnSegundo([saltos[ida]], [saltos[ida + 1]]);
        if (anuncios.length > 1) {
          menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
        }
      });
    }
  }

  for (const marcaAntes of [50, 400]) {
    caso(`el anuncio carga ${marcaAntes} ms antes que su marca: igual se adelanta`, async (s) => {
      await s.ver(ID_A);
      await s.pagina.waitForTimeout(700);
      await s.empezar([{ duracion: 15 }], { marcaAntes });
      await s.terminar();
      menosDeUnSegundo(await s.registro('empiezanAnuncios'), await s.registro('anuncioTerminado'));
      await s.pagina.waitForTimeout(300);
      assert.equal((await s.estado()).silencio, false);
    });
  }

  for (const muted of [false, true]) {
    caso(`<video> reemplazado al terminar el anuncio (silencio previo: ${muted ? 'sí' : 'no'})`, async (s) => {
      await s.ver(ID_A);
      await s.ajustar({ muted });
      await s.empezar([{ duracion: 15 }], { reemplazar: true });
      await s.terminar();
      await s.pagina.waitForTimeout(300);
      assert.equal((await s.estado()).silencio, muted);
    });
  }

  caso('elementos ausentes o cambiados: la página sigue', async (s) => {
    await s.ver(ID_A);
    await s.empezar([{ duracion: 15, demora: 5000 }]);
    await s.pagina.waitForTimeout(300);
    await s.pagina.evaluate(() => simulador.video().remove());
    await s.pagina.waitForTimeout(300);
    await s.pagina.evaluate(() => simulador.reproductor().remove());
    await s.pagina.waitForTimeout(700);
    await s.pagina.evaluate(() => { simulador.crearReproductor(); simulador.reproductor().id = 'otro'; });
    await s.pagina.waitForTimeout(700);
    assert.equal(await s.pagina.evaluate(() => 1 + 1), 2);
  }, `/watch?v=${ID_A}`);

  const correr = async () => {
    while (casos.length) await casos.shift()();
  };
  await Promise.all([correr(), correr(), correr(), correr()]);

  // Lo que sigue cambia el estado de todas las pestañas: va aparte y en orden.
  const control = ventana.getByRole('switch');
  const pagina = await abrirYoutube(contexto);
  const estado = () => pagina.evaluate(() => simulador.estado());
  const empezar = (anuncios) => pagina.evaluate((a) => { simulador.mostrarAnuncios(a); }, anuncios);
  await pagina.evaluate((id) => simulador.verVideo(id), ID_A);

  await t.test('pausar durante un anuncio restaura y deja de intervenir', async () => {
    await pagina.evaluate(() => { simulador.video().playbackRate = 1.5; });
    await pagina.waitForTimeout(300);
    await empezar([{ duracion: 15, demora: 2500, boton: 1500 }]);
    await pagina.waitForFunction(() => simulador.estado().silencio);
    await control.click();
    await pagina.waitForFunction(() => !simulador.estado().silencio && simulador.estado().velocidad === 1.5);
    await pagina.waitForTimeout(4500);
    const e = await estado();
    assert.deepEqual([e.anuncio, e.silencio, e.duracion], [true, false, 15]);
    assert.ok(e.posicion < 8);
    assert.equal(await pagina.evaluate(() => simulador.registro.some((r) => r.tipo === 'pulsacion')), false);
  });

  await t.test('reactivar salta anuncios sin recargar', async () => {
    await control.click();
    await pagina.waitForFunction(() => !simulador.estado().anuncio, null, { timeout: 3000 });
    await empezar([{ duracion: 14 }]);
    await pagina.waitForFunction(() => simulador.registro.some((r) => r.tipo === 'anuncioTerminado' && r.como === 'final'), null, { timeout: 3000 });
    assert.deepEqual(pagina.fallos, []);
  });
});
