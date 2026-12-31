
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

/** Qué sale solo: informe individual, informe grupal, copia general a una lista, y cada cuántas semanas. */
function config_() {
  const c = JSON.parse(propiedades_().getProperty('CONFIG_INFORMES') || '{}');
  return { individual: c.individual !== false, grupal: !!c.grupal, cada: c.cada === 2 ? 2 : 1, lista: c.lista || [] };
}
function correosDocentes_(d, texto) {
  const x = leerCorreos(texto);
  if (x.malos.length) throw new Error('Revisá este correo: ' + x.malos[0]);
  if (x.correos.length > 20) throw new Error('La lista puede tener hasta 20 correos');
  const alumno = d.estudiantes.find(s => s.correo && x.correos.indexOf(s.correo.toLowerCase()) >= 0);
  if (alumno) throw new Error(alumno.correo + ' es de un estudiante. El informe completo tiene notas y datos de otras personas');
  return x.correos;
}
function panelConfigurar(c) {
  exigirDocente_();
  propiedades_().setProperty('CONFIG_INFORMES', JSON.stringify({ individual: !!c.individual, grupal: !!c.grupal, cada: Number(c.cada) === 2 ? 2 : 1, lista: correosDocentes_(datos_(), c.lista) }));
  return true;
}
function anotar_(filas) {
  if (!filas.length) return;
  const h = hojaInformes_(), n = h.getLastRow() + 1;
  if (h.getMaxRows() < n + filas.length) h.insertRowsAfter(h.getMaxRows(), filas.length + 1);
  h.getRange(n, 1, filas.length, COL_INFORMES.length).setValues(filas.map(f => f.map(celda_)));
}
const deEquipo_ = (d, e) => d.estudiantes.filter(s => s.equipo === e && s.rol !== 'Baja' && s.correo).map(s => s.correo);
const PIE = '\n\nSi algo no coincide con lo que hiciste, respondé este correo.';

/**
 * Envío manual. o = { tipo: 'individual' | 'grupal' | 'general', ids, com, semana, destino: 'estudiantes' | 'lista' | 'yo', correos, completo, mensaje }
 * A estudiantes nunca les llega la versión completa.
 */
function panelEnviar(o) {
  exigirDocente_();
  return conTurno_(() => {
    const d = datos_(), w = Number(o.semana), c = contexto(d, w), yo = Session.getEffectiveUser().getEmail(), nota = String(o.mensaje || '').trim(), previo = nota ? nota + '\n\n' : '', ids = (o.ids || []).filter(x => (o.tipo === 'grupal' ? c.r.equipos[x] : c.r.estudiantes[x]));
    const uno = (id, completo) => (o.tipo === 'grupal' ? informeEquipo(d, id, c, completo) : informeEstudiante(d, id, c, completo));
    let cupo = MailApp.getRemainingDailyQuota() - RESERVA_CORREOS;
    if (o.destino !== 'estudiantes') {
      const a = o.destino === 'yo' ? [yo] : o.completo ? correosDocentes_(d, o.correos) : leerCorreos(o.correos).correos;
      if (!a.length) throw new Error('Escribí al menos un correo');
      if (cupo < a.length) throw new Error('Hoy no queda cupo de correos. Probá mañana');
      const inf = o.tipo === 'general' ? [informeGeneral(d, o.com, c)] : ids.map(x => uno(x, !!o.completo));
      if (!inf.length) throw new Error('No hay informes para enviar');
      const asunto = conMateria_((inf.length === 1 ? inf[0].titulo : inf.length + ' informes') + ', semana ' + w), texto = previo + inf.map(aTexto).join('\n\n' + '='.repeat(40) + '\n\n');
      // El límite de Google para un correo es de 200 KB
      if (Utilities.newBlob(texto).getBytes().length > 180000) throw new Error('Son demasiados informes para un solo correo. Elegí una comisión o un equipo');
      MailApp.sendEmail({ to: a.join(','), subject: asunto, body: texto, name: 'Equipo docente', replyTo: yo });
      anotar_([[w, o.destino === 'yo' ? 'Docente' : 'Lista', asunto, 'A: ' + a.join(', ') + '. ' + inf.map(x => x.titulo).join('; ').slice(0, 2000), 'Manual', 'Enviado', new Date()]]);
      return { enviados: a.length, enCola: 0, sinCorreo: 0 };
    }
    const filas = []; let enviados = 0, enCola = 0, sinCorreo = 0;
    for (const id of ids) {
      const s = d.estudiantes.find(x => x.est === id), a = o.tipo === 'grupal' ? deEquipo_(d, id) : s && s.correo ? [s.correo] : [], i = uno(id, false), asunto = conMateria_(i.sub + ' · ' + i.titulo), texto = previo + aTexto(i) + PIE;
      let estado = 'Sin correo';
      if (!a.length) sinCorreo++;
      else if (cupo < a.length) { estado = 'Pendiente'; enCola++; }
      else { try { mandar_(a, asunto, texto, yo); cupo -= a.length; enviados += a.length; estado = 'Enviado'; } catch (e) { estado = 'Error al enviar'; } }
      filas.push([w, id, asunto, texto, 'Manual', estado, new Date()]);
    }
    anotar_(filas);
    if (enCola) { quitarActivador_('seguirCola'); ScriptApp.newTrigger('seguirCola').timeBased().after(12 * 36e5).create(); }
    return { enviados: enviados, enCola: enCola, sinCorreo: sinCorreo };
  });
}
/** Un correo por persona: nadie ve las direcciones de los demás. */
function mandar_(a, asunto, texto, yo) {
  a.forEach(x => MailApp.sendEmail({ to: x, subject: asunto, body: texto, replyTo: yo, name: 'Equipo docente' }));
}
function seguirCola() {
  quitarActivador_('seguirCola');
  enviarCola_();
  if (filasInformes_().some(f => f[5] === 'Pendiente' && f[4] === 'Manual')) ScriptApp.newTrigger('seguirCola').timeBased().after(12 * 36e5).create();
}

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

