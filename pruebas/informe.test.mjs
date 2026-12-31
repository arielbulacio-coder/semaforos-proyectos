import test from 'node:test';
import assert from 'node:assert/strict';
import { crearDemo } from '../js/demo.js';
import { contexto, informeEstudiante, informeEquipo, informeGeneral, aTexto, leerCorreos } from '../js/informe.js';

test('La versión para estudiantes no lleva notas, semáforos, avisos ni datos de terceros', () => {
  for (const k of ['moviles', 'web']) {
    const d = crearDemo(k), c = contexto(d, 10);
    for (const s of d.estudiantes.filter(x => x.rol !== 'Baja')) {
      const t = aTexto(informeEstudiante(d, s.est, c, false));
      assert.ok(!/nota|sem[aá]foro|rojo|amarillo|factor|descuenta|promedio|DNI|@/i.test(t), t);
      for (const o of d.estudiantes) if (o !== s && o.apellido !== s.apellido) assert.ok(!t.includes(o.apellido), o.apellido);
      assert.ok(!/undefined|NaN|null|\[object/.test(t + aTexto(informeEstudiante(d, s.est, c, true))));
    }
    for (const e of d.proyectos) {
      const t = aTexto(informeEquipo(d, e.equipo, c, false)), x = aTexto(informeEquipo(d, e.equipo, c, true));
      assert.ok(!/nota|sem[aá]foro|rojo|amarillo|descuenta|Cada integrante/i.test(t), t);
      assert.ok(/Nota grupal sugerida/.test(x) && /CADA INTEGRANTE/.test(x) && !/undefined|NaN|null|\[object/.test(t + x));
    }
  }
});
test('El informe general respeta la comisión', () => {
  const d = crearDemo('moviles'), c = contexto(d, 10), filas = i => i.partes[2].tabla.filas.length;
  assert.equal(filas(informeGeneral(d, '', c)), d.estudiantes.length);
  assert.equal(filas(informeGeneral(d, 'Comisión 1', c)), d.estudiantes.filter(s => s.comision === 'Comisión 1').length);
});
test('Lista de correos', () => {
  assert.deepEqual(leerCorreos('A@x.com, b@y.org;a@x.com\nmal'), { correos: ['a@x.com', 'b@y.org'], malos: ['mal'] });
});
