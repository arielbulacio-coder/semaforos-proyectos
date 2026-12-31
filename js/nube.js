/** Conexión con la planilla cuando la aplicación se abre dentro de Google. En la versión web, EN_GOOGLE es falso. */
import { desdeTablas, aTablas, diferencias } from './tablas.js';
export const EN_GOOGLE = !!globalThis.google?.script?.run;
/** Dirección de la aplicación instalable. Cambiala si publicás tu propia copia. */
export const APP = 'https://arielbulacio-coder.github.io/semaforos-proyectos/';
let base = null, reloj = 0, enCurso = false, alCambiar = () => {}, actual = null;
export const llamar = (f, ...a) => new Promise((si, no) => google.script.run.withSuccessHandler(si).withFailureHandler(e => no(new Error(String(e.message || e).replace(/^(Exception|Error|ScriptError): /, '')))) [f](...a));
export const observar = f => { alCambiar = f; };
export const pendiente = () => enCurso || !!reloj;

export async function leerNube() {
  const r = await llamar('panelLeer'), d = desdeTablas(r.tablas);
  base = structuredClone(aTablas(d));
  return { d, info: r };
}
/** Junta los cambios y envía solo las filas distintas. Si falla, los conserva y vuelve a intentar. */
export function guardarNube(d) {
  actual = d; clearTimeout(reloj); alCambiar('Guardando…');
  reloj = setTimeout(enviar, 1200);
}
async function enviar() {
  reloj = 0;
  if (enCurso) { reloj = setTimeout(enviar, 800); return; }
  const ahora = structuredClone(aTablas(actual)), cambios = diferencias(base, ahora);
  if (!Object.keys(cambios).length) return alCambiar('Guardado');
  enCurso = true;
  try { await llamar('panelGuardar', cambios); base = ahora; enCurso = false; alCambiar(reloj ? 'Guardando…' : 'Guardado'); }
  catch { enCurso = false; alCambiar('Sin guardar. Reintentando…'); if (!reloj) reloj = setTimeout(enviar, 8000); }
}
export async function esperarGuardado() {
  for (let i = 0; pendiente() && i < 100; i++) await new Promise(r => setTimeout(r, 300));
  if (pendiente()) throw new Error('No se pudieron guardar tus cambios');
}
