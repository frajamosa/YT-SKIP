// Estado activa/en pausa. Lo comparten la ventana y el script de YouTube.
// Los scripts de contenido no pueden ser módulos ES: se publican en globalThis.YTSkip.
(() => {
  const CLAVE = 'activa';

  // Sin valor guardado (primera instalación) la extensión está activa.
  const interpretar = (valor) => valor !== false;

  async function leer(almacen = chrome.storage) {
    const datos = await almacen.local.get(CLAVE);
    return interpretar(datos[CLAVE]);
  }

  async function guardar(activa, almacen = chrome.storage) {
    await almacen.local.set({ [CLAVE]: Boolean(activa) });
  }

  // Avisa en todas las pestañas y ventanas abiertas, sin recargar.
  function alCambiar(aviso, almacen = chrome.storage) {
    almacen.onChanged.addListener((cambios, area) => {
      if (area === 'local' && CLAVE in cambios) aviso(interpretar(cambios[CLAVE].newValue));
    });
  }

  globalThis.YTSkip ??= {};
  globalThis.YTSkip.estado = { leer, guardar, alCambiar };
})();
