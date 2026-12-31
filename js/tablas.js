/** Estructura de las pestañas y conversión entre filas y datos. No usa el navegador ni la red. */
import { vacio, PARAMETROS } from './motor.js';

/** Columnas de cada pestaña y las que identifican una fila. */
export const HOJAS = {
  Proyectos: { col: ['equipo', 'comision', 'proyecto', 'repositorio', 'tablero', 'diseno', 'produccion', 'lider', 'tecnica (0-4)', 'gestion (0-2)', 'reflexion (0-0,5)', 'defensa (0-1)', 'product_owner', 'resumen'], clave: [0], numeros: [8, 9, 10, 11] },
  Estudiantes: { col: ['estudiante', 'equipo', 'usuario_github', 'rol', 'apellido', 'nombre', 'dni', 'correo', 'revisar', 'comision'], clave: [0], numeros: [] },
  Semanal: { col: ['marca_temporal', 'semana', 'estudiante', 'que_complete', 'enlace_evidencia', 'tengo_bloqueo', 'detalle_bloqueo', 'uso_de_ia', 'proximo_paso'], clave: [1, 2], numeros: [0, 1] },
  GitHub: { col: ['semana', 'estudiante', 'commits', 'pr_aprobados', 'acceso', 'dias_con_commits', 'pr_abiertos', 'revisiones'], clave: [0, 1], numeros: [0, 2, 3, 5, 6, 7] },
  Liderazgo: { col: ['marca_temporal', 'semana', 'evaluador', 'evaluado', 'puntaje (1-5)', 'hecho_observado'], clave: [1, 2, 3], numeros: [0, 1, 4] },
  Eval360: { col: ['marca_temporal', 'evaluador', 'evaluado', 'cumplimiento', 'calidad', 'comunicacion', 'ayuda', 'esfuerzo_pct', 'hecho_observado'], clave: [1, 2], numeros: [0, 3, 4, 5, 6, 7] },
  Entregas: { col: ['entrega', 'semana_limite'], clave: [0], numeros: [1] },
  Entregas_equipo: { col: ['equipo', 'entrega', 'enlace', 'semana', 'estado'], clave: [0, 1], numeros: [3] },
  Sprints: { col: ['equipo', 'sprint', 'objetivo', 'tareas_comprometidas', 'tareas_terminadas', 'enlace_incremento', 'aceptado_por_po', 'mejora_acordada', 'aplicaron_la_anterior'], clave: [0, 1], numeros: [1, 3, 4] },
  Alertas: { col: ['semana', 'equipo', 'estudiante', 'informa', 'motivo', 'que_paso', 'estado', 'intervencion'], clave: [0, 1, 2], numeros: [0] },
  Justificadas: { col: ['quien', 'que'], clave: [0, 1], numeros: [] },
  Decisiones: { col: ['estudiante', 'nota', 'fundamento', 'sugerida', 'datos_hasta_semana', 'fecha'], clave: [0], numeros: [1, 3, 4] },
};
export const LUNES = 'Lunes de la semana 1', UNIFICADA = 'Enlace a la planilla unificada de proyectos';
export const ETIQUETAS = [['ini', 'Primera semana con código'], ['act', 'Semana actual'], ['lunes', LUNES], ['mc', 'Commits válidos por semana'], ['mp', 'PR aprobados por semana'], ['wc', 'Peso de los commits en el cumplimiento'], ['wp', 'Peso de los PR en el cumplimiento'], ['uv', 'Verde desde'], ['ur', 'Rojo por debajo de'], ['lb', 'Puntaje de liderazgo que pide mirar'], ['pP', 'Peso de la evaluación de pares'], ['pG', 'Peso de la contribución en GitHub'], ['pE', 'Peso del reparto del esfuerzo'], ['pL', 'Peso de la evaluación de liderazgo'], ['me', 'Evaluaciones de pares mínimas'], ['nv', 'Nota para verde'], ['na', 'Nota para amarillo'], ['fe', 'Factor que pide entrevista'], ['dr', 'Diferencia que pide revisar']];

