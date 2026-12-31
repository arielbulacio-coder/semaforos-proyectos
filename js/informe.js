/** Informes detallados por estudiante, por equipo y generales. Devuelve partes que se muestran en pantalla o se pasan a texto. No usa la red. */
import { analizar, evaluar, hayTraba, verDni } from './scrum.js';

const n2 = v => (v === null || v === undefined ? '—' : v.toFixed(2).replace('.', ',')), pc = v => (v === null || v === undefined ? '—' : Math.round(v * 100) + ' %');
const quien = s => [s?.apellido, s?.nombre].filter(Boolean).join(', ') || s?.est || '';
const persona = (d, c) => d.estudiantes.find(s => s.est === c);
const sino = v => (v ? 'Sí' : 'No');
export const contexto = (d, w) => ({ w, r: evaluar(d, w), a: analizar(d, w) });
const pendientes = f => (f?.lista || []).filter(x => !x.justificada).map(x => `${x.que}: ${x.detalle}`);
const descuentos = f => (f?.lista || []).map(x => `${x.que}: ${x.detalle}. ${x.justificada ? 'Justificada' : 'Descuenta ' + n2(x.puntos)}`);

/** completo = versión del docente, con semáforos, notas y evaluaciones. La otra no lleva nada de eso. */
export function informeEstudiante(d, est, c, completo) {
  const s = persona(d, est), x = c.r.estudiantes[est], e = d.proyectos.find(y => y.equipo === s.equipo), partes = [], w = c.w;
  const miEq = e ? c.r.equipos[e.equipo] : null, m = miEq?.integrantes.find(y => y.est === est) || x, envios = d.semanal.filter(y => y.est === est && y.semana <= w).sort((a, b) => b.semana - a.semana);
  const resp360 = d.eval360.some(y => y.evaluador === est), gh = d.github.filter(y => y.est === est && y.semana <= w && y.acceso), t = k => gh.reduce((a, y) => a + (y[k] || 0), 0);
  partes.push({ t: 'Datos', datos: [['Comisión', s.comision || e?.comision || '—'], ['Equipo', e ? `${e.equipo} ${e.proyecto}`.trim() : 'Sin equipo'], ['Rol', s.rol || '—'], ['Usuario de GitHub', s.usuario || 'Falta'], ...(completo ? [['DNI', verDni(s.dni) || 'Falta'], ['Correo', s.correo || 'Falta']] : [])] });
  if (completo) partes.push({ t: 'Situación', datos: [['Semáforo', `${x.estado}. ${x.motivo}`], ...(e ? [['Nota grupal sugerida', n2(miEq.nota)], ['Factor individual', n2(m.factor)], ['Descuento por incumplimientos', n2(m.faltas?.total || 0)], ['Nota individual sugerida', n2(m.sugerida)]] : [])] });
  partes.push({ t: 'Aportes en GitHub', datos: gh.length ? [['Commits', x.commits], ['PR aprobados', x.pr], ['PR abiertos', t('abiertos')], ['Revisiones a compañeros', t('revisiones')], ['Días con commits', t('dias')]] : [['Aportes', 'No se pudieron leer']] });
  partes.push({ t: 'Semana por semana', tabla: { cab: ['Semana', 'Commits', 'PR aprobados', 'Avance respondido', ...(completo ? ['Scrum Master, de 1 a 5', 'Semáforo'] : [])], filas: x.filas.map(f => [f.semana, f.acceso ? f.commits : '—', f.acceso ? f.pr : '—', sino(f.informe), ...(completo ? [f.lider === null ? '—' : n2(f.lider), f.estado] : [])]) } });
  partes.push({ t: 'Avances semanales', lista: envios.length ? envios.slice(0, completo ? 99 : 4).map(y => `Semana ${y.semana}. Hizo: ${y.hice || '—'}. Iba a hacer: ${y.proximo || '—'}.${y.bloqueo && hayTraba(y.detalle) ? ` Traba: ${y.detalle}.` : ''}`.replace(/\.\.+/g, '.')) : ['No hay avances respondidos.'] });
  const f = completo ? descuentos(m.faltas) : pendientes(m.faltas);
  partes.push({ t: 'Incumplimientos', lista: f.length ? f : ['No hay.'] });
  if (d.eval360.length) partes.push({ t: 'Evaluación 360', datos: [['Respondió', sino(resp360)], ...(completo ? [['Evaluaciones recibidas', m.evaluaciones ?? 0], ['Promedio de sus compañeros, de 1 a 5', n2(m.pares)], ['Esfuerzo que le asignan', m.esfuerzoPct === null || m.esfuerzoPct === undefined ? '—' : Math.round(m.esfuerzoPct) + ' de 100'], ['Lo que escribió', d.eval360.find(y => y.evaluador === est && y.evaluado === est)?.hecho || '—']] : [])] });
  if (completo) { const al = d.alertas.filter(y => y.est === est).map(y => `Semana ${y.semana}: ${y.motivo}. ${y.estado}.${y.nota ? ' ' + y.nota : ''}`); if (al.length) partes.push({ t: 'Avisos del equipo', lista: al }); }
  return { titulo: quien(s), sub: `Informe individual, hasta la semana ${w}`, partes };
}