function iniciarInformes_(semana, toca) {
  const d = datos_();
  if (semana < 1) throw new Error('Todavía no empezó el curso');
  conTurno_(() => { const antes = aTablas(d); controlarEnlaces_(d); aplicar_(diferencias(antes, aTablas(d))); resultados_(); });
  quitarPruebas_(semana);
  propiedades_().setProperties({ SEMANA_INFORMES: String(semana), COLA_INFORMES: JSON.stringify(toca === false ? [] : d.proyectos.map(e => e.equipo)) });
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
  if (w) iniciarInformes_(w, config_().cada === 1 || (w - datos_().param.ini) % 2 === 1); // cada dos semanas: al cerrar el sprint
}
function seguirInformes() {
  quitarActivador_('seguirInformes');
  const p = propiedades_(), cola = JSON.parse(p.getProperty('COLA_INFORMES') || '[]'), w = Number(p.getProperty('SEMANA_INFORMES')), inicio = Date.now(), d = datos_(), r = calcular(d, w), a = analizar(d, w), enlaces = precargador_(d), materia = materia_(), pend = d.param.pz ? faltas(d, w) : null;
  const hechos = {}; filasInformes_().forEach(f => { if (f[4] !== 'Manual') hechos[f[0] + '|' + f[1]] = true; });
  const cfg = config_(), c = contexto(d, w);
  let nuevos = 0;
  const conInformes = cola.length > 0;
  while (cola.length && Date.now() - inicio < LIMITE_MS - 60000) {
    const tanda = cola.splice(0, 5).filter(e => r.equipos[e] && r.equipos[e].integrantes.length), datos = tanda.map(e => datosInforme(d, r, a, e, w)), textos = cfg.individual ? pedirTextos_(datos) : [], filas = [];
    if (cfg.grupal) tanda.forEach(e => {
      if (hechos[w + '|' + e]) return;
      const i = informeEquipo(d, e, c, false), hay = deEquipo_(d, e).length;
      filas.push([w, e, conMateria_(i.sub + ' · ' + i.titulo), aTexto(i) + PIE, 'Datos', !hay ? 'Sin correo' : activos_() ? 'Pendiente' : 'Prueba', new Date()]);
    });
    if (cfg.individual) tanda.forEach((e, i) => r.equipos[e].integrantes.forEach(m => {
      if (hechos[w + '|' + m.est]) return; // nunca se envía dos veces el mismo informe
      const s = d.estudiantes.find(x => x.est === m.est), c = armarCorreo(d, datos[i], m.est, textos[i], enlaces(s), pend && { propias: pend.personas[m.est], equipo: pend.equipos[e] });
      filas.push([w, m.est, 'Informe de la semana ' + w + ' · ' + (r.equipos[e].proyecto || e) + (materia ? ' · ' + materia : ''), c.texto, c.origen, !s.correo ? 'Sin correo' : activos_() ? 'Pendiente' : 'Prueba', new Date()]);
    }));
    anotar_(filas); nuevos += filas.length;
    p.setProperty('COLA_INFORMES', JSON.stringify(cola));
  }
  if (cola.length) { ScriptApp.newTrigger('seguirInformes').timeBased().after(60000).create(); return { nuevos: nuevos, faltan: cola.length }; }
  p.deleteProperty('COLA_INFORMES');
  resumenDocente_(d, r, a, w);
  if (p.getProperty('VISTA')) actualizarVista_(d, a);
  if (cfg.lista.length && activos_() && !hechos[w + '|Lista'] && conInformes && MailApp.getRemainingDailyQuota() > cfg.lista.length) {
    const i = informeGeneral(d, '', c), asunto = conMateria_('Informe general de la semana ' + w);
    anotar_([[w, 'Lista', asunto, 'A: ' + cfg.lista.join(', '), 'Datos', 'Enviado', new Date()]]);
    MailApp.sendEmail({ to: cfg.lista.join(','), subject: asunto, body: aTexto(i), name: 'Equipo docente', replyTo: Session.getEffectiveUser().getEmail() });
  }
  enviarCola_();
  return { nuevos: nuevos, faltan: 0 };
}