/** Descuentos por incumplimientos. Se leen por su nombre, no por su posición. */
export const DESCUENTOS = [['pz', 'Descontar incumplimientos (1 sí, 0 no)'], ['za', 'Descuento por avance semanal sin responder'], ['zt', 'Avances sin responder que se toleran'], ['zm', 'Descuento por planilla del Scrum Master sin responder'], ['z3', 'Descuento por no responder la evaluación 360'], ['zi', 'Tope del descuento individual'], ['zs', 'Descuento por semana de atraso en una entrega'], ['zx', 'Tope por atraso en cada entrega'], ['zf', 'Descuento por entrega sin presentar'], ['zg', 'Tope del descuento grupal']];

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
  d.proyectos = l('proyectos').filter(x => s(x.equipo)).map(x => ({ equipo: s(x.equipo), comision: s(x.comision), proyecto: s(x.proyecto), repo: s(x.repo), tablero: s(x.tablero), diseno: s(x.diseno), produccion: s(x.produccion), lider: s(x.lider), tecnica: n(x.tecnica), gestion: n(x.gestion), reflexion: n(x.reflexion), defensa: n(x.defensa), po: s(x.po), resumen: s(x.resumen) }));
  d.estudiantes = l('estudiantes').filter(x => s(x.est)).map(x => ({ est: s(x.est), equipo: s(x.equipo), usuario: s(x.usuario), rol: s(x.rol), apellido: s(x.apellido), nombre: s(x.nombre), dni: limpiarDni(x.dni), correo: s(x.correo), revisar: s(x.revisar), comision: s(x.comision) }));
  d.semanal = l('semanal').filter(x => s(x.est)).map(x => ({ semana: n(x.semana), est: s(x.est), hice: s(x.hice), enlace: s(x.enlace), bloqueo: !!x.bloqueo, detalle: s(x.detalle), ia: s(x.ia), proximo: s(x.proximo) }));
  d.github = l('github').filter(x => s(x.est)).map(x => ({ semana: n(x.semana), est: s(x.est), commits: n(x.commits) ?? 0, pr: n(x.pr) ?? 0, acceso: !!x.acceso, dias: n(x.dias), abiertos: n(x.abiertos), revisiones: n(x.revisiones) }));
  d.liderazgo = l('liderazgo').filter(x => s(x.evaluado)).map(x => ({ semana: n(x.semana), evaluador: s(x.evaluador), evaluado: s(x.evaluado), puntaje: n(x.puntaje), hecho: s(x.hecho) }));
  d.eval360 = l('eval360').filter(x => s(x.evaluado)).map(x => ({ evaluador: s(x.evaluador), evaluado: s(x.evaluado), cumplimiento: n(x.cumplimiento), calidad: n(x.calidad), comunicacion: n(x.comunicacion), ayuda: n(x.ayuda), esfuerzo: n(x.esfuerzo), hecho: s(x.hecho) }));
  d.entregas = l('entregas').filter(x => s(x.entrega)).map(x => ({ entrega: s(x.entrega), semana: n(x.semana) ?? 99 }));
  d.presentadas = l('presentadas').filter(x => s(x.equipo) && s(x.entrega)).map(x => ({ equipo: s(x.equipo), entrega: s(x.entrega), enlace: s(x.enlace), semana: n(x.semana), estado: s(x.estado) }));
  d.sprints = l('sprints').filter(x => s(x.equipo)).map(x => ({ equipo: s(x.equipo), sprint: n(x.sprint), objetivo: s(x.objetivo), comprometidas: n(x.comprometidas), terminadas: n(x.terminadas), incremento: s(x.incremento), aceptado: !!x.aceptado, mejora: s(x.mejora), aplicada: !!x.aplicada }));
  d.alertas = l('alertas').filter(x => s(x.est)).map(x => ({ semana: n(x.semana) ?? 0, equipo: s(x.equipo), est: s(x.est), informa: s(x.informa), motivo: s(x.motivo), detalle: s(x.detalle), estado: s(x.estado) || 'Pendiente', nota: s(x.nota) }));
  d.justificadas = l('justificadas').filter(x => s(x.quien) && s(x.que)).map(x => ({ quien: s(x.quien), que: s(x.que) }));
  for (const [k, v] of Object.entries(o.decisiones || {})) if (v && n(v.nota) !== null) d.decisiones[k] = { nota: n(v.nota), fundamento: s(v.fundamento), sugerida: n(v.sugerida), corte: n(v.corte), fecha: s(v.fecha) };
  return d;
}