export function informeEquipo(d, eq, c, completo) {
  const e = c.r.equipos[eq], x = c.a[eq], w = c.w, partes = [], n = k => quien(persona(d, k)) || 'Falta', sp = d.sprints.filter(y => y.equipo === eq).sort((a, b) => a.sprint - b.sprint);
  partes.push({ t: 'Datos', datos: [['Comisión', e.comision || '—'], ['Aplicación', e.proyecto || 'Falta'], ['Resumen', e.resumen || 'Falta'], ['Scrum Master', n(e.lider)], ['Product Owner', n(e.po)], ['Integrantes', e.integrantes.map(y => n(y.est)).join('; ') || '—']] });
  if (completo) partes.push({ t: 'Situación', datos: [['Semáforo', `${e.estado}: ${e.verdes} en verde, ${e.amarillos} en amarillo, ${e.rojos} en rojo`], ['Colaboración, de 0 a 2,5', n2(e.colaboracion)], ['Descuento por incumplimientos', n2(e.faltas.total)], ['Nota grupal sugerida', n2(e.nota)]] });
  partes.push({ t: `Scrum: ${pc(x.scrum.puntos)} de cumplimiento`, lista: x.scrum.faltan.length ? x.scrum.faltan.map(y => 'Falta: ' + y) : ['Está al día.'] });
  if (sp.length) partes.push({ t: 'Sprints', tabla: { cab: ['Sprint', 'Objetivo', 'Tareas', 'Incremento', 'Mejora acordada'], filas: sp.map(y => [y.sprint, y.objetivo || '—', `${y.terminadas ?? '—'} de ${y.comprometidas ?? '—'}`, y.incremento ? (y.aceptado ? 'Aceptado' : 'Sin aceptar') : '—', y.mejora || '—']) } });
  if (x.entregas.lista.length) partes.push({ t: `Entregas: ${x.entregas.hechas} de ${x.entregas.total}`, tabla: { cab: ['Entrega', 'Semana límite', 'Estado', 'Enlace'], filas: x.entregas.lista.map(y => [y.entrega, y.semana, y.hecha ? (y.presentada > y.semana ? `Presentada en la semana ${y.presentada}` : 'Presentada') : y.vencida ? (y.enlace ? 'El enlace no se puede abrir' : 'Vencida') : 'Pendiente', y.enlace || '—']) } });
  const avisos = [x.reparto.concentrado && 'Los commits están concentrados en una persona.', x.frenado && 'La actividad bajó mucho en las últimas dos semanas.'].filter(Boolean);
  partes.push({ t: 'Aportes en GitHub', datos: [['Commits', e.commits], ['PR aprobados', e.pr]], lista: avisos });
  if (completo) partes.push({ t: 'Cada integrante', tabla: { cab: ['Estudiante', 'Commits', 'PR', 'Avances', '360', 'Semáforo', 'Descuento', 'Nota sugerida'], filas: e.integrantes.map(y => [n(y.est), y.commits, y.pr, `${y.filas.filter(f => f.informe).length} de ${y.filas.length}`, d.eval360.some(z => z.evaluador === y.est) ? 'Respondió' : '—', y.estado, n2(y.faltas.total), n2(y.sugerida)]) } });
  const f = completo ? descuentos(e.faltas) : pendientes(e.faltas);
  partes.push({ t: 'Incumplimientos del equipo', lista: f.length ? f : ['No hay.'] });
  return { titulo: `${e.equipo} ${e.proyecto}`.trim(), sub: `Informe grupal, hasta la semana ${w}`, partes };
}

