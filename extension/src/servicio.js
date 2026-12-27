// Service worker: solo consulta SponsorBlock. Se hace aquí y no en la página para que un
// video sin tramos (respuesta 404) no deje errores en su consola.
import './sponsorblock.js';

chrome.runtime.onMessage.addListener((mensaje, remitente, responder) => {
  if (mensaje?.tipo !== 'tramos') return false;
  globalThis.YTSkip.consultarTramos(mensaje.id).then(responder);
  return true;
});
