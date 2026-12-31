import test from 'node:test';
import assert from 'node:assert/strict';
import { vacio, calcular } from '../js/motor.js';
import { validar } from '../js/tablas.js';
import { analizar, evaluar, faltas, datosFaltantes, seFreno, sprintDe, hayTraba, sinNombres, datosInforme, textoSeguro, armarCorreo, ENTREGAS } from '../js/scrum.js';

const curso = () => validar({ ...vacio(), param: { ini: 4, act: 5 }, entregas: ENTREGAS.map(([entrega, semana]) => ({ entrega, semana })),
  proyectos: [{ equipo: 'C2-1', lider: 'E1', po: 'E2', repo: 'o/r', tablero: 'https://example.com/t' }],
  estudiantes: [['E1', 'Paz', 'Ana'], ['E2', 'Sosa', 'Bruno'], ['E3', 'Vega', 'Carla'], ['E4', 'Luna', 'Diego']].map(([est, apellido, nombre]) => ({ est, apellido, nombre, equipo: 'C2-1', usuario: 'u' + est, dni: '1234567' + est[1], correo: est + '@example.com' })),
  semanal: ['E1', 'E2', 'E3', 'E4'].flatMap(est => [4, 5].map(semana => ({ est, semana, hice: 'Pantalla con Bruno Sosa', proximo: 'Probar' }))),
  liderazgo: [4, 5].map(semana => ({ semana, evaluador: 'E1', evaluado: 'E2', puntaje: 5 })),
  github: ['E1', 'E2', 'E3', 'E4'].flatMap(est => [4, 5].map(semana => ({ est, semana, commits: est === 'E1' ? 9 : 1, pr: 1, acceso: true }))),
  sprints: [{ equipo: 'C2-1', sprint: 1, objetivo: 'Registro', incremento: 'https://example.com/i', aceptado: true, mejora: 'Avisar antes' }] });