/** Google limita los correos por día: envía lo que puede y sigue al día siguiente. */
function enviarCola_() { return conTurno_(enviarAhora_); }
function enviarAhora_() {
  const h = hojaInformes_(), d = datos_(), yo = Session.getEffectiveUser().getEmail(), actual = Math.max.apply(null, [0].concat(filasInformes_().filter(f => f[4] !== 'Manual').map(f => Number(f[0])))), envia = activos_();
  let cupo = MailApp.getRemainingDailyQuota() - RESERVA_CORREOS, n = 0;
  filasInformes_().forEach((f, i) => {
    const manual = f[4] === 'Manual';
    if (f[5] !== 'Pendiente' || !(envia || manual)) return;
    const celda = h.getRange(i + 2, 6), s = d.estudiantes.find(x => x.est === f[1]), a = s ? (s.correo ? [s.correo] : []) : deEquipo_(d, f[1]);
    if (!manual && Number(f[0]) < actual) { celda.setValue('Reemplazado'); return; } // un informe viejo ya no sirve
    if (cupo < Math.max(1, a.length)) return;
    if (!a.length) { celda.setValue('Sin correo'); return; }
    celda.setValue('Enviado'); // se marca antes: ante un corte, es preferible no enviar que repetir
    SpreadsheetApp.flush();
    try { mandar_(a, String(f[2]).trim(), String(f[3]).trim(), yo); cupo -= a.length; n++; } catch (e) { celda.setValue('Error al enviar'); }
  });
  return n;
}

function resumenDocente_(d, r, a, w) {
  const quien = c => { const s = d.estudiantes.find(x => x.est === c); return [s.apellido, s.nombre].filter(String).join(', ') || c; }, l = [], filas = filasInformes_().filter(f => Number(f[0]) === w && f[4] !== 'Manual'), eq = Object.values(r.equipos).filter(e => e.integrantes.length);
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
  return { config: config_(), cupo: Math.max(0, MailApp.getRemainingDailyQuota() - RESERVA_CORREOS), yo: Session.getEffectiveUser().getEmail(), activos: activos_(), semana: w, cuenta: n, claude: !!propiedades_().getProperty('CLAUDE_KEY'), error: propiedades_().getProperty('ERROR_CLAUDE') || '', lista: f.filter(x => Number(x[0]) === w).map(x => ({ est: x[1], texto: String(x[3]).trim(), origen: x[4], estado: x[5] })) };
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
