// Base común de las pruebas de demoras (M-02): cada caso corre en su pestaña, de a cuatro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, abrirVentana, borrarPerfil, crearPerfil, idExtension } from './navegador.js';
import { abrirYoutube, imitarYoutube } from './youtube.js';

export const ID_A = 'aaaaaaaaaaa';
export const ID_B = 'bbbbbbbbbbb';

export const probarDemoras = (titulo, definir) => test(titulo, { timeout: 120000 }, async (t) => {
  const perfil = crearPerfil();
  const contexto = await abrir(perfil);
  await imitarYoutube(contexto);
  t.after(async () => {
    await contexto.close();
    borrarPerfil(perfil);
  });
  const ventana = await abrirVentana(contexto, await idExtension(contexto));
  await ventana.getByText('Activa', { exact: true }).waitFor();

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

  definir({ caso, menosDeUnSegundo });

  const correr = async () => {
    while (casos.length) await casos.shift()();
  };
  await Promise.all([correr(), correr(), correr(), correr()]);
});
