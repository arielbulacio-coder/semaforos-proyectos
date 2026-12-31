// Compara el motor con los resultados de la planilla. Se ejecuta con: node --test pruebas/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcular, controlar, factor } from '../js/motor.js';
import { validar, csv, leerPersona } from '../js/datos.js';

const leer = f => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const d = validar(leer('../datos/ejemplo.json'));
const igual = (a, b, t) => {
  if (b === null || b === '') return assert.ok(a === null || a === '', `${t}: ${a} no está vacío`);
  if (typeof b === 'number') return assert.ok(Math.abs(a - b) < 1e-6, `${t}: ${a} ≠ ${b}`);
  assert.equal(a, b, t);
};

for (const e of leer('./esperado.json')) test('Corte en la semana ' + e.corte, () => {
  const r = calcular(d, e.corte);
  for (const [w, c, estado, motivo, q] of e.semanas) {
    const f = r.estudiantes[c].filas.find(x => x.semana === w);
    igual(f.estado, estado, c + w); igual(f.motivo, motivo, c + w); igual(f.cumplimiento, q, c + w);
  }
  for (const [c, ...v] of e.individual) {
    const x = r.estudiantes[c];
    [x.contribucion, x.pares, x.evaluaciones, x.esfuerzo, x.lider, x.puntaje, x.factor, x.notaGrupal, x.sugerida, x.colorNota, x.revisar || 'Sin observaciones']
      .forEach((a, i) => igual(a, v[i], `${c} columna ${i}`));
  }
  for (const [n, color, nota, col] of e.equipos) { const q = r.equipos[n]; igual(q.colorNota, color, n); igual(q.nota, nota, n); igual(q.colaboracion, col, n); }
  for (const [n, est, , v, a, ro, p, i, b] of e.semaforo) { const q = r.equipos[n]; assert.deepEqual([q.estado, q.verdes, q.amarillos, q.rojos, q.pendientes, q.informes, q.bloqueos], [est, v, a, ro, p, i, b], n); }
});

test('El factor no tiene saltos', () => {
  for (let k = 1; k < 5; k += 0.001) assert.ok(factor(k + 0.001) - factor(k) >= 0 && factor(k + 0.001) - factor(k) < 0.001);
});
test('El ejemplo no tiene errores de carga y un curso vacío no falla', () => {
  assert.deepEqual(controlar(d), []);
  const v = validar({ proyectos: [{ equipo: 'X' }], estudiantes: [{ est: 'X1', equipo: 'X' }] });
  assert.equal(calcular(v).equipos.X.nota, null);
  assert.ok(controlar(v).length > 0);
});
test('Los datos ajenos se rechazan y el CSV no ejecuta fórmulas', () => {
  assert.throws(() => validar({ hola: 1 }));
  assert.ok(csv([['=1+1']]).includes("'=1+1"));
});
test('Las listas pegadas se leen con o sin código', () => {
  const p = { apellido: 'Pérez Gil', nombre: 'Ana', dni: '12345678', usuario: 'ana' };
  assert.deepEqual(leerPersona('Pérez Gil, Ana, 12.345.678, @ana'), { est: '', ...p });
  assert.deepEqual(leerPersona('Pérez Gil\tAna\t12345678\tana'), { est: '', ...p });
  assert.deepEqual(leerPersona('X9; Pérez Gil; Ana; 12345678; ana'), { est: 'X9', ...p });
  assert.equal(leerPersona('A1, Pérez Gil, Ana', new Set(['A1'])).apellido, 'Pérez Gil');
  assert.equal(leerPersona('  '), null);
});
