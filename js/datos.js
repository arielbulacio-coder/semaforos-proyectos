/** Guardado en el dispositivo, importación, respaldo y exportación. */
import { vacio, PARAMETROS } from './motor.js';
import { leerXlsx } from './xlsx.js';

const CLAVE = 'semaforos-proyectos';

export function abrir() {
  try { const t = localStorage.getItem(CLAVE); return t ? validar(JSON.parse(t)) : null; } catch { return null; }
}
export function guardar(d) {
  try { localStorage.setItem(CLAVE, JSON.stringify(d)); return true; } catch { return false; }
}
export function olvidar() { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } }

const s = v => (v === null || v === undefined ? '' : String(v).trim());
const n = v => { if (v === '' || v === null || v === undefined) return null; const x = Number(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
const si = v => /^(s|true|1)/i.test(s(v));

/** DNI o pasaporte sin puntos ni espacios. */
export const limpiarDni = v => s(v).replace(/[^0-9a-z]/gi, '').toUpperCase();

/**
 * Lee una línea copiada de una lista: Apellido, Nombre, DNI, usuario de GitHub.
 * Puede empezar con el código si ya existe o si el DNI está en la cuarta posición.
 */
export function leerPersona(linea, codigos = new Set()) {
  let t = linea.split(/[,;\t]/).map(x => x.trim());
  if (!t.some(Boolean)) return null;
  const doc = x => /^\d[\d. ]{5,}$/.test(x || '');
  let est = '';
  if (codigos.has(t[0]) || (!doc(t[2]) && doc(t[3]))) { est = t[0]; t = t.slice(1); }
  const [apellido = '', nombre = '', dni = '', usuario = ''] = t;
  return { est, apellido, nombre, dni: limpiarDni(dni), usuario: usuario.replace(/^@/, '') };
}

/** Acepta solo la estructura esperada: descarta campos desconocidos y corrige tipos. */
export function validar(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.proyectos) || !Array.isArray(o.estudiantes)) throw new Error('El archivo no es un respaldo de esta aplicación');
  const d = vacio(), l = k => (Array.isArray(o[k]) ? o[k] : []);
  d.ejemplo = !!o.ejemplo;
  for (const k of Object.keys(PARAMETROS)) d.param[k] = k === 'lunes' ? (/^\d{4}-\d\d-\d\d$/.test(o.param?.lunes) ? o.param.lunes : '') : n(o.param?.[k]) ?? PARAMETROS[k];
  d.proyectos = l('proyectos').filter(x => s(x.equipo)).map(x => ({ equipo: s(x.equipo), comision: s(x.comision), proyecto: s(x.proyecto), repo: s(x.repo), tablero: s(x.tablero), diseno: s(x.diseno), produccion: s(x.produccion), lider: s(x.lider), tecnica: n(x.tecnica), gestion: n(x.gestion), reflexion: n(x.reflexion), defensa: n(x.defensa) }));
  d.estudiantes = l('estudiantes').filter(x => s(x.est)).map(x => ({ est: s(x.est), equipo: s(x.equipo), usuario: s(x.usuario), rol: s(x.rol), apellido: s(x.apellido), nombre: s(x.nombre), dni: limpiarDni(x.dni) }));
  d.semanal = l('semanal').filter(x => s(x.est)).map(x => ({ semana: n(x.semana), est: s(x.est), hice: s(x.hice), enlace: s(x.enlace), bloqueo: !!x.bloqueo, detalle: s(x.detalle), ia: s(x.ia), proximo: s(x.proximo) }));
  d.github = l('github').filter(x => s(x.est)).map(x => ({ semana: n(x.semana), est: s(x.est), commits: n(x.commits) ?? 0, pr: n(x.pr) ?? 0, acceso: !!x.acceso }));
  d.liderazgo = l('liderazgo').filter(x => s(x.evaluado)).map(x => ({ semana: n(x.semana), evaluador: s(x.evaluador), evaluado: s(x.evaluado), puntaje: n(x.puntaje), hecho: s(x.hecho) }));
  d.eval360 = l('eval360').filter(x => s(x.evaluado)).map(x => ({ evaluador: s(x.evaluador), evaluado: s(x.evaluado), cumplimiento: n(x.cumplimiento), calidad: n(x.calidad), comunicacion: n(x.comunicacion), ayuda: n(x.ayuda), esfuerzo: n(x.esfuerzo), hecho: s(x.hecho) }));
  for (const [k, v] of Object.entries(o.decisiones || {})) if (v && n(v.nota) !== null) d.decisiones[k] = { nota: n(v.nota), fundamento: s(v.fundamento), sugerida: n(v.sugerida), corte: n(v.corte), fecha: s(v.fecha) };
  return d;
}

