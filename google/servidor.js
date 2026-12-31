/* ==========================================================================
 * Semáforos de proyectos para Google Sheets
 *
 * INSTALACIÓN (una sola vez, en una hoja de cálculo nueva y privada)
 * 1. Extensiones > Apps Script. Reemplazá el contenido de Código.gs por este archivo.
 * 2. Archivos > + > HTML. Llamalo Panel y pegá el contenido de Panel.html. Guardá.
 * 3. Volvé a la planilla y recargala. Usá el menú Semáforos en orden.
 *
 * La planilla tendrá nombres, DNI y notas: no la compartas con estudiantes.
 * ========================================================================== */
const { HOJAS, ETIQUETAS, LUNES, UNIFICADA, desdeTablas, aTablas, diferencias, claveFila, limpiarDni } = M['tablas.js'];
const { calcular, PARAMETROS, SEMANAS } = M['motor.js'];
const { leerUnificada, combinar } = M['unificada.js'];
const { limpiarRepo } = M['github.js'];
const MAX_RAMAS = 30, LIMITE_MS = 240000;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Semáforos')
    .addItem('Abrir el panel', 'abrirPanel')
    .addSeparator()
    .addItem('1. Preparar la planilla', 'preparar')
    .addItem('2. Traer equipos de la planilla unificada', 'menuUnificada')
    .addItem('3. Crear formularios o actualizar sus listas', 'menuFormularios')
    .addItem('4. Guardar la clave de GitHub', 'guardarClave')
    .addItem('5. Programar la actualización', 'programar')
    .addSeparator()
    .addItem('Actualizar ahora', 'menuActualizar')
    .addToUi();
}

/* ---------- Panel ---------- */

