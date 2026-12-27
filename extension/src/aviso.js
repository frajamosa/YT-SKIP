// Aviso breve sobre el video. No recibe clics ni foco y queda lejos de los controles.
(() => {
  const DURACION_MS = 3000;
  const ESTILO = {
    position: 'absolute',
    top: '15%',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: '60',
    padding: '6px 12px',
    borderRadius: '4px',
    background: 'rgba(0, 0, 0, 0.8)',
    color: '#ffffff',
    font: '14px/1.4 system-ui, sans-serif',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  };
  let visible = null;

  function avisar(reproductor, texto) {
    visible?.remove();
    const aviso = document.createElement('div');
    aviso.dataset.ytSkip = 'aviso';
    aviso.setAttribute('role', 'status');
    aviso.textContent = texto;
    Object.assign(aviso.style, ESTILO);
    reproductor.append(aviso);
    visible = aviso;
    setTimeout(() => aviso.remove(), DURACION_MS);
  }

  globalThis.YTSkip ??= {};
  globalThis.YTSkip.avisar = avisar;
})();