const ultimas = (lista, claves) => [...new Map(lista.map(x => [claves.map(k => x[k]).join('|'), x])).values()];

/** Convierte la planilla "Semáforos de proyectos" (descargada como .xlsx) en datos de la aplicación. */
export async function importarPlanilla(buf) {
  const nombres = ['Parametros', 'Proyectos', 'Estudiantes', 'Semanal', 'GitHub', 'Liderazgo', 'Eval360'];
  const h = await leerXlsx(buf, nombres), falta = nombres.filter(k => !h[k]);
  if (falta.length) throw new Error('A la planilla le faltan estas pestañas: ' + falta.join(', '));
  const f = k => h[k].slice(1).filter(r => r.some(x => x !== ''));
  const v = f('Parametros').map(r => r[1]), o = { ...vacio(), param: {} };
  ['ini', 'act', 'lunes', 'mc', 'mp', 'wc', 'wp', 'uv', 'ur', 'lb', 'pP', 'pG', 'pE', 'pL', 'me', 'nv', 'na', 'fe', 'dr'].forEach((k, i) => { o.param[k] = v[i]; });
  o.param.lunes = typeof v[2] === 'number' ? new Date(Date.UTC(1899, 11, 30) + v[2] * 864e5).toISOString().slice(0, 10) : '';
  o.proyectos = f('Proyectos').map(r => ({ equipo: r[0], comision: r[1], proyecto: r[2], repo: r[3], tablero: r[4], diseno: r[5], produccion: r[6], lider: r[7], tecnica: r[8], gestion: r[9], reflexion: r[10], defensa: r[11] }));
  // Columnas optativas en Estudiantes: apellido, nombre y dni
  const col = Object.fromEntries((h.Estudiantes[0] || []).map((t, i) => [s(t).toLowerCase(), i]));
  o.estudiantes = f('Estudiantes').map(r => ({ est: r[0], equipo: r[1], usuario: r[2], rol: r[3], apellido: r[col.apellido], nombre: r[col.nombre], dni: r[col.dni] }));
  o.semanal = f('Semanal').map(r => ({ semana: r[1], est: r[2], hice: r[3], enlace: r[4], bloqueo: si(r[5]), detalle: r[6], ia: r[7], proximo: r[8] }));
  o.github = f('GitHub').map(r => ({ semana: r[0], est: r[1], commits: r[2], pr: r[3], acceso: si(r[4]) }));
  o.liderazgo = f('Liderazgo').map(r => ({ semana: r[1], evaluador: r[2], evaluado: r[3], puntaje: r[4], hecho: r[5] }));
  o.eval360 = f('Eval360').map(r => ({ evaluador: r[1], evaluado: r[2], cumplimiento: r[3], calidad: r[4], comunicacion: r[5], ayuda: r[6], esfuerzo: r[7], hecho: r[8] }));
  const d = validar(o);
  d.semanal = ultimas(d.semanal, ['semana', 'est']);
  return d;
}

export function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.href = u; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}

/** CSV con punto y coma y coma decimal, como lo abre una planilla en español. */
export function csv(filas) {
  const c = v => {
    if (v === null || v === undefined) return '';
    let t = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t]/.test(t)) t = "'" + t; // evita que se lea como fórmula
    return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  return '\ufeff' + filas.map(f => f.map(c).join(';')).join('\r\n');
}
