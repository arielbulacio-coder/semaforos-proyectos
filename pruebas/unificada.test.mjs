// Datos inventados con las mismas formas de escribir que aparecen en una planilla real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerIntegrantes, asignarCorreos, leerUnificada, combinar } from '../js/unificada.js';
import { desdeTablas, aTablas, diferencias, HOJAS, ETIQUETAS } from '../js/tablas.js';
import { vacio } from '../js/motor.js';
import { limpiarRepo } from '../js/github.js';

const quienes = t => leerIntegrantes(t).map(p => `${p.apellido}/${p.nombre}/${p.rol}${p.revisar ? '/?' : ''}`);
test('Lee integrantes escritos de distintas formas', () => {
  assert.deepEqual(quienes('Ana Paz (Scrum Master), Bruno Sosa(DEV, QA)\nCarolina Da Silva (DEV)'), ['Paz/Ana/Scrum Master', 'Sosa/Bruno/DEV, QA', 'Da Silva/Carolina/DEV']);
  assert.deepEqual(quienes('Paz Ana, Sosa Bruno , Vega Juan Pablo.'), ['Paz/Ana/', 'Sosa/Bruno/', 'Vega/Juan Pablo/']);
  assert.deepEqual(quienes('Ana \nPaz, Bruno Sosa  '), ['Paz/Ana/', 'Sosa/Bruno/']);
  assert.deepEqual(quienes('Ana Paz (PO)Bruno Sosa (SM)\n\nDevs\nLucía Vega (Front)'), ['Paz/Ana/PO', 'Sosa/Bruno/SM', 'Vega/Lucía/Front']);
  assert.deepEqual(quienes('Xoana Wqrt'), ['Wqrt/Xoana//?']);
});
test('Asigna correos solo si no hay dudas', () => {
  const p = leerIntegrantes('Ana Paz, Bruno Sosa, Bruno Vega'), sobran = asignarCorreos(p, 'anapaz@example.com; brunososa@example.com, zz9@example.com');
  assert.deepEqual(p.map(x => x.correo), ['anapaz@example.com', 'brunososa@example.com', '']);
  assert.deepEqual(sobran, ['zz9@example.com']);
  const q = leerIntegrantes('Bruno Sosa, Bruno Vega'); asignarCorreos(q, 'bruno@example.com');
  assert.deepEqual(q.map(x => x.correo), ['', '']);
});
const c = (v, url = '') => ({ v, url });
const hoja = gente => [{ nombre: ' Comisión 4', filas: [[c('Título')], ['Nro de equipo', 'Integrantes y Roles Scrum', 'Mails', 'Nombre App', 'Link de repositorio Github'].map(x => c(x)),
  [c('1.0'), c(gente), c('anapaz@example.com'), c('  "Huerta"'), c('Mi repo', 'https://github.com/o/r/tree/dev')], [c('2'), c('Leo Díaz'), c(''), c('Abandonaron?'), c('')]] }];
test('Combina sin borrar ni pisar', () => {
  const d = vacio();
  let r = combinar(d, leerUnificada(hoja('Ana Paz (SM), Bruno Sosa')));
  assert.deepEqual([r.equipos, r.estudiantes, r.avisos.length], [1, 2, 1]);
  assert.deepEqual([d.proyectos[0].equipo, d.proyectos[0].proyecto, d.proyectos[0].lider, limpiarRepo(d.proyectos[0].repo)], ['C4-1', 'Huerta', 'E1', 'o/r']);
  Object.assign(d.estudiantes[0], { dni: '123', apellido: 'Paz Ruiz' }); d.proyectos[0].tecnica = 3;
  r = combinar(d, leerUnificada(hoja('Ana Paz (SM), Carla Vega')));
  assert.deepEqual([r.equipos, r.estudiantes, r.avisos.length], [0, 1, 2]);
  assert.deepEqual([d.estudiantes.length, d.estudiantes[0].apellido, d.estudiantes[0].dni, d.proyectos[0].tecnica], [3, 'Paz Ruiz', '123', 3]);
});
test('Las tablas van y vuelven sin perder datos', () => {
  const d = vacio();
  combinar(d, leerUnificada(hoja('Ana Paz (SM), Bruno Sosa')));
  d.param.lunes = '2027-03-01';
  d.semanal.push({ semana: 4, est: 'E1', hice: 'x', enlace: '', bloqueo: true, detalle: 'y', ia: '', proximo: '' });
  d.decisiones.E1 = { nota: 8, fundamento: 'z', sugerida: null, corte: 4, fecha: '2027-04-01' };
  const t = aTablas(d), h = Object.fromEntries(Object.entries(t).map(([k, f]) => [k, [k === 'Parametros' ? ['parametro', 'valor'] : HOJAS[k].col, ...f]]));
  assert.deepEqual(desdeTablas(h), d); assert.equal(t.Parametros.length, ETIQUETAS.length + 10);
  assert.deepEqual(diferencias(t, aTablas(d)), {});
  const antes = structuredClone(t); d.estudiantes.pop(); d.semanal[0].hice = 'otro';
  const q = diferencias(antes, aTablas(d));
  assert.deepEqual([Object.keys(q).sort(), q.Estudiantes.quitar, q.Semanal.poner.length], [['Estudiantes', 'Semanal'], ['E2'], 1]);
});
