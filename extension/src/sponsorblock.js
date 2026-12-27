// Consulta de tramos a SponsorBlock, según la documentación oficial de su API (API_Docs en su wiki).
// Solo se envía el inicio del hash del video; la respuesta trae varios videos y aquí se
// elige el que corresponde.
(() => {
  const API = 'https://sponsor.ajay.app/api/skipSegments/';
  const LARGO_PREFIJO = 5;
  const LIMITE_MS = 5000;
  const CATEGORIA = 'sponsor';
  const ACCION = 'skip';

  const idValido = (id) => typeof id === 'string' && /^[\w-]{11}$/.test(id);

  async function prefijoHash(id) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, LARGO_PREFIJO);
  }

  // Devuelve solo los tramos utilizables: [{ inicio, fin, duracion }]. Duración 0 = desconocida.
  function leerTramos(respuesta, id) {
    if (!Array.isArray(respuesta)) return [];
    return respuesta
      .filter((video) => video?.videoID === id && Array.isArray(video.segments))
      .flatMap((video) => video.segments)
      .filter((tramo) => tramo?.category === CATEGORIA && tramo.actionType === ACCION && Array.isArray(tramo.segment))
      .map(({ segment: [inicio, fin], videoDuration }) => ({
        inicio, fin, duracion: Number.isFinite(videoDuration) && videoDuration > 0 ? videoDuration : 0,
      }))
      .filter(({ inicio, fin }) => Number.isFinite(inicio) && Number.isFinite(fin) && inicio >= 0 && fin > inicio);
  }

  // Ante cualquier problema no hay tramos y el video queda como está.
  async function consultarTramos(id, { pedir = fetch, limite = LIMITE_MS } = {}) {
    if (!idValido(id)) return [];
    try {
      const url = `${API}${await prefijoHash(id)}?category=${CATEGORIA}&actionType=${ACCION}&service=YouTube`;
      const respuesta = await pedir(url, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(limite),
      });
      // 404 es la respuesta normal cuando nadie ha marcado tramos.
      return respuesta.ok ? leerTramos(await respuesta.json(), id) : [];
    } catch {
      return [];
    }
  }

  globalThis.YTSkip ??= {};
  Object.assign(globalThis.YTSkip, { consultarTramos, leerTramos, prefijoHash, idValido });
})();
