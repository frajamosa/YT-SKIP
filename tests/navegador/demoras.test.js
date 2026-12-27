// Correcciones M-02. Va aparte para no alargar la prueba general de anuncios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, abrirVentana, borrarPerfil, crearPerfil, idExtension } from './navegador.js';
import { abrirYoutube, imitarYoutube } from './youtube.js';

const ID_A = 'aaaaaaaaaaa';
const ID_B = 'bbbbbbbbbbb';

test('anuncio o marca que se demoran, con la extensión cargada', { timeout: 120000 }, async (t) => {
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
  const caso = (nombre, cuerpo) => casos.push(() => t.test(nombre, async () => {
    const pagina = await abrirYoutube(contexto);
    const sim = {
      pagina,
      ver: (id, opciones) => pagina.evaluate(([i, o]) => simulador.verVideo(i, o), [id, opciones]),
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
        // Tiempo en el final: desde que el video termina hasta que vuelve.
        const [final] = (await s.registro('ended')).filter((r) => r.duracion === 60);
        if (final) {
          const vuelta = (await s.registro('seeking')).find((r) => r.duracion === 60 && r.ms > final.ms);
          menosDeUnSegundo([final], [vuelta]);
        }
        if (anuncios.length > 1) {
          menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
        }
      });
    }
  }

  // Un anuncio verdadero puede quedarse un momento en su final antes de dejar su lugar.
  const lentos = [600, 800, 1200].flatMap((permanece) => [{ permanece }, { permanece, capa: true }]);
  for (const lento of [...lentos, { finales: 2 }]) {
    caso(`anuncio que no deja su lugar enseguida: termina en silencio y sigue el video (${JSON.stringify(lento)})`, async (s) => {
      await s.ver(ID_A, { desde: 20 });
      await s.pagina.waitForTimeout(700);
      await s.empezar([{ duracion: 15, ...lento }]);
      await s.terminar();
      const [conocida] = await s.registro('duracionConocida');
      const [fin] = await s.registro('anuncioTerminado');
      assert.equal(fin.silencio, true);
      assert.ok(fin.ms - conocida.ms <= 1000 + (lento.permanece ?? 2500), `tardó ${Math.round(fin.ms - conocida.ms)} ms`);
      const vueltas = (await s.registro('seeking')).filter((r) => r.duracion === 15 && r.posicion < 14);
      if (lento.capa) assert.equal(vueltas.length, 0);
      await s.pagina.waitForTimeout(700);
      const e = await s.estado();
      assert.deepEqual([e.silencio, e.duracion, e.termino, e.enPausa], [false, 60, false, false]);
      assert.ok(e.posicion >= 20 && e.posicion < 25, `posición ${e.posicion}`);
    });
  }

  // Un anuncio ya saltado puede seguir cargado después de que se va su marca.
  for (const [nombre, previo, capa] of [['intermedio', true, false], ['previo, con capa', false, true]]) {
    for (const hueco of [300, 1500]) {
      caso(`la marca se va ${hueco} ms antes que el anuncio (${nombre}): el anuncio no vuelve a empezar`, async (s) => {
        if (previo) {
          await s.ver(ID_A, { desde: 20 });
          await s.pagina.waitForTimeout(700);
        }
        const anuncio = { duracion: 15 };
        if (previo) await s.empezar([anuncio], { hueco });
        else await s.ver(ID_A, { desde: 20, anuncios: [{ ...anuncio, capaTras: capa ? 100 : null }], hueco });
        await s.terminar();
        const vueltas = (await s.registro('seeking')).filter((r) => r.duracion === 15 && r.posicion < 14);
        assert.deepEqual(vueltas, []);
        await s.pagina.waitForTimeout(700);
        const e = await s.estado();
        assert.deepEqual([e.silencio, e.duracion, e.enPausa], [false, 60, false]);
        assert.ok(e.posicion >= 20 && e.posicion < 25, `posición ${e.posicion}`);
      });
    }
  }

  const correr = async () => {
    while (casos.length) await casos.shift()();
  };
  await Promise.all([correr(), correr(), correr(), correr()]);
});