function abrirPanel() {
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutputFromFile('Panel').setWidth(1240).setHeight(760), 'Semáforos de proyectos');
}
/** Permite abrir el panel en el celular. Implementar como aplicación web: "Ejecutar como: yo" y "Acceso: solo yo". */
function doGet() {
  if (!esDocente_()) return HtmlService.createHtmlOutput('<p>Este panel es solo para el docente. Al implementarlo, elegí «Solo yo».</p>');
  return HtmlService.createHtmlOutputFromFile('Panel').setTitle('Semáforos de proyectos').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function esDocente_() {
  const a = Session.getActiveUser().getEmail();
  return !!a && a === Session.getEffectiveUser().getEmail();
}
function exigirDocente_() { if (!esDocente_()) throw new Error('Solo el docente puede usar el panel'); }

function panelLeer() {
  exigirDocente_();
  preparar_();
  return { tablas: tablas_(), planilla: SpreadsheetApp.getActive().getUrl(), unificada: unificada_(), formularios: enlaces_() };
}
function panelGuardar(cambios) {
  exigirDocente_();
  conTurno_(() => { aplicar_(cambios); resultados_(); });
  return true;
}
function panelUnificada(enlace) {
  exigirDocente_();
  if (enlace) aplicar_({ Parametros: { poner: [[UNIFICADA, enlace]], quitar: [] } });
  return traerUnificada_();
}
function panelFormularios() { exigirDocente_(); return conTurno_(() => { const n = respuestas_(); resultados_(); return n; }); }
function panelGithub(semana) { exigirDocente_(); return iniciarGithub_(Number(semana)); }

/* ---------- Pestañas ---------- */

function preparar() {
  preparar_();
  avisar_('La planilla está lista.\n\nEn la pestaña Parametros, cargá el lunes de la semana 1 y pegá el enlace a tu planilla unificada. Después seguí con el paso 2.');
}
function preparar_() {
  const libro = SpreadsheetApp.getActive();
  if (!libro.getSheetByName('Parametros')) {
    const h = libro.insertSheet('Parametros'), filas = ETIQUETAS.map(([k, t]) => [t, PARAMETROS[k]]).concat([[UNIFICADA, '']]);
    h.getRange(1, 1, 1, 2).setValues([['parametro', 'valor']]);
    h.getRange(2, 1, filas.length, 2).setValues(filas);
    h.setFrozenRows(1); h.setColumnWidth(1, 320); h.setColumnWidth(2, 320);
  }
  Object.keys(HOJAS).forEach(n => {
    if (libro.getSheetByName(n)) return;
    const h = libro.insertSheet(n), q = HOJAS[n];
    h.getRange(1, 1, 1, q.col.length).setValues([q.col]).setFontWeight('bold');
    h.setFrozenRows(1);
    // El texto se guarda como texto: un DNI o un código no se convierten en número ni en fecha
    q.col.forEach((_, i) => { if (q.numeros.indexOf(i) < 0) h.getRange(2, i + 1, h.getMaxRows() - 1, 1).setNumberFormat('@'); });
  });
}
function hoja_(n) {
  const h = SpreadsheetApp.getActive().getSheetByName(n);
  if (!h) throw new Error('Falta la pestaña ' + n + '. Usá «Preparar la planilla»');
  return h;
}
function tablas_() {
  const zona = SpreadsheetApp.getActive().getSpreadsheetTimeZone(), r = {};
  ['Parametros'].concat(Object.keys(HOJAS)).forEach(n => {
    r[n] = hoja_(n).getDataRange().getValues().map(f => f.map(c => (c instanceof Date ? Utilities.formatDate(c, zona, 'yyyy-MM-dd') : c)));
  });
  return r;
}
const datos_ = () => desdeTablas(tablas_());

/** Un espacio inicial evita que un texto escrito por otra persona se ejecute como fórmula. */
function celda_(v) {
  if (v === null || v === undefined) return '';
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? ' ' + v : v;
}

/** Cambia solo las filas indicadas. Conserva las demás y las columnas que haya agregado el docente. */
function aplicar_(cambios) {
  Object.keys(cambios).forEach(n => {
    if (n !== 'Parametros' && !HOJAS[n]) return;
    const h = hoja_(n), ancho = Math.max(h.getLastColumn(), n === 'Parametros' ? 2 : HOJAS[n].col.length), { poner = [], quitar = [] } = cambios[n];
    const antes = h.getLastRow() - 1, filas = antes > 0 ? h.getRange(2, 1, antes, ancho).getValues() : [], indice = {};
    filas.forEach((f, i) => { indice[claveFila(n, f)] = i; });
    quitar.forEach(k => { if (k in indice) { filas[indice[k]] = null; delete indice[k]; } });
    poner.forEach(f => {
      const k = claveFila(n, f);
      if (!(k in indice)) { indice[k] = filas.length; filas.push(Array(ancho).fill('')); if (f[0] === null) filas[filas.length - 1][0] = new Date(); }
      const d = filas[indice[k]];
      f.forEach((v, i) => { if (v !== null) d[i] = n === 'Parametros' && f[0] === LUNES && i === 1 ? fecha_(v) : celda_(v); });
    });
    const quedan = filas.filter(f => f && f.some(c => c !== '')).map(f => f.map(celda_));
    if (antes > 0) h.getRange(2, 1, antes, ancho).clearContent();
    if (!quedan.length) return;
    if (h.getMaxRows() < quedan.length + 1) h.insertRowsAfter(h.getMaxRows(), quedan.length + 1 - h.getMaxRows());
    h.getRange(2, 1, quedan.length, ancho).setValues(quedan);
  });
}
function fecha_(t) { const m = String(t).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? new Date(+m[1], m[2] - 1, +m[3]) : ''; }
function conTurno_(f) {
  const t = LockService.getScriptLock();
  t.waitLock(30000);
  try { return f(); } finally { SpreadsheetApp.flush(); t.releaseLock(); }
}

/* ---------- Resultados a la vista en la planilla ---------- */

const COLOR = { Verde: '#cdeed8', Amarillo: '#ffefb3', Rojo: '#ffd2cd', Pendiente: '#e6eae7' };
function resultados_() {
  const d = datos_(), r = calcular(d), ficha = {};
  d.estudiantes.forEach(s => { ficha[s.est] = s; });
  const x2 = v => (v === null || v === undefined || v === '' ? '' : Math.round(v * 100) / 100), sem = [], cie = [];
  Object.values(r.equipos).forEach(e => e.integrantes.forEach(x => {
    const s = ficha[x.est], k = d.decisiones[x.est], quien = [e.comision, e.equipo, e.proyecto, x.est, s.apellido, s.nombre];
    sem.push({ c: x.estado, f: quien.concat([x.estado, x.motivo, x.commits, x.pr, x.filas.filter(y => y.informe).length, x2(x.cumplimiento)]) });
    cie.push({ c: x.colorNota, f: quien.concat([s.dni, x2(e.nota), x2(x.factor), x2(x.sugerida), k ? k.nota : '', k ? k.fundamento : '', x.revisar || '']) });
  }));
  const base = ['comision', 'equipo', 'proyecto', 'codigo', 'apellido', 'nombre'];
  tablero_('Semaforo', base.concat(['estado', 'motivo', 'commits', 'pr_aprobados', 'informes', 'cumplimiento']), sem, 7);
  tablero_('Cierre', base.concat(['dni', 'nota_grupal', 'factor', 'nota_sugerida', 'nota_decidida', 'fundamento', 'para_revisar']), cie, 10, 7);
}
function tablero_(n, titulos, filas, columna, dni) {
  const libro = SpreadsheetApp.getActive(), h = libro.getSheetByName(n) || libro.insertSheet(n);
  h.clear();
  h.getRange(1, 1, 1, titulos.length).setValues([titulos]).setFontWeight('bold');
  h.setFrozenRows(1);
  if (!filas.length) return;
  if (h.getMaxRows() < filas.length + 1) h.insertRowsAfter(h.getMaxRows(), filas.length + 1 - h.getMaxRows());
  if (dni) h.getRange(2, dni, filas.length, 1).setNumberFormat('@');
  h.getRange(2, 1, filas.length, titulos.length).setValues(filas.map(x => x.f.map(celda_)));
  h.getRange(2, columna, filas.length, 1).setBackgrounds(filas.map(x => [COLOR[x.c] || COLOR.Pendiente]));
}

/* ---------- Planilla unificada ---------- */

function unificada_() {
  const f = hoja_('Parametros').getDataRange().getValues().find(x => x[0] === UNIFICADA);
  return f ? String(f[1]).trim() : '';
}
function traerUnificada_() {
  const enlace = unificada_();
  if (!enlace) throw new Error('Falta el enlace a la planilla unificada en la pestaña Parametros');
  let libro;
  try { libro = /^https?:/.test(enlace) ? SpreadsheetApp.openByUrl(enlace) : SpreadsheetApp.openById(enlace); } catch (e) { throw new Error('No se pudo abrir la planilla unificada. Revisá el enlace y que tu cuenta tenga acceso'); }
  const u = leerUnificada(libro.getSheets().filter(h => h.getLastRow() > 0).map(h => {
    const rango = h.getDataRange(), t = rango.getDisplayValues(), rico = rango.getRichTextValues();
    return { nombre: h.getName(), filas: t.map((f, i) => f.map((v, j) => ({ v: v, url: (rico[i][j] && rico[i][j].getLinkUrl()) || '' }))) };
  }));
  if (!u.equipos.length) throw new Error('No encontré equipos. Cada pestaña necesita una columna que empiece con «Integrantes»');
  return conTurno_(() => {
    const d = datos_(), antes = aTablas(d), r = combinar(d, u);
    aplicar_(diferencias(antes, aTablas(d)));
    resultados_();
    return r;
  });
}
function menuUnificada() {
  preparar_();
  try {
    const r = traerUnificada_();
    avisar_('Equipos nuevos: ' + r.equipos + '. Estudiantes nuevos: ' + r.estudiantes + '.' + (r.avisos.length ? '\n\n' + r.avisos.join('\n') : ''));
  } catch (e) { avisar_(e.message); }
}

/* ---------- Formularios ---------- */

const FORMS = { FORM_DATOS: 'Tus datos', FORM_SEMANAL: 'Informe semanal', FORM_LIDERAZGO: 'Evaluación de liderazgo', FORM_360: 'Evaluación 360 de cierre' };
const propiedades_ = () => PropertiesService.getScriptProperties();

function menuFormularios() {
  const d = datos_();
  if (!d.estudiantes.length) { avisar_('Primero cargá los estudiantes.'); return; }
  crearFormularios_(d);
  avisar_('Enlaces para compartir con el curso:\n\n' + enlaces_().map(x => x[0] + ': ' + x[1]).join('\n'));
}
function personas_(d) {
  return d.estudiantes.slice().sort((a, b) => (a.equipo + a.apellido).localeCompare(b.equipo + b.apellido)).map(s => s.est + ' · ' + [s.apellido, s.nombre].filter(String).join(', ') + ' · ' + s.equipo);
}
function crearFormularios_(d) {
  const p = propiedades_(), gente = personas_(d), semanas = Array.from({ length: SEMANAS }, (_, i) => String(d.param.ini + i));
  if (p.getProperty('FORM_DATOS')) {
    Object.keys(FORMS).forEach(k => FormApp.openById(p.getProperty(k)).getItems(FormApp.ItemType.LIST).forEach(i => {
      i.asListItem().setChoiceValues(i.getTitle() === 'Semana' ? semanas : gente);
    }));
    return;
  }
  const nuevo = (t, x) => {
    const f = FormApp.create(t).setDescription(x).setCollectEmail(true);
    try { f.setPublished(true); } catch (e) { /* versiones anteriores ya lo publican */ }
    return f;
  };
  const lista = (f, t, v) => f.addListItem().setTitle(t).setChoiceValues(v).setRequired(true);
  const texto = (f, t, si) => f.addTextItem().setTitle(t).setRequired(si);
  const largo = (f, t, si) => f.addParagraphTextItem().setTitle(t).setRequired(si);
  const escala = (f, t) => f.addScaleItem().setTitle(t).setBounds(1, 5).setLabels('Nada', 'Totalmente').setRequired(true);

  const a = nuevo(FORMS.FORM_DATOS, 'Completalo una vez. Solo el docente ve tus respuestas.');
  lista(a, '¿Quién sos?', gente); texto(a, 'Apellido', true); texto(a, 'Nombre', true); texto(a, 'DNI, sin puntos', true); texto(a, 'Tu usuario de GitHub (no el correo)', true);
  const s = nuevo(FORMS.FORM_SEMANAL, 'Completalo cada semana.');
  lista(s, 'Semana', semanas); lista(s, '¿Quién sos?', gente); largo(s, '¿Qué completaste esta semana?', true); texto(s, 'Enlace a la evidencia (PR, commit o tarea)', true);
  s.addMultipleChoiceItem().setTitle('¿Tenés un bloqueo que no podés resolver?').setChoiceValues(['No', 'Sí']).setRequired(true);
  largo(s, 'Si tenés un bloqueo, contá cuál es', false); largo(s, '¿Usaste IA? Contá para qué y qué revisaste', true); largo(s, '¿Cuál es tu próximo paso?', true);
  const l = nuevo(FORMS.FORM_LIDERAZGO, 'Quien lidera evalúa cada semana a sus integrantes. Los integrantes evalúan a quien lidera cuando el docente lo pide. Enviá una respuesta por persona.');
  lista(l, 'Semana', semanas); lista(l, '¿Quién sos?', gente); lista(l, '¿A quién evaluás?', gente); escala(l, '¿Cumplió lo que acordaron para la semana?'); largo(l, 'Un hecho concreto que lo muestre', true);
  const e = nuevo(FORMS.FORM_360, 'Enviá una respuesta por cada integrante de tu equipo, incluida tu propia parte. Los puntos de esfuerzo de todo el equipo tienen que sumar 100.');
  lista(e, '¿Quién sos?', gente); lista(e, '¿A quién evaluás?', gente);
  ['Cumplió con lo que se comprometió', 'La calidad de su trabajo fue adecuada', 'Se comunicó a tiempo', 'Ayudó a otros integrantes'].forEach(t => escala(e, t));
  texto(e, 'De 100 puntos de esfuerzo del equipo, ¿cuántos le asignás?', true).setValidation(FormApp.createTextValidation().requireNumberBetween(0, 100).build());
  largo(e, 'Un hecho concreto que lo muestre', true);
  p.setProperties({ FORM_DATOS: a.getId(), FORM_SEMANAL: s.getId(), FORM_LIDERAZGO: l.getId(), FORM_360: e.getId() });
}
function enlaces_() {
  const p = propiedades_();
  return Object.keys(FORMS).filter(k => p.getProperty(k)).map(k => { try { return [FORMS[k], FormApp.openById(p.getProperty(k)).getPublishedUrl()]; } catch (e) { return [FORMS[k], '']; } });
}

/** Suma las respuestas nuevas. Si alguien respondió dos veces, vale la última. Devuelve cuántas leyó y qué conviene revisar. */
function respuestas_() {
  const p = propiedades_(), d = datos_(), est = {}, nuevas = {}, avisos = [], cod = t => String(t || '').split(' · ')[0].trim();
  let total = 0;
  d.estudiantes.forEach(s => { est[s.est] = s; });
  Object.keys(FORMS).forEach(k => {
    if (!p.getProperty(k)) return;
    const form = FormApp.openById(p.getProperty(k)), orden = form.getItems().map(i => i.getId()), desde = Number(p.getProperty(k + '_HASTA') || 0);
    const lista = (desde ? form.getResponses(new Date(desde)) : form.getResponses()).filter(r => r.getTimestamp().getTime() > desde);
    lista.forEach(r => {
      const v = {};
      r.getItemResponses().forEach(x => { v[x.getItem().getId()] = x.getResponse(); });
      const f = orden.map(i => (v[i] === undefined || v[i] === null ? '' : v[i])), correo = String(r.getRespondentEmail() || '').toLowerCase(), hora = r.getTimestamp();
      const i = k === 'FORM_DATOS' || k === 'FORM_360' ? 0 : 1, yo = cod(f[i]), s = est[yo];
      total++;
      if (!s) { avisos.push(FORMS[k] + ': una respuesta de ' + yo + ', que no está en la lista'); return; }
      const nombre = [s.apellido, s.nombre].filter(String).join(', ') || yo;
      if (k === 'FORM_DATOS') {
        const dni = limpiarDni(f[3]), otro = d.estudiantes.find(x => x.dni === dni && x !== s);
        if (otro) { avisos.push(nombre + ': su DNI ya figura en ' + otro.est + '. No se cargó'); return; }
        if (s.dni && s.dni !== dni) { avisos.push(nombre + ': envió un DNI distinto del cargado. No se cambió'); return; }
        if (s.correo && correo && s.correo.toLowerCase() !== correo) avisos.push(nombre + ': completó sus datos desde ' + correo + '. Antes figuraba ' + s.correo);
        Object.assign(s, { apellido: String(f[1]).trim(), nombre: String(f[2]).trim(), dni: dni, usuario: String(f[4]).trim().replace(/^@|^https?:\/\/(www\.)?github\.com\//i, '').replace(/\/.*$/, ''), correo: correo || s.correo, revisar: '' });
        return;
      }
      if (correo && s.correo && correo !== s.correo.toLowerCase()) avisos.push(FORMS[k] + ': respondieron por ' + nombre + ' desde ' + correo);
      const fila = [hora].concat(f), n = x => (x === '' ? '' : Number(String(x).replace(',', '.')));
      fila[i + 1] = yo;
      if (k === 'FORM_SEMANAL') fila[1] = n(fila[1]);
      if (k === 'FORM_LIDERAZGO') { fila[1] = n(fila[1]); fila[3] = cod(fila[3]); fila[4] = n(fila[4]); }
      if (k === 'FORM_360') { fila[2] = cod(fila[2]); for (let j = 3; j < 8; j++) fila[j] = n(fila[j]); if (fila[1] === fila[2]) for (let j = 3; j < 7; j++) fila[j] = ''; }
      const hoja = { FORM_SEMANAL: 'Semanal', FORM_LIDERAZGO: 'Liderazgo', FORM_360: 'Eval360' }[k];
      (nuevas[hoja] = nuevas[hoja] || { poner: [], quitar: [] }).poner.push(fila);
    });
    if (lista.length) nuevas[k] = Math.max.apply(null, lista.map(r => r.getTimestamp().getTime()));
  });
  nuevas.Estudiantes = { poner: aTablas(d).Estudiantes, quitar: [] };
  aplicar_(nuevas);
  Object.keys(FORMS).forEach(k => { if (nuevas[k]) p.setProperty(k + '_HASTA', String(nuevas[k])); });
  return { total: total, avisos: avisos };
}

/* ---------- GitHub ---------- */

function guardarClave() {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt('Clave de GitHub', 'Pegá una clave de solo lectura. Se guarda en las propiedades del script, no en la planilla. Dejalo vacío para borrarla.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const t = r.getResponseText().trim();
  if (t) propiedades_().setProperty('GITHUB_TOKEN', t); else propiedades_().deleteProperty('GITHUB_TOKEN');
  avisar_(t ? 'Clave guardada.' : 'Clave borrada.');
}

/** Con muchos equipos la lectura puede llevar varios minutos: se hace por partes y continúa sola. */
function iniciarGithub_(semana) {
  const d = datos_();
  if (!d.param.lunes) throw new Error('Falta el lunes de la semana 1');
  propiedades_().setProperty('COLA', JSON.stringify({ semana: semana, equipos: d.proyectos.map(e => e.equipo), avisos: [], listos: 0 }));
  return seguirGithub();
}
function seguirGithub() {
  quitarActivador_('seguirGithub');
  const p = propiedades_(), cola = JSON.parse(p.getProperty('COLA') || 'null'), inicio = Date.now();
  if (!cola) return { listos: 0, faltan: 0, avisos: [] };
  const d = datos_(), poner = [], vistos = {};
  const desde = fecha_(d.param.lunes); desde.setDate(desde.getDate() + (cola.semana - 1) * 7);
  const hasta = new Date(desde); hasta.setDate(hasta.getDate() + 7);
  while (cola.equipos.length && Date.now() - inicio < LIMITE_MS) {
    const nombre = cola.equipos.shift(), e = d.proyectos.find(x => x.equipo === nombre), gente = d.estudiantes.filter(s => s.equipo === nombre), porUsuario = {};
    if (!e) continue;
    const repo = limpiarRepo(e.repo);
    try {
      if (!repo) throw new Error('Falta el repositorio');
      const c = vistos[repo] = vistos[repo] || contar_(repo, desde, hasta);
      gente.forEach(s => {
        const u = s.usuario.toLowerCase();
        porUsuario[u] = true;
        poner.push([cola.semana, s.est, u ? c.commits[u] || 0 : '', u ? c.pr[u] || 0 : '', u ? 'si' : 'no']);
      });
      const otras = Object.keys(Object.assign({}, c.commits, c.pr)).filter(u => !porUsuario[u]);
      if (otras.length) cola.avisos.push(nombre + ': cuentas sin vincular, ' + otras.join(', '));
    } catch (err) {
      cola.avisos.push(nombre + ': ' + (err.message || err));
      if (err.cortar) { cola.equipos.forEach(x => cola.avisos.push(x + ': sin leer')); cola.equipos = []; }
    }
    cola.listos++;
  }
  conTurno_(() => { if (poner.length) aplicar_({ GitHub: { poner: poner, quitar: [] } }); avisosGithub_(cola); resultados_(); });
  if (cola.equipos.length) {
    p.setProperty('COLA', JSON.stringify(cola));
    ScriptApp.newTrigger('seguirGithub').timeBased().after(60000).create();
  } else p.deleteProperty('COLA');
  return { listos: cola.listos, faltan: cola.equipos.length, avisos: cola.avisos };
}
function avisosGithub_(cola) {
  const libro = SpreadsheetApp.getActive(), h = libro.getSheetByName('Avisos_GitHub') || libro.insertSheet('Avisos_GitHub');
  h.clear();
  const f = [['Semana ' + cola.semana + (cola.equipos.length ? ', faltan ' + cola.equipos.length + ' equipos' : '')]].concat(cola.avisos.map(x => [celda_(x)]));
  h.getRange(1, 1, f.length, 1).setValues(f);
}

/** Commits: sin fusiones ni bots, en todas las ramas. PR: integrados y aprobados por otra persona. */
function contar_(repo, desde, hasta) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('El repositorio debe escribirse como usuario/repositorio');
  const vistos = {}, commits = {}, pr = {}, base = '/repos/' + repo;
  const ramas = paginas_(base + '/branches');
  if (ramas.length > MAX_RAMAS) throw new Error('Tiene más de ' + MAX_RAMAS + ' ramas: hay que contarlo a mano');
  ramas.forEach(b => paginas_(base + '/commits?sha=' + encodeURIComponent(b.name) + '&since=' + desde.toISOString() + '&until=' + new Date(hasta - 1000).toISOString()).forEach(x => {
    if (vistos[x.sha] || x.parents.length > 1 || (x.author && x.author.type === 'Bot')) return;
    vistos[x.sha] = true;
    const u = x.author ? x.author.login.toLowerCase() : (x.commit.author.email || 'desconocido').toLowerCase();
    commits[u] = (commits[u] || 0) + 1;
  }));
  paginas_(base + '/pulls?state=closed&sort=updated&direction=desc', x => new Date(x.updated_at) >= desde).forEach(x => {
    if (!x.merged_at || !x.user || x.user.type === 'Bot') return;
    const m = new Date(x.merged_at), autor = x.user.login.toLowerCase();
    if (m < desde || m >= hasta) return;
    if (paginas_(base + '/pulls/' + x.number + '/reviews').some(r => r.state === 'APPROVED' && r.user && r.user.type !== 'Bot' && r.user.login.toLowerCase() !== autor)) pr[autor] = (pr[autor] || 0) + 1;
  });
  return { commits: commits, pr: pr };
}
function paginas_(ruta, seguir) {
  const clave = propiedades_().getProperty('GITHUB_TOKEN'), headers = { Accept: 'application/vnd.github+json' };
  if (clave) headers.Authorization = 'Bearer ' + clave;
  let todo = [];
  for (let n = 1; ; n++) {
    const r = UrlFetchApp.fetch('https://api.github.com' + ruta + (ruta.indexOf('?') < 0 ? '?' : '&') + 'per_page=100&page=' + n, { headers: headers, muteHttpExceptions: true }), k = r.getResponseCode();
    if (k === 409) return [];
    if (k === 404) throw new Error('El repositorio no existe o es privado');
    const cortar = t => Object.assign(new Error(t), { cortar: true });
    if (k === 401) throw cortar('GitHub no aceptó la clave');
    if (k === 403 || k === 429) throw cortar(clave ? 'GitHub limitó las consultas. Probá más tarde' : 'GitHub limitó las consultas. Guardá una clave de solo lectura desde el menú Semáforos');
    if (k !== 200) throw new Error('GitHub respondió con el error ' + k);
    const d = JSON.parse(r.getContentText());
    todo = todo.concat(seguir ? d.filter(seguir) : d);
    if (d.length < 100 || (seguir && !seguir(d[d.length - 1]))) return todo;
  }
}

/* ---------- Actualización automática ---------- */

function programar() {
  ['cadaDia', 'cadaLunes'].forEach(quitarActivador_);
  ScriptApp.newTrigger('cadaDia').timeBased().everyDays(1).atHour(5).create();
  ScriptApp.newTrigger('cadaLunes').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(6).create();
  avisar_('Programado. Las respuestas de los formularios se leen todos los días. Cada lunes se leen los repositorios y se calcula la semana que terminó.');
}
function quitarActivador_(n) { ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === n).forEach(t => ScriptApp.deleteTrigger(t)); }
function cadaDia() { conTurno_(() => { respuestas_(); resultados_(); }); }
function cadaLunes() {
  const p = datos_().param;
  if (!p.lunes) return;
  const semana = Math.floor(Math.round((Date.now() - fecha_(p.lunes)) / 864e5) / 7);
  if (semana < p.ini || semana > p.ini + SEMANAS - 1) return;
  conTurno_(() => { respuestas_(); aplicar_({ Parametros: { poner: [['Semana actual', semana]], quitar: [] } }); });
  iniciarGithub_(semana);
}
function menuActualizar() {
  try {
    const f = panelFormularios(), g = iniciarGithub_(datos_().param.act), a = f.avisos.concat(g.avisos);
    avisar_('Respuestas nuevas: ' + f.total + '. Repositorios leídos: ' + g.listos + (g.faltan ? '. Faltan ' + g.faltan + ': continúa sola en un minuto' : '') + '.' + (a.length ? '\n\nPara revisar:\n' + a.slice(0, 25).join('\n') : ''));
  } catch (e) { avisar_(e.message); }
}
function avisar_(t) { SpreadsheetApp.getUi().alert(t); }
