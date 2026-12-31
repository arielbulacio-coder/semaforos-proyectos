
/* ---------- Informes semanales ---------- */

const MODELO = 'claude-sonnet-5-6', RESERVA_CORREOS = 5;
const COL_INFORMES = ['semana', 'estudiante', 'asunto', 'texto', 'origen', 'estado', 'fecha'];

function guardarClaveClaude() {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt('Clave de la API de Claude', 'Creala en la consola de Claude, con un límite de gasto. Se guarda en las propiedades del script, no en la planilla. Dejalo vacío para borrarla.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const t = r.getResponseText().trim();
  if (t) propiedades_().setProperty('CLAUDE_KEY', t); else propiedades_().deleteProperty('CLAUDE_KEY');
  avisar_(t ? 'Clave guardada.' : 'Clave borrada. Los informes salen solo con los datos.');
}
function hojaInformes_() {
  const libro = SpreadsheetApp.getActive(), ya = libro.getSheetByName('Informes');
  if (ya) return ya;
  const h = libro.insertSheet('Informes');
  h.getRange(1, 1, 1, COL_INFORMES.length).setValues([COL_INFORMES]).setFontWeight('bold');
  h.setFrozenRows(1);
  return h;
}
const filasInformes_ = () => { const h = hojaInformes_(), n = h.getLastRow() - 1; return n > 0 ? h.getRange(2, 1, n, COL_INFORMES.length).getValues() : []; };
const activos_ = () => propiedades_().getProperty('ENVIOS') === 'si';

/** Comprueba que cada enlace entregado se pueda abrir sin iniciar sesión. */
function controlarEnlaces_(d) {
  d.proyectos.forEach(e => d.entregas.forEach(x => {
    const propio = x.entrega !== 'Repositorio de GitHub' && PROPIAS[x.entrega] ? e[PROPIAS[x.entrega]] : '';
    const ya = d.presentadas.find(y => y.equipo === e.equipo && y.entrega === x.entrega);
    if (propio && ya) ya.enlace = propio;
    if (propio && !ya) d.presentadas.push({ equipo: e.equipo, entrega: x.entrega, enlace: propio, semana: null, estado: '' });
  }));
  d.presentadas.filter(x => x.entrega !== 'Repositorio de GitHub').forEach(x => { // el repositorio se controla al leer GitHub
    if (!/^https?:/.test(x.enlace)) { x.estado = x.enlace ? 'No abre' : ''; return; }
    try {
      const r = UrlFetchApp.fetch(x.enlace, { muteHttpExceptions: true, followRedirects: false }), k = r.getResponseCode(), h = r.getHeaders(), a = String(h.Location || h.location || '');
      x.estado = /accounts\.google\.com|\/login|\/signin/i.test(a) || k === 401 ? 'Sin permiso' : k === 404 || k === 410 ? 'No abre' : k < 400 ? 'Abre' : 'Sin comprobar';
    } catch (err) { x.estado = /DNS|URL|direcci|v[áa]lid/i.test(err.message || '') ? 'No abre' : 'Sin comprobar'; } // una falla de la red no es un incumplimiento
  });
}

/** Pide un texto por equipo. Devuelve null si no hay clave, hay un error o la respuesta no sirve: el informe sale igual, solo con datos. */
function pedirTextos_(lista) {
  const clave = propiedades_().getProperty('CLAUDE_KEY');
  if (!clave) return lista.map(() => null);
  const pedido = datos => ({ url: 'https://api.anthropic.com/v1/messages', method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-api-key': clave, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: MODELO, max_tokens: 8000, system: INSTRUCCIONES, output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } }, messages: [{ role: 'user', content: 'Datos de la semana, en JSON:\n' + JSON.stringify(datos) }] }) });
  const leer = r => {
    if (r.getResponseCode() !== 200) return { error: r.getResponseCode() };
    const j = JSON.parse(r.getContentText()), t = (j.content || []).filter(b => b.type === 'text').pop();
    if (j.stop_reason !== 'end_turn' || !t) return { error: j.stop_reason };
    try { return JSON.parse(t.text); } catch (e) { return { error: 'formato' }; }
  };
  let r;
  try { r = UrlFetchApp.fetchAll(lista.map(pedido)).map(leer); } catch (e) { r = lista.map(() => ({ error: 'conexión' })); }
  if (r.some(x => [429, 500, 529].indexOf(x.error) >= 0)) {
    Utilities.sleep(20000);
    r = r.map((x, i) => { if ([429, 500, 529].indexOf(x.error) < 0) return x; try { return leer(UrlFetchApp.fetchAll([pedido(lista[i])])[0]); } catch (e) { return x; } });
  }
  const errores = r.filter(x => x.error).map(x => x.error);
  if (errores.length) propiedades_().setProperty('ERROR_CLAUDE', String(errores[0])); else propiedades_().deleteProperty('ERROR_CLAUDE');
  return r.map(x => (x.error ? null : x));
}

function iniciarInformes_(semana) {
  const d = datos_();
  if (semana < 1) throw new Error('Todavía no empezó el curso');
  conTurno_(() => { const antes = aTablas(d); controlarEnlaces_(d); aplicar_(diferencias(antes, aTablas(d))); resultados_(); });
  quitarPruebas_(semana);
  propiedades_().setProperties({ SEMANA_INFORMES: String(semana), COLA_INFORMES: JSON.stringify(d.proyectos.map(e => e.equipo)) });
  return seguirInformes();
}
/** Los informes de prueba se pueden volver a generar. Los enviados o pendientes no se tocan. */
function quitarPruebas_(w) {
  const h = hojaInformes_(), f = filasInformes_(), quedan = f.filter(x => !(Number(x[0]) === w && (x[5] === 'Prueba' || x[5] === 'Sin correo')));
  if (quedan.length === f.length) return;
  h.getRange(2, 1, f.length, COL_INFORMES.length).clearContent();
  if (quedan.length) h.getRange(2, 1, quedan.length, COL_INFORMES.length).setValues(quedan.map(x => x.map(celda_)));
}
function generarInformes() {
  quitarActivador_('generarInformes');
  const w = Number(propiedades_().getProperty('SEMANA_INFORMES'));
  if (w) iniciarInformes_(w);
}
function seguirInformes() {
  quitarActivador_('seguirInformes');
  const p = propiedades_(), cola = JSON.parse(p.getProperty('COLA_INFORMES') || '[]'), w = Number(p.getProperty('SEMANA_INFORMES')), inicio = Date.now(), d = datos_(), r = calcular(d, w), a = analizar(d, w), enlaces = precargador_(d), materia = materia_(), pend = d.param.pz ? faltas(d, w) : null;
  const hechos = {}; filasInformes_().forEach(f => { hechos[f[0] + '|' + f[1]] = true; });
  let nuevos = 0;
  while (cola.length && Date.now() - inicio < LIMITE_MS - 60000) {
    const tanda = cola.splice(0, 5).filter(e => r.equipos[e] && r.equipos[e].integrantes.length), datos = tanda.map(e => datosInforme(d, r, a, e, w)), textos = pedirTextos_(datos), filas = [];
    tanda.forEach((e, i) => r.equipos[e].integrantes.forEach(m => {
      if (hechos[w + '|' + m.est]) return; // nunca se envía dos veces el mismo informe
      const s = d.estudiantes.find(x => x.est === m.est), c = armarCorreo(d, datos[i], m.est, textos[i], enlaces(s), pend && { propias: pend.personas[m.est], equipo: pend.equipos[e] });
      filas.push([w, m.est, 'Informe de la semana ' + w + ' · ' + (r.equipos[e].proyecto || e) + (materia ? ' · ' + materia : ''), c.texto, c.origen, !s.correo ? 'Sin correo' : activos_() ? 'Pendiente' : 'Prueba', new Date()]);
    }));
    if (filas.length) { const h = hojaInformes_(), n = h.getLastRow() + 1; if (h.getMaxRows() < n + filas.length) h.insertRowsAfter(h.getMaxRows(), filas.length + 1); h.getRange(n, 1, filas.length, COL_INFORMES.length).setValues(filas.map(f => f.map(celda_))); nuevos += filas.length; }
    p.setProperty('COLA_INFORMES', JSON.stringify(cola));
  }
  if (cola.length) { ScriptApp.newTrigger('seguirInformes').timeBased().after(60000).create(); return { nuevos: nuevos, faltan: cola.length }; }
  p.deleteProperty('COLA_INFORMES');
  resumenDocente_(d, r, a, w);
  if (p.getProperty('VISTA')) actualizarVista_(d, a);
  enviarCola_();
  return { nuevos: nuevos, faltan: 0 };
}

/** Google limita los correos por día: envía lo que puede y sigue al día siguiente. */
function enviarCola_() { return activos_() ? conTurno_(enviarAhora_) : 0; }
function enviarAhora_() {
  const h = hojaInformes_(), d = datos_(), yo = Session.getEffectiveUser().getEmail(), actual = Math.max.apply(null, [0].concat(filasInformes_().map(f => Number(f[0]))));
  let cupo = MailApp.getRemainingDailyQuota() - RESERVA_CORREOS, n = 0;
  filasInformes_().forEach((f, i) => {
    if (f[5] !== 'Pendiente') return;
    const celda = h.getRange(i + 2, 6), s = d.estudiantes.find(x => x.est === f[1]);
    if (Number(f[0]) < actual) { celda.setValue('Reemplazado'); return; } // un informe viejo ya no sirve
    if (cupo <= 0) return;
    if (!s || !s.correo) { celda.setValue('Sin correo'); return; }
    celda.setValue('Enviado'); // se marca antes: ante un corte, es preferible no enviar que repetir
    SpreadsheetApp.flush();
    try { MailApp.sendEmail({ to: s.correo, subject: String(f[2]).trim(), body: String(f[3]).trim(), replyTo: yo, name: 'Equipo docente' }); cupo--; n++; } catch (e) { celda.setValue('Error al enviar'); }
  });
  return n;
}

function resumenDocente_(d, r, a, w) {
  const quien = c => { const s = d.estudiantes.find(x => x.est === c); return [s.apellido, s.nombre].filter(String).join(', ') || c; }, l = [], filas = filasInformes_().filter(f => Number(f[0]) === w), eq = Object.values(r.equipos).filter(e => e.integrantes.length);
  const seccion = (t, x) => { if (x.length) l.push('', t.toUpperCase(), ...x.map(y => '- ' + y)); };
  l.push('Resumen de la semana ' + w + '.', 'Avances recibidos: ' + d.semanal.filter(x => x.semana === w).length + ' de ' + eq.reduce((n, e) => n + e.integrantes.length, 0) + '.');
  seccion('Avisos de los equipos sin cerrar', d.alertas.filter(x => x.estado === 'Pendiente' || x.estado === 'En seguimiento').map(x => quien(x.est) + ' (' + x.equipo + '), semana ' + x.semana + ': ' + x.motivo.toLowerCase() + '. ' + x.estado));
  seccion('Sin avance ni aportes en dos semanas', eq.reduce((l, e) => l.concat(a[e.equipo].inactivos.map(c => quien(c) + ' (' + e.equipo + ')')), []));
  seccion('Trabas para resolver', d.semanal.filter(x => x.semana === w && x.bloqueo).map(x => quien(x.est) + ': ' + x.detalle));
  seccion('Personas para mirar', Object.values(r.estudiantes).filter(x => x.equipo && x.rol !== 'Baja' && x.estado === 'Rojo').map(x => quien(x.est) + ' (' + x.equipo + '): ' + x.motivo.toLowerCase()));
  seccion('Equipos que se frenaron', eq.filter(e => a[e.equipo].frenado).map(e => e.equipo + ' ' + e.proyecto));
  seccion('Scrum por debajo de lo pedido', eq.filter(e => a[e.equipo].scrum.estado !== 'Verde').map(e => e.equipo + ': ' + Math.round(a[e.equipo].scrum.puntos * 100) + ' %. Falta ' + a[e.equipo].scrum.faltan.slice(-3).join('; ').toLowerCase()));
  seccion('Entregas vencidas', eq.filter(e => a[e.equipo].entregas.vencidas.length).map(e => e.equipo + ': ' + a[e.equipo].entregas.vencidas.join(', ')));
  seccion('Datos que faltan', datosFaltantes(d));
  seccion('Commits concentrados en una persona', eq.filter(e => a[e.equipo].reparto.concentrado).map(e => e.equipo + ': ' + Math.round(a[e.equipo].reparto.top * 100) + ' %'));
  const hv = SpreadsheetApp.getActive().getSheetByName('Avisos'), corte = Date.now() - 7 * 864e5;
  if (hv && hv.getLastRow() > 1) seccion('Datos para revisar', hv.getRange(2, 1, hv.getLastRow() - 1, 2).getValues().filter(x => new Date(x[0]).getTime() >= corte).map(x => String(x[1])));
  const error = propiedades_().getProperty('ERROR_CLAUDE');
  l.push('', 'INFORMES', activos_() ? 'Se envían solos: ' + filas.length + ' de esta semana.' : 'Están en modo de prueba: no se envió ninguno. Revisalos en la pestaña Informes y activá los envíos desde el panel.');
  if (error) l.push('Claude no respondió en algún equipo (' + error + '). Esos informes salieron solo con los datos.');
  if (!activos_() && filas.length) l.push('', 'EJEMPLO', '', String(filas[0][3]).trim());
  if (MailApp.getRemainingDailyQuota() > 0) MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: conMateria_('Resumen de la semana ' + w), body: l.join('\n') });
}

function estadoInformes_() {
  const f = filasInformes_(), w = Math.max.apply(null, [0].concat(f.map(x => Number(x[0])))), n = {};
  f.filter(x => Number(x[0]) === w).forEach(x => { n[x[5]] = (n[x[5]] || 0) + 1; });
  return { activos: activos_(), semana: w, cuenta: n, claude: !!propiedades_().getProperty('CLAUDE_KEY'), error: propiedades_().getProperty('ERROR_CLAUDE') || '', lista: f.filter(x => Number(x[0]) === w).map(x => ({ est: x[1], texto: String(x[3]).trim(), origen: x[4], estado: x[5] })) };
}
function panelActivar(si) { exigirDocente_(); propiedades_().setProperty('ENVIOS', si ? 'si' : 'no'); return true; }
function panelInformes(semana) { exigirDocente_(); return iniciarInformes_(Number(semana)); }

/* ---------- Vista para el curso: sin nombres, correos, DNI ni notas ---------- */

function actualizarVista_(d, a) {
  const p = propiedades_(), libro = p.getProperty('VISTA') ? SpreadsheetApp.openById(p.getProperty('VISTA')) : SpreadsheetApp.create(conMateria_('Proyectos: vista para el curso'));
  p.setProperty('VISTA', libro.getId());
  const h = libro.getSheets()[0], t = [['Comisión', 'Equipo', 'Aplicación', 'Sprint', 'Entregas hechas', 'Entregas vencidas', 'Tablero', 'Aplicación publicada']];
  d.proyectos.forEach(e => { const x = a[e.equipo]; t.push([e.comision, e.equipo, e.proyecto, x.sprint, x.entregas.hechas + ' de ' + x.entregas.total, x.entregas.vencidas.join(', '), e.tablero, e.produccion]); });
  h.clear();
  h.getRange(1, 1, t.length, t[0].length).setValues(t.map(f => f.map(celda_)));
  return libro.getUrl();
}
function menuVista() { const d = datos_(); avisar_('Actualizada. No la compartí: revisala y compartila como lector cuando quieras.\n\n' + actualizarVista_(d, analizar(d))); }
