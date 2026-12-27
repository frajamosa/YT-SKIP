(() => {
  const { estado } = globalThis.YTSkip;
  const control = document.getElementById('activa');
  const texto = document.getElementById('estado');

  function mostrar(activa) {
    control.checked = activa;
    control.disabled = false;
    texto.textContent = activa ? 'Activa' : 'En pausa';
  }

  async function sincronizar() {
    try {
      mostrar(await estado.leer());
    } catch {
      texto.textContent = 'No se pudo leer el estado';
    }
  }

  control.addEventListener('change', async () => {
    const activa = control.checked;
    mostrar(activa);
    try {
      await estado.guardar(activa);
    } catch {
      sincronizar();
    }
  });

  estado.alCambiar(mostrar);
  sincronizar();
})();
