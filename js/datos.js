/** Guardado en el dispositivo, importación, respaldo y exportación. */
import { validar, desdeTablas } from './tablas.js';
import { leerXlsx } from './xlsx.js';

const CLAVE = 'semaforos-proyectos';

export function abrir() {
  try { const t = localStorage.getItem(CLAVE); return t ? validar(JSON.parse(t)) : null; } catch { return null; }
}
export function guardar(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); return true; } catch { return false; }
}
export function olvidar() { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } }

export { validar, limpiarDni, leerPersona, csv } from './tablas.js';

/** Convierte la planilla "Semáforos de proyectos" (descargada como .xlsx) en datos de la aplicación. */
export async function importarPlanilla(buf) {
  const nombres = ['Parametros', 'Proyectos', 'Estudiantes', 'Semanal', 'GitHub', 'Liderazgo', 'Eval360'];
  const h = await leerXlsx(buf, nombres), falta = nombres.filter(k => !h[k]);
  if (falta.length) throw new Error('A la planilla le faltan estas pestañas: ' + falta.join(', '));
  return desdeTablas(h);
}

export function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.href = u; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}

