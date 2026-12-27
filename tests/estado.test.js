import test from 'node:test';
import assert from 'node:assert/strict';
import '../extension/src/estado.js';

const { estado } = globalThis.YTSkip;

function almacenFalso(datos = {}) {
  const oyentes = [];
  return {
    datos,
    local: {
      get: async (clave) => (clave in datos ? { [clave]: datos[clave] } : {}),
      set: async (nuevos) => {
        for (const [clave, newValue] of Object.entries(nuevos)) {
          const oldValue = datos[clave];
          datos[clave] = newValue;
          oyentes.forEach((o) => o({ [clave]: { oldValue, newValue } }, 'local'));
        }
      },
    },
    onChanged: { addListener: (o) => oyentes.push(o) },
    emitir: (cambios, area) => oyentes.forEach((o) => o(cambios, area)),
  };
}

test('primera instalación: queda activa', async () => {
  assert.equal(await estado.leer(almacenFalso()), true);
});

test('el estado elegido se conserva', async () => {
  const almacen = almacenFalso();
  await estado.guardar(false, almacen);
  assert.equal(await estado.leer(almacenFalso(almacen.datos)), false);
  await estado.guardar(true, almacen);
  assert.equal(await estado.leer(almacenFalso(almacen.datos)), true);
});

test('avisa los cambios a las pestañas abiertas', async () => {
  const almacen = almacenFalso();
  const avisos = [];
  estado.alCambiar((activa) => avisos.push(activa), almacen);
  await estado.guardar(false, almacen);
  await estado.guardar(true, almacen);
  assert.deepEqual(avisos, [false, true]);
});

test('ignora cambios de otras claves o áreas', () => {
  const almacen = almacenFalso();
  const avisos = [];
  estado.alCambiar((activa) => avisos.push(activa), almacen);
  almacen.emitir({ otra: { newValue: 1 } }, 'local');
  almacen.emitir({ activa: { newValue: false } }, 'sync');
  assert.deepEqual(avisos, []);
});

test('si se borra el valor guardado vuelve a estar activa', () => {
  const almacen = almacenFalso();
  const avisos = [];
  estado.alCambiar((activa) => avisos.push(activa), almacen);
  almacen.emitir({ activa: { oldValue: false } }, 'local');
  assert.deepEqual(avisos, [true]);
});
