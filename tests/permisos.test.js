import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../extension/', import.meta.url));
const manifiesto = JSON.parse(readFileSync(join(RAIZ, 'manifest.json'), 'utf8'));
const YOUTUBE = 'https://www.youtube.com/*';
const SPONSORBLOCK = 'https://sponsor.ajay.app/*';

const archivos = readdirSync(RAIZ, { recursive: true }).map((a) => a.replaceAll('\\', '/'));
const codigo = archivos
  .filter((a) => /\.(js|html|css)$/.test(a))
  .map((a) => [a, readFileSync(join(RAIZ, a), 'utf8')]);

test('el único permiso es el de almacenamiento', () => {
  assert.equal(manifiesto.manifest_version, 3);
  assert.deepEqual(manifiesto.permissions, ['storage']);
  assert.equal(manifiesto.optional_permissions, undefined);
  assert.equal(manifiesto.optional_host_permissions, undefined);
});

test('los únicos sitios son www.youtube.com y la API de SponsorBlock', () => {
  assert.deepEqual([...manifiesto.host_permissions].sort(), [SPONSORBLOCK, YOUTUBE]);
  for (const { matches } of manifiesto.content_scripts ?? []) assert.deepEqual(matches, [YOUTUBE]);
});

test('la extensión no se abre a páginas ni a otras extensiones', () => {
  assert.equal(manifiesto.externally_connectable, undefined);
  assert.equal(manifiesto.web_accessible_resources, undefined);
  assert.equal(manifiesto.content_security_policy, undefined);
});

test('no carga ni ejecuta código remoto', () => {
  for (const [archivo, texto] of codigo) {
    assert.doesNotMatch(texto, /\beval\s*\(|new\s+Function\s*\(|importScripts|\bimport\s*\(/, archivo);
    assert.doesNotMatch(texto, /<(?:script|link|img|iframe)[^>]+(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i, archivo);
    assert.doesNotMatch(texto, /@import|url\(\s*["']?(?:https?:)?\/\//i, archivo);
  }
});

test('ninguna dirección externa aparte de SponsorBlock', () => {
  for (const [archivo, texto] of codigo) {
    for (const [direccion] of texto.matchAll(/\b(?:https?|wss?):\/\/[^\s"'`)]+/g)) {
      assert.equal(new URL(direccion).origin, 'https://sponsor.ajay.app', `${archivo}: ${direccion}`);
    }
    assert.doesNotMatch(texto, /XMLHttpRequest|sendBeacon|WebSocket|EventSource/, archivo);
  }
});

test('todos los archivos que nombra el manifiesto existen', () => {
  const nombrados = [
    ...Object.values(manifiesto.icons),
    ...Object.values(manifiesto.action.default_icon),
    manifiesto.action.default_popup,
    ...(manifiesto.content_scripts ?? []).flatMap((c) => [...(c.js ?? []), ...(c.css ?? [])]),
  ];
  for (const archivo of nombrados) assert.ok(existsSync(join(RAIZ, archivo)), archivo);
});

test('el service worker existe y solo usa archivos de la extensión', () => {
  const { service_worker: archivo } = manifiesto.background;
  const texto = readFileSync(join(RAIZ, archivo), 'utf8');
  const usados = [...texto.matchAll(/import\s+(?:[^'"]*from\s+)?['"]([^'"]+)['"]/g)].map(([, ruta]) => ruta);
  for (const ruta of usados) {
    assert.match(ruta, /^\.\//);
    assert.ok(existsSync(join(RAIZ, 'src', ruta)), ruta);
  }
});
