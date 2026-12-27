// El anuncio se demora en dejar su lugar al video elegido.
import assert from 'node:assert/strict';
import { ID_A, probarDemoras } from './demoras.js';

probarDemoras('el anuncio se demora en irse, con la extensión cargada', ({ caso }) => {
  // Un anuncio verdadero puede quedarse un momento en su final antes de dejar su lugar.
  const lentos = [600, 800, 1200].flatMap((permanece) => [{ permanece, capa: false }, { permanece, capa: true }]);
  for (const lento of [...lentos, { finales: 2, capa: false }]) {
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
        const anuncio = { duracion: 15, ...(capa ? { capaTras: 100 } : { capa: false }) };
        if (previo) await s.empezar([anuncio], { hueco });
        else await s.ver(ID_A, { desde: 20, anuncios: [anuncio], hueco });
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

  // Sin la capa de YouTube ni otro video visto antes, un anuncio así no se distingue del video
  // elegido. Se prefiere que el video no quede en su final, aunque el anuncio vuelva a correr.
  caso('la marca se va 1500 ms antes que el anuncio (previo, sin capa): el video elegido queda bien', async (s) => {
    await s.ver(ID_A, { desde: 20, anuncios: [{ duracion: 15, capa: false }], hueco: 1500 });
    await s.pagina.waitForTimeout(700);
    const e = await s.estado();
    assert.deepEqual([e.silencio, e.duracion, e.enPausa], [false, 60, false]);
    assert.ok(e.posicion >= 20 && e.posicion < 25, `posición ${e.posicion}`);
  });
});