const ultimas = (lista, claves) => [...new Map(lista.map(x => [claves.map(k => x[k]).join('|'), x])).values()];

/** Filas de las pestañas (con encabezado) → datos. Las columnas de más se ignoran. */
export function desdeTablas(h) {
  const f = k => (h[k] || []).slice(1).filter(r => r.some(x => x !== '' && x !== null && x !== undefined));
  const v = f('Parametros').map(r => r[1]), o = { ...vacio(), param: {} };
  ETIQUETAS.forEach(([k], i) => { o.param[k] = v[i]; });
  o.param.lunes = typeof v[2] === 'number' ? new Date(Date.UTC(1899, 11, 30) + v[2] * 864e5).toISOString().slice(0, 10) : s(v[2]).slice(0, 10);
  const porNombre = Object.fromEntries(f('Parametros').map(r => [s(r[0]), r[1]]));
  DESCUENTOS.forEach(([k, t]) => { o.param[k] = porNombre[t]; });
  o.proyectos = f('Proyectos').map(r => ({ equipo: r[0], comision: r[1], proyecto: r[2], repo: r[3], tablero: r[4], diseno: r[5], produccion: r[6], lider: r[7], tecnica: r[8], gestion: r[9], reflexion: r[10], defensa: r[11], po: r[12], resumen: r[13] }));
  // Columnas optativas en Estudiantes: apellido, nombre, dni y correo
  const col = Object.fromEntries((h.Estudiantes[0] || []).map((t, i) => [s(t).toLowerCase(), i]));
  o.estudiantes = f('Estudiantes').map(r => ({ est: r[0], equipo: r[1], usuario: r[2], rol: r[3], apellido: r[col.apellido], nombre: r[col.nombre], dni: r[col.dni], correo: r[col.correo], revisar: r[col.revisar], comision: r[col.comision] }));
  o.semanal = f('Semanal').map(r => ({ semana: r[1], est: r[2], hice: r[3], enlace: r[4], bloqueo: si(r[5]), detalle: r[6], ia: r[7], proximo: r[8] }));
  o.github = f('GitHub').map(r => ({ semana: r[0], est: r[1], commits: r[2], pr: r[3], acceso: si(r[4]), dias: r[5], abiertos: r[6], revisiones: r[7] }));
  o.liderazgo = f('Liderazgo').map(r => ({ semana: r[1], evaluador: r[2], evaluado: r[3], puntaje: r[4], hecho: r[5] }));
  o.eval360 = f('Eval360').map(r => ({ evaluador: r[1], evaluado: r[2], cumplimiento: r[3], calidad: r[4], comunicacion: r[5], ayuda: r[6], esfuerzo: r[7], hecho: r[8] }));
  o.entregas = f('Entregas').map(r => ({ entrega: r[0], semana: r[1] }));
  o.presentadas = f('Entregas_equipo').map(r => ({ equipo: r[0], entrega: r[1], enlace: r[2], semana: r[3], estado: r[4] }));
  o.sprints = f('Sprints').map(r => ({ equipo: r[0], sprint: r[1], objetivo: r[2], comprometidas: r[3], terminadas: r[4], incremento: r[5], aceptado: si(r[6]), mejora: r[7], aplicada: si(r[8]) }));
  o.alertas = f('Alertas').map(r => ({ semana: r[0], equipo: r[1], est: r[2], informa: r[3], motivo: r[4], detalle: r[5], estado: r[6], nota: r[7] }));
  o.justificadas = f('Justificadas').map(r => ({ quien: r[0], que: r[1] }));
  o.decisiones = Object.fromEntries(f('Decisiones').map(r => [s(r[0]), { nota: r[1], fundamento: r[2], sugerida: r[3], corte: r[4], fecha: s(r[5]).slice(0, 10) }]));
  const d = validar(o);
  d.semanal = ultimas(d.semanal, ['semana', 'est']);
  return d;
}

