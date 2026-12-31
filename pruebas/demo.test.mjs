import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMOS, crearDemo, informesDemo } from '../js/demo.js';
import { analizar, evaluar, datosFaltantes } from '../js/scrum.js';
import { controlar } from '../js/motor.js';
import { enlaceValido, sumarCurso } from '../js/cursos.js';

test('Las dos demos son completas, repetibles y muestran cada caso', () => {
  for (const k of Object.keys(DEMOS)) {
    const d = crearDemo(k), a = analizar(d), r = evaluar(d), l = informesDemo(d, 10);
    assert.deepEqual(crearDemo(k), d); assert.deepEqual(controlar(d), []); assert.deepEqual(datosFaltantes(d), []);
    assert.equal(new Set(d.estudiantes.map(s => s.apellido + s.nombre)).size, d.estudiantes.length);
    assert.ok(a['C1-2'].reparto.concentrado); assert.ok(a['C1-3'].frenado); assert.equal(a['C2-1'].inactivos.length, 1); assert.ok(a['C2-2'].entregas.vencidas.length); assert.equal(a['C1-1'].scrum.estado, 'Verde');
    assert.ok(Object.values(r.equipos).every(e => e.nota !== null)); assert.ok(d.estudiantes.every(s => /@example\.com$/.test(s.correo) && s.dni.startsWith('000000')));
    assert.equal(l.length, d.estudiantes.length); assert.ok(l.every(x => !/undefined|null|NaN/.test(x.texto)));
    assert.ok(l.filter(x => /Un buen paso|Contaste|No se ven/.test(x.texto)).length === l.length, 'los textos pasan los controles');
  }
});
test('Solo se conectan paneles de Apps Script', () => {
  const id = 'AKfycb' + 'x'.repeat(40);
  for (const u of [`https://script.google.com/macros/s/${id}/exec`, `https://script.google.com/macros/u/2/s/${id}/exec?x=1`]) assert.ok(enlaceValido(u), u);
  for (const u of ['', 'javascript:alert(1)', `http://script.google.com/macros/s/${id}/exec`, `https://script.google.com.evil.com/macros/s/${id}/exec`, 'https://docs.google.com/x', `https://script.google.com@evil.com/macros/s/${id}/exec`]) assert.equal(enlaceValido(u), '', u);
  assert.equal(sumarCurso([{ materia: 'A', enlace: '1' }], 'a', '2').length, 1);
});
