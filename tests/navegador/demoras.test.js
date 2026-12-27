// La marca de anuncio se demora sobre el video elegido.
import assert from 'node:assert/strict';
import { ID_A, ID_B, probarDemoras } from './demoras.js';

probarDemoras('la marca se demora, con la extensión cargada', ({ caso, menosDeUnSegundo }) => {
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
});