/** Todos los equipos y estudiantes, o los de una comisión. Siempre es para docentes. */
export function informeGeneral(d, com, c) {
  const eq = Object.values(c.r.equipos).filter(e => (!com || e.comision === com) && e.integrantes.length), m = eq.flatMap(e => e.integrantes.map(x => ({ ...x, e })));
  return { titulo: com || 'Todas las comisiones', sub: `Informe general, hasta la semana ${c.w}`, partes: [
    { t: 'Resumen', datos: [['Equipos', eq.length], ['Estudiantes', m.length], ['En verde', m.filter(x => x.estado === 'Verde').length], ['En amarillo', m.filter(x => x.estado === 'Amarillo').length], ['En rojo', m.filter(x => x.estado === 'Rojo').length], ['Avances de la semana', `${m.filter(x => x.filas[x.filas.length - 1]?.informe).length} de ${m.length}`]] },
    { t: 'Equipos', tabla: { cab: ['Equipo', 'Aplicación', 'Semáforo', 'Scrum', 'Entregas', 'Vencidas', 'Commits', 'PR', 'Nota sugerida'], ir: eq.map(e => ['equipo', e.equipo]), filas: eq.map(e => { const x = c.a[e.equipo]; return [e.equipo, e.proyecto, e.estado, pc(x.scrum.puntos), `${x.entregas.hechas} de ${x.entregas.total}`, x.entregas.vencidas.length, e.commits, e.pr, n2(e.nota)]; }) } },
    { t: 'Estudiantes', tabla: { cab: ['Estudiante', 'Equipo', 'Semáforo', 'Motivo', 'Commits', 'PR', 'Avances', 'Descuento', 'Nota sugerida'], ir: m.map(x => ['estudiante', x.est]), filas: m.map(x => [quien(persona(d, x.est)), x.e.equipo, x.estado, x.motivo, x.commits, x.pr, `${x.filas.filter(f => f.informe).length} de ${x.filas.length}`, n2(x.faltas.total), n2(x.sugerida)]) } },
  ] };
}

/** Versión para el cuerpo de un correo. Cada fila de una tabla queda en una línea con sus títulos. */
export function aTexto(i) {
  const l = [i.titulo, i.sub];
  for (const p of i.partes) {
    l.push('', p.t.toUpperCase());
    for (const [k, v] of p.datos || []) l.push(`${k}: ${v}`);
    for (const v of p.lista || []) l.push('- ' + v);
    for (const f of p.tabla?.filas || []) l.push('- ' + (/^\d+$/.test(f[0]) ? p.tabla.cab[0] + ' ' : '') + f[0] + '. ' + f.slice(1).map((v, k) => `${p.tabla.cab[k + 1]}: ${v}`).join('; '));
  }
  return l.join('\n');
}
/** Separa y valida una lista de correos escrita a mano. */
export function leerCorreos(t) {
  const l = [...new Set(String(t || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
  return { correos: l.filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)), malos: l.filter(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) };
}
