/** Enlaces a los paneles de Google. Se guardan solo en este dispositivo; los datos del curso quedan en Google. */
const CLAVE = 'semaforos-cursos';
/** Solo acepta aplicaciones web de Apps Script. */
export function enlaceValido(v) {
  try { const u = new URL(String(v).trim()); return u.origin === 'https://script.google.com' && /^\/(a\/macros\/[\w.-]+\/|macros\/(u\/\d+\/)?)s\/[\w-]{20,}\/(exec|dev)$/.test(u.pathname) ? u.origin + u.pathname : ''; } catch { return ''; }
}
export function leerCursos() {
  try { return JSON.parse(localStorage.getItem(CLAVE) || '[]').map(x => ({ materia: String(x.materia || '').slice(0, 80), enlace: enlaceValido(x.enlace) })).filter(x => x.materia && x.enlace); } catch { return []; }
}
export function guardarCursos(l) { try { localStorage.setItem(CLAVE, JSON.stringify(l)); return true; } catch { return false; } }
/** Si la materia ya estaba, reemplaza su enlace. */
export const sumarCurso = (l, materia, enlace) => [...l.filter(x => x.materia.toLowerCase() !== materia.toLowerCase()), { materia, enlace }].sort((a, b) => a.materia.localeCompare(b.materia, 'es'));
