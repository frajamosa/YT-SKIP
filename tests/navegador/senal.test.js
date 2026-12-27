// Solo se adelanta de inmediato lo que da señal de ser un anuncio (M-03). El video elegido carga
// por partes, como en YouTube: si llega a su final, el salto no se completa nunca.
import assert from 'node:assert/strict';
import { ID_A, ID_B, probarDemoras } from './demoras.js';

const saltoSinFin = 5000;

probarDemoras('señal de anuncio, con la extensión cargada', ({ caso, menosDeUnSegundo }) => {
  const saltos = async (s) => (await s.registro('seeking')).filter((r) => r.duracion === 60 && r.posicion > 50);

  const casos = {
    'anuncio con capa': { anuncios: [{ duracion: 15 }] },
    'anuncio sin capa': { anuncios: [{ duracion: 15, capa: false }] },
    'con otro video visto antes': { previo: true, anuncios: [{ duracion: 15 }] },
    'anuncio omitido': { previo: true, anuncios: [{ duracion: 15, demora: 600, boton: 100 }] },
  };
  for (const [nombre, { previo, anuncios }] of Object.entries(casos)) {
    for (const marcaDespues of [500, 1000, 1500]) {
      caso(`la marca sigue ${marcaDespues} ms sobre el video elegido: no se mueve (${nombre})`, async (s) => {
        if (previo) {
          await s.ver(ID_B, { duracion: 80 });
          await s.pagina.waitForTimeout(700);
        }
        await s.ver(ID_A, { desde: 20, anuncios, marcaDespues, saltoSinFin });
        await s.pagina.waitForTimeout(700);
        assert.deepEqual(await saltos(s), []);
        const e = await s.estado();
        assert.deepEqual([e.silencio, e.duracion, e.enPausa], [false, 60, false]);
        assert.ok(e.posicion >= 20 && e.posicion < 25, `posición ${e.posicion}`);
      });
    }
  }

  caso('la marca sigue 3500 ms: el video vuelve en 1 segundo aunque el salto no se complete', async (s) => {
    await s.ver(ID_A, { desde: 20, anuncios: [{ duracion: 15 }], marcaDespues: 3500, saltoSinFin });
    await s.pagina.waitForTimeout(700);
    const [ida] = await saltos(s);
    const vuelta = (await s.registro('seeking')).find((r) => r.ms > ida.ms);
    menosDeUnSegundo([ida], [vuelta]);
    // El salto al final de verdad no se completó.
    assert.deepEqual((await s.registro('seeked')).filter((r) => r.posicion > 50), []);
    assert.deepEqual(await s.registro('otroVideo'), []);
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.duracion, e.enPausa], [false, 60, false]);
    assert.ok(e.posicion >= 20 && e.posicion < 26, `posición ${e.posicion}`);
  });

  for (const capaTras of [100, 500]) {
    caso(`anuncio previo con capa a los ${capaTras} ms: se adelanta en 1 segundo`, async (s) => {
      await s.ver(ID_A, { anuncios: [{ duracion: 15, capaTras }] });
      menosDeUnSegundo(await s.registro('duracionConocida'), await s.registro('anuncioTerminado'));
    });
  }

  caso('anuncio previo sin capa: silencio y «Omitir» de inmediato, y se adelanta en 2,5 segundos', async (s) => {
    await s.ver(ID_A, { anuncios: [{ duracion: 15, capa: false, boton: 200, ignoraPulsacion: true }] });
    const [conocida] = await s.registro('duracionConocida');
    const [fin] = await s.registro('anuncioTerminado');
    assert.ok(fin.ms - conocida.ms > 1500 && fin.ms - conocida.ms <= 2500, `tardó ${Math.round(fin.ms - conocida.ms)} ms`);
    assert.equal(fin.silencio, true);
    const silencio = (await s.registro('volumechange')).find((r) => r.silencio);
    assert.ok(silencio.ms - conocida.ms < 500);
    menosDeUnSegundo(await s.registro('botonListo'), await s.registro('pulsacion'));
  });

  caso('tarjeta del anunciante tras el corte: en silencio, una sola pulsación, y sigue el video', async (s) => {
    await s.ver(ID_A, { desde: 20, anuncios: [{ duracion: 15, tarjeta: 3000 }], saltoSinFin });
    await s.pagina.waitForTimeout(700);
    assert.equal((await s.registro('tarjetaTerminada'))[0].silencio, true);
    assert.equal((await s.registro('pulsacion')).length, 1);
    assert.deepEqual(await saltos(s), []);
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.duracion, e.enPausa], [false, 60, false]);
  });
});