test('Scrum: sprints de dos semanas y requisitos', () => {
  assert.deepEqual([3, 4, 5, 6, 15, 16].map(w => sprintDe({ ini: 4 }, w)), [0, 1, 1, 2, 6, 6]);
  const d = curso(); let a = analizar(d)['C2-1'];
  assert.deepEqual([a.scrum.puntos, a.scrum.estado, a.scrum.cerrados, a.scrum.faltan], [1, 'Verde', 1, []]);
  assert.deepEqual([a.reparto.concentrado, a.entregas.vencidas], [true, ['Requerimientos', 'Prototipos']]);
  d.proyectos[0].po = 'E1'; a = analizar(d)['C2-1'];
  assert.equal(a.scrum.estado, 'Rojo'); assert.ok(a.entregas.vencidas.includes('Equipo Scrum completo')); assert.ok(a.falta.includes('Scrum Master y Product Owner'));
  d.presentadas.push({ equipo: 'C2-1', entrega: 'Repositorio de GitHub', enlace: '', estado: 'No abre' });
  assert.ok(analizar(d)['C2-1'].entregas.vencidas.includes('Repositorio de GitHub'));
});
test('Detecta cuando un equipo se frena', () => {
  assert.equal(seFreno([10, 12, 2, 1]), true); assert.equal(seFreno([10, 12, 8, 6]), false); assert.equal(seFreno([1, 1, 0, 0]), false); assert.equal(seFreno([10, 0]), false);
});
test('Distingue una traba de una respuesta vacía', () => {
  for (const t of ['', 'No', 'Nada.', 'ninguna', 'Sin trabas', 'Por ahora nada', '-', 'No, todo bien', 'No tuve problemas esta semana']) assert.equal(hayTraba(t), false, t);
  for (const t of ['No me anda la base', 'Nadie responde', 'La API']) assert.equal(hayTraba(t), true, t);
});
test('La IA no recibe datos personales y sus textos se controlan', () => {
  const d = curso(), r = calcular(d), datos = datosInforme(d, r, analizar(d), 'C2-1', 5), j = JSON.stringify(datos);
  assert.ok(!/Ana|Paz|Bruno|Sosa|Carla|Luna|Diego|1234567|example\.com|"uE/.test(j), j);
  const m = datos.integrantes[0];
  assert.ok(textoSeguro(d, 'Hiciste 9 commits esta semana.', m));
  for (const t of ['Tu nota va a bajar.', 'Hiciste 47 commits.', 'Trabajaste más que E2.', 'Estás en rojo.', 'Entrá a https://x.com', '']) assert.equal(textoSeguro(d, t, m), '', t);
  const ia = { equipo: 'Avanzaron con el registro.', siguiente: 'Cierren la revisión.', integrantes: [{ codigo: 'E1', mensaje: 'Hiciste 9 commits.' }, { codigo: 'E2', mensaje: 'Menos que E1.' }] };
  const uno = armarCorreo(d, datos, 'E1', ia, [['Avance semanal', 'https://example.com/f']]), dos = armarCorreo(d, datos, 'E2', ia, []), sin = armarCorreo(d, datos, 'E3', null, []);
  assert.ok(uno.texto.startsWith('Hola, Ana:') && uno.texto.includes('Hiciste 9 commits.') && uno.origen === 'Datos e IA');
  assert.ok(!dos.texto.includes('Menos que')); assert.equal(sin.origen, 'Datos'); assert.ok(!/inteligencia/.test(sin.texto));
  assert.ok(sinNombres(d, 'Escribile a ana@example.com o a ANA PAZ') === 'Escribile a [correo] o a E1');
});
test('Tamaño del equipo, bajas y personas sin actividad', () => {
  const d = curso(); d.proyectos[0].proyecto = 'Huerta'; d.proyectos[0].resumen = 'Una app'; d.proyectos[0].comision = 'Comisión 2';
  assert.deepEqual(datosFaltantes(d), []);
  d.estudiantes[3].usuario = ''; d.estudiantes[2].equipo = '';
  assert.deepEqual(datosFaltantes(d), ['C2-1: tiene 3 integrantes. Tienen que ser entre 4 y 6', 'C2-1, Luna, Diego: falta usuario de GitHub']);
  d.estudiantes[2].equipo = 'C2-1'; d.semanal = d.semanal.filter(x => x.est !== 'E4'); d.github.filter(x => x.est === 'E4').forEach(x => { x.commits = 0; x.pr = 0; });
  assert.deepEqual(analizar(d)['C2-1'].inactivos, ['E4']); assert.ok(analizar(d)['C2-1'].scrum.puntos < 1);
  d.github.filter(x => x.est === 'E4').forEach(x => { x.acceso = false; }); assert.deepEqual(analizar(d)['C2-1'].inactivos, []);
  d.estudiantes[3].rol = 'Baja'; const a = analizar(d)['C2-1'];
  assert.equal(a.scrum.puntos, 1); assert.ok(!a.entregas.vencidas.includes('Equipo Scrum completo')); assert.equal(calcular(d).equipos['C2-1'].integrantes.length, 3);
});
test('Descuentos: tolerancia, atraso, faltantes, topes y justificaciones', () => {
  const d = curso(); d.proyectos[0] = { ...d.proyectos[0], tecnica: 4, gestion: 2, reflexion: 0.5, defensa: 1 };
  const base = evaluar(d).equipos['C2-1'].nota;
  assert.equal(base, calcular(d).equipos['C2-1'].nota, 'apagado no cambia nada');
  d.param.pz = 1;
  d.presentadas.push({ equipo: 'C2-1', entrega: 'Requerimientos', enlace: 'https://example.com/r', semana: 7, estado: 'Abre' });
  d.semanal = d.semanal.filter(x => x.est !== 'E3'); d.liderazgo = d.liderazgo.filter(x => x.semana !== 5);
  d.eval360 = [{ evaluador: 'E1', evaluado: 'E2' }];
  let f = faltas(d);
  assert.deepEqual(f.equipos['C2-1'].lista.map(x => [x.que, x.puntos]), [['Requerimientos', 0.2], ['Prototipos', 0.5]]);
  assert.deepEqual(f.personas.E3.lista.map(x => x.puntos), [0, 0.1, 0.5]);
  assert.deepEqual(f.personas.E1.lista.map(x => x.que), ['Planilla del Scrum Master de la semana 5']);
  assert.ok(Math.abs(evaluar(d).equipos['C2-1'].nota - (base - 0.7)) < 1e-9);
  d.justificadas = [{ quien: 'C2-1', que: 'Prototipos' }, { quien: 'E3', que: 'Avance de la semana 4' }];
  f = faltas(d); assert.ok(Math.abs(f.equipos['C2-1'].total - 0.2) < 1e-9); assert.ok(Math.abs(f.personas.E3.total - 0.5) < 1e-9, String(f.personas.E3.total));
  d.param.zg = 0.1; assert.equal(faltas(d).equipos['C2-1'].total, 0.1);
  d.estudiantes[0].rol = 'Baja'; assert.ok(!faltas(d).equipos['C2-1'].lista.some(x => x.que === 'Equipo Scrum completo'));
  const c = armarCorreo(d, datosInforme(d, calcular(d), analizar(d), 'C2-1', 5), 'E3', null, [], { propias: faltas(d).personas.E3, equipo: faltas(d).equipos['C2-1'] }).texto;
  assert.ok(c.includes('Evaluación 360 final: sin responder') && !c.includes('Prototipos: sin') && !/nota/i.test(c), c);
  assert.ok(!armarCorreo(d, datosInforme(d, calcular(d), analizar(d), 'C2-1', 5), 'E2', null, [], { propias: { lista: [] }, equipo: { lista: [] } }).texto.includes('INCUMPLIMIENTOS'));
});
