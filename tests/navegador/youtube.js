// Sirve la imitación en www.youtube.com, sin salir a internet ni ampliar el manifiesto.
import { readFileSync } from 'node:fs';

const leer = (archivo) => readFileSync(new URL(`../paginas/${archivo}`, import.meta.url), 'utf8');

export async function imitarYoutube(contexto) {
  const externas = [];
  await contexto.route(/^(https?|wss?):/, (ruta) => {
    const url = new URL(ruta.request().url());
    if (url.origin !== 'https://www.youtube.com') {
      externas.push(url.href);
      return ruta.abort();
    }
    if (url.pathname === '/simulador.js') {
      return ruta.fulfill({ contentType: 'text/javascript; charset=utf-8', body: leer('simulador.js') });
    }
    if (url.pathname === '/' || url.pathname === '/watch') {
      return ruta.fulfill({ contentType: 'text/html; charset=utf-8', body: leer('reproductor.html') });
    }
    return ruta.fulfill({ status: 404, body: '' });
  });
  return externas;
}

export async function abrirYoutube(contexto, ruta = '/') {
  const pagina = await contexto.newPage();
  pagina.fallos = [];
  pagina.on('pageerror', (e) => pagina.fallos.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') pagina.fallos.push(m.text()); });
  await pagina.goto(`https://www.youtube.com${ruta}`);
  return pagina;
}