/** Datos → filas. Un valor null indica "no tocar esta celda". */
export function aTablas(d) {
  const b = v => (v ? 'Sí' : 'No');
  return {
    Parametros: [...ETIQUETAS, ...DESCUENTOS].map(([k, t]) => [t, d.param[k]]),
    Proyectos: d.proyectos.map(x => [x.equipo, x.comision, x.proyecto, x.repo, x.tablero, x.diseno, x.produccion, x.lider, x.tecnica ?? '', x.gestion ?? '', x.reflexion ?? '', x.defensa ?? '', x.po || '', x.resumen || '']),
    Estudiantes: d.estudiantes.map(x => [x.est, x.equipo, x.usuario, x.rol, x.apellido || '', x.nombre || '', x.dni || '', x.correo || '', x.revisar || '', x.comision || '']),
    Semanal: d.semanal.map(x => [null, x.semana, x.est, x.hice, x.enlace, b(x.bloqueo), x.detalle, x.ia, x.proximo]),
    GitHub: d.github.map(x => [x.semana, x.est, x.acceso ? x.commits : '', x.acceso ? x.pr : '', x.acceso ? 'si' : 'no', x.dias ?? '', x.abiertos ?? '', x.revisiones ?? '']),
    Liderazgo: d.liderazgo.map(x => [null, x.semana, x.evaluador, x.evaluado, x.puntaje ?? '', x.hecho]),
    Eval360: d.eval360.map(x => [null, x.evaluador, x.evaluado, x.cumplimiento ?? '', x.calidad ?? '', x.comunicacion ?? '', x.ayuda ?? '', x.esfuerzo ?? '', x.hecho]),
    Entregas: d.entregas.map(x => [x.entrega, x.semana]),
    Entregas_equipo: d.presentadas.map(x => [x.equipo, x.entrega, x.enlace, x.semana ?? '', x.estado]),
    Sprints: d.sprints.map(x => [x.equipo, x.sprint, x.objetivo, x.comprometidas ?? '', x.terminadas ?? '', x.incremento, b(x.aceptado), x.mejora, b(x.aplicada)]),
    Alertas: d.alertas.map(x => [x.semana, x.equipo, x.est, x.informa, x.motivo, x.detalle, x.estado, x.nota]),
    Justificadas: d.justificadas.map(x => [x.quien, x.que]),
    Decisiones: Object.entries(d.decisiones).map(([k, x]) => [k, x.nota, x.fundamento, x.sugerida ?? '', x.corte ?? '', x.fecha]),
  };
}

export const claveFila = (hoja, f) => (HOJAS[hoja]?.clave || [0]).map(i => String(f[i] ?? '').trim()).join('|');

/** Filas que hay que poner o quitar para pasar de unas tablas a otras. */
export function diferencias(antes, ahora) {
  const r = {};
  for (const k of Object.keys(ahora)) {
    const a = new Map((antes[k] || []).map(f => [claveFila(k, f), JSON.stringify(f)])), n = new Map(ahora[k].map(f => [claveFila(k, f), f]));
    const poner = [...n].filter(([c, f]) => a.get(c) !== JSON.stringify(f)).map(x => x[1]), quitar = [...a.keys()].filter(c => !n.has(c));
    if (poner.length || quitar.length) r[k] = { poner, quitar };
  }
  return r;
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
