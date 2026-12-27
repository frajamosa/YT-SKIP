// Abre un Chromium aislado con la extensión cargada.
// Usa el de Playwright o el que indique la variable YTSKIP_CHROMIUM.
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const EXTENSION = fileURLToPath(new URL('../../extension/', import.meta.url));

function buscarChromium() {
  if (process.env.YTSKIP_CHROMIUM) return process.env.YTSKIP_CHROMIUM;
  const esperado = chromium.executablePath();
  if (existsSync(esperado)) return esperado;
  // Sirve cualquier otra versión de Chromium que Playwright ya tenga instalada.
  const carpetaVersion = dirname(dirname(esperado));
  const base = dirname(carpetaVersion);
  const relativa = esperado.slice(carpetaVersion.length + 1);
  const versiones = existsSync(base) ? readdirSync(base).filter((n) => /^chromium-\d+$/.test(n)).sort().reverse() : [];
  return versiones.map((n) => join(base, n, relativa)).find(existsSync);
}

export const crearPerfil = () => mkdtempSync(join(tmpdir(), 'yt-skip-'));
export const borrarPerfil = (perfil) => rmSync(perfil, { recursive: true, force: true, maxRetries: 5 });

export async function abrir(perfil) {
  const executablePath = buscarChromium();
  if (!executablePath) {
    throw new Error('No hay Chromium. Instálalo con «npx playwright-core install chromium» o define YTSKIP_CHROMIUM.');
  }
  return chromium.launchPersistentContext(perfil, {
    executablePath,
    headless: process.env.YTSKIP_VER !== '1',
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      `--disable-extensions-except=${EXTENSION}`,
      `--load-extension=${EXTENSION}`,
      '--autoplay-policy=no-user-gesture-required',
      '--mute-audio',
    ],
  });
}

// La extensión no tiene service worker: su id se lee en la página de extensiones.
export async function idExtension(contexto) {
  const pagina = await contexto.newPage();
  await pagina.goto('chrome://extensions/');
  const id = await pagina.evaluate(async () => {
    const todas = await chrome.developerPrivate.getExtensionsInfo();
    return todas.find((e) => e.name === 'YT-SKIP')?.id;
  });
  await pagina.close();
  return id;
}

export async function abrirVentana(contexto, id) {
  const pagina = await contexto.newPage();
  await pagina.goto(`chrome-extension://${id}/popup/popup.html`);
  return pagina;
}
