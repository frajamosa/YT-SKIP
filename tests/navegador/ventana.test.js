import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, abrirVentana, borrarPerfil, crearPerfil, idExtension } from './navegador.js';

const estado = (pagina) => pagina.locator('#estado');

test('ventana de control', async (t) => {
  const perfil = crearPerfil();
  let contexto = await abrir(perfil);
  t.after(async () => {
    await contexto.close();
    borrarPerfil(perfil);
  });
  const id = await idExtension(contexto);
  assert.ok(id, 'Chrome cargó la extensión');
  let ventana = await abrirVentana(contexto, id);

  await t.test('recién instalada está activa', async () => {
    await ventana.getByText('Activa', { exact: true }).waitFor();
    assert.equal(await ventana.getByRole('switch').isChecked(), true);
  });

  await t.test('se cambia con mouse', async () => {
    await ventana.getByRole('switch').click();
    assert.equal(await estado(ventana).textContent(), 'En pausa');
    await ventana.getByRole('switch').click();
    assert.equal(await estado(ventana).textContent(), 'Activa');
  });

  await t.test('se cambia solo con teclado', async () => {
    await ventana.reload();
    await ventana.getByText('Activa', { exact: true }).waitFor();
    await ventana.keyboard.press('Tab');
    await ventana.keyboard.press('Space');
    assert.equal(await estado(ventana).textContent(), 'En pausa');
  });

  await t.test('otra ventana abierta se entera sin recargar', async () => {
    const otra = await abrirVentana(contexto, id);
    await otra.getByText('En pausa', { exact: true }).waitFor();
    await otra.getByRole('switch').click();
    await ventana.getByText('Activa', { exact: true }).waitFor();
    await otra.getByRole('switch').click();
    await ventana.getByText('En pausa', { exact: true }).waitFor();
    await otra.close();
  });

  await t.test('sigue en pausa al cerrar y volver a abrir el navegador', async () => {
    await contexto.close();
    contexto = await abrir(perfil);
    ventana = await abrirVentana(contexto, id);
    await ventana.getByText('En pausa', { exact: true }).waitFor();
    assert.equal(await ventana.getByRole('switch').isChecked(), false);
  });
});
