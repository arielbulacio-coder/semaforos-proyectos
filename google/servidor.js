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
const { HOJAS, ETIQUETAS, DESCUENTOS, LUNES, UNIFICADA, desdeTablas, aTablas, diferencias, claveFila, limpiarDni } = M['tablas.js'];
const { calcular, PARAMETROS, SEMANAS } = M['motor.js'];
const { contexto, informeEstudiante, informeEquipo, informeGeneral, aTexto, leerCorreos } = M['informe.js'];
const { analizar, hayTraba, datosInforme, armarCorreo, INSTRUCCIONES, ESQUEMA, ENTREGAS, SPRINTS, MINIMO, PROPIAS, evaluar, faltas, datosFaltantes, sprintDe } = M['scrum.js'];
const { leerUnificada, combinar } = M['unificada.js'];
const { limpiarRepo } = M['github.js'];
const MAX_RAMAS = 30, LIMITE_MS = 240000;

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('Semáforos')
    .addItem('Abrir el panel', 'abrirPanel')
    .addSeparator()
    .addItem('1. Preparar la planilla', 'preparar')
    .addItem('2. Crear o actualizar los formularios', 'menuFormularios')
    .addItem('3. Guardar la clave de GitHub', 'guardarClave')
    .addItem('4. Guardar la clave de Claude', 'guardarClaveClaude')
    .addItem('5. Programar cada semana', 'programar')
    .addSeparator()
    .addItem('Actualizar ahora', 'menuActualizar')
    .addItem('Crear la evaluación 360 final', 'crear360')
    .addItem('Actualizar la vista para el curso', 'menuVista')
    .addItem('Traer equipos de la planilla unificada 2026', 'menuUnificada')
    .addToUi();
}
const propiedades_ = () => PropertiesService.getScriptProperties();

/* ---------- Panel ---------- */

function abrirPanel() {
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutputFromFile('Panel').setWidth(1240).setHeight(760), conMateria_('Semáforos de proyectos'));
}
/** Permite abrir el panel en el celular. Implementar como aplicación web: "Ejecutar como: yo" y "Acceso: solo yo". */
function doGet() {
  if (!esDocente_()) return HtmlService.createHtmlOutput('<p>Este panel es solo para el docente. Si sos vos, abrilo en un perfil de Chrome o en una ventana de incógnito donde solo esté tu cuenta.</p>');
  return HtmlService.createHtmlOutputFromFile('Panel').setTitle(conMateria_('Semáforos')).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function esDocente_() {
  const a = Session.getActiveUser().getEmail();
  return !!a && a === Session.getEffectiveUser().getEmail();
}
function exigirDocente_() { if (!esDocente_()) throw new Error('Solo el docente puede usar el panel'); }

/** Dirección de la aplicación web, si ya se implementó. */
function web_() { try { const u = ScriptApp.getService().getUrl() || ''; return /\/exec$/.test(u) ? u : ''; } catch (e) { return ''; } }
function panelLeer() {
  exigirDocente_();
  preparar_();
  return { tablas: tablas_(), planilla: SpreadsheetApp.getActive().getUrl(), materia: materia_(), web: web_(), unificada: unificada_(), formularios: enlaces_(), informes: estadoInformes_(), lista360: propiedades_().getProperty('LISTA_360') === 'si' };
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

const MATERIA = 'Materia';
function materia_() {
  const f = hoja_('Parametros').getDataRange().getValues().find(x => x[0] === MATERIA);
  return f ? String(f[1]).trim() : '';
}
const conMateria_ = t => { const m = materia_(); return m ? t + ' · ' + m : t; };
/** Cada materia usa su propia planilla: tiene su calendario, sus equipos, sus formularios y sus entregas. */
function ponerMateria_(nombre) {
  aplicar_({ Parametros: { poner: [[MATERIA, nombre]], quitar: [] } });
  SpreadsheetApp.getActive().rename('Semáforos · ' + nombre);
  // En las materias web se suma la documentación de la API, si nadie entregó nada todavía
  if (/web|full/i.test(nombre) && hoja_('Entregas_equipo').getLastRow() < 2) aplicar_({ Entregas: { poner: [['API documentada', 9]], quitar: [] } });
}
function preparar() {
  preparar_();
  if (!materia_()) {
    const ui = SpreadsheetApp.getUi(), r = ui.prompt('¿Para qué materia es esta planilla?', 'El nombre aparece en los formularios y en los correos. Usá una planilla por materia.', ui.ButtonSet.OK_CANCEL), m = r.getResponseText().trim();
    if (r.getSelectedButton() === ui.Button.OK && m) ponerMateria_(m);
  }
  avisar_('La planilla está lista.\n\n1. Abrí el panel. En Ajustes, indicá el lunes de la semana 1.\n2. En Cargar, pegá la lista del curso.\n3. Seguí con el paso 2 del menú.');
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
    const q = HOJAS[n], ya = libro.getSheetByName(n);
    if (ya) { // suma las columnas que falten si la planilla es de una versión anterior
      const t = ya.getRange(1, 1, 1, q.col.length).getValues()[0];
      if (q.col.some((c, i) => t[i] === '')) ya.getRange(1, 1, 1, q.col.length).setValues([q.col.map((c, i) => t[i] || c)]);
      return;
    }
    const h = libro.insertSheet(n);
    h.getRange(1, 1, 1, q.col.length).setValues([q.col]).setFontWeight('bold');
    h.setFrozenRows(1);
    // El texto se guarda como texto: un DNI o un código no se convierten en número ni en fecha
    q.col.forEach((_, i) => { if (q.numeros.indexOf(i) < 0) h.getRange(2, i + 1, h.getMaxRows() - 1, 1).setNumberFormat('@'); });
    if (n === 'Entregas') h.getRange(2, 1, ENTREGAS.length, 2).setValues(ENTREGAS);
  });
  // Reglas de descuento: quedan activas en las planillas de Google y se cambian en Ajustes
  const ya = {}; hoja_('Parametros').getDataRange().getValues().forEach(x => { ya[x[0]] = true; });
  const faltan = DESCUENTOS.filter(x => !ya[x[1]]).map(x => [x[1], x[0] === 'pz' ? 1 : PARAMETROS[x[0]]]);
  if (faltan.length) aplicar_({ Parametros: { poner: faltan, quitar: [] } });
  // Lista de entregas de la primera versión: se reemplaza solo si nadie la usó
  const he = hoja_('Entregas'), viejas = he.getLastRow() > 1 ? he.getRange(2, 1, he.getLastRow() - 1, 1).getValues().map(x => x[0]) : [];
  if (viejas.indexOf('Product Backlog') >= 0 && hoja_('Entregas_equipo').getLastRow() < 2) {
    he.getRange(2, 1, viejas.length, 2).clearContent();
    he.getRange(2, 1, ENTREGAS.length, 2).setValues(ENTREGAS);
  }
  codigos_();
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
  const d = datos_(), r = evaluar(d), a = analizar(d), inc = [], ficha = {}, equ = [];
  d.estudiantes.forEach(s => { ficha[s.est] = s; });
  const x2 = v => (v === null || v === undefined || v === '' ? '' : Math.round(v * 100) / 100), sem = [], cie = [];
  Object.values(r.equipos).forEach(e => e.integrantes.forEach(x => {
    const s = ficha[x.est], k = d.decisiones[x.est], quien = [e.comision, e.equipo, e.proyecto, x.est, s.apellido, s.nombre];
    x.faltas.lista.forEach(y => inc.push({ f: [e.equipo, s.apellido, s.nombre, y.que, y.detalle, y.puntos, y.justificada ? 'Sí' : ''] }));
    sem.push({ c: x.estado, f: quien.concat([x.estado, x.motivo, x.commits, x.pr, x.filas.filter(y => y.informe).length, x2(x.cumplimiento)]) });
    cie.push({ c: x.colorNota, f: quien.concat([s.dni, x2(e.nota), x2(x.factor), x2(x.sugerida), k ? k.nota : '', k ? k.fundamento : '', x.revisar || '', x2(e.faltas.total), x2(x.faltas.total)]) });
  }));
  Object.values(r.equipos).forEach(e => { const q = a[e.equipo]; equ.push({ c: q.scrum.estado, f: [e.comision, e.equipo, e.proyecto, q.sprint, q.scrum.estado, x2(q.scrum.puntos), q.scrum.cerrados, q.entregas.hechas + ' de ' + q.entregas.total, q.entregas.vencidas.join(', '), x2(q.reparto.top), q.frenado ? 'Sí' : '', q.falta.join(', ')] }); });
  Object.values(r.equipos).forEach(e => e.faltas.lista.forEach(y => inc.push({ f: [e.equipo, 'Todo el equipo', '', y.que, y.detalle, y.puntos, y.justificada ? 'Sí' : ''] })));
  tablero_('Incumplimientos', ['equipo', 'apellido', 'nombre', 'que_falto', 'detalle', 'descuento', 'justificada'], inc, 0);
  tablero_('Equipos', ['comision', 'equipo', 'proyecto', 'sprint', 'scrum', 'cumplimiento_scrum', 'sprints_cerrados', 'entregas', 'vencidas', 'mayor_concentracion', 'se_freno', 'falta_para_cerrar'], equ, 5);
  // Una fila por estudiante, con todos los datos pedidos
  const uni = [];
  d.proyectos.concat([{ equipo: '', proyecto: '', resumen: '' }]).forEach(e => d.estudiantes.filter(s => s.equipo === e.equipo).forEach(s => uni.push({ f: [s.apellido, s.nombre, s.dni, s.correo, s.usuario, s.comision || e.comision || '', e.equipo, e.proyecto, e.resumen, s.rol, e.repo || '', e.tablero || '', (d.presentadas.find(x => x.equipo === e.equipo && x.entrega === 'Requerimientos') || {}).enlace || '', e.diseno || '', e.produccion || ''] })));
  tablero_('Unificada', ['apellido', 'nombre', 'dni', 'mail', 'usuario_github', 'comision', 'equipo', 'nombre_aplicacion', 'resumen_aplicacion', 'rol', 'github', 'tablero_kanban', 'requerimientos', 'prototipos', 'descarga_o_produccion'], uni, 0, 3);
  const base = ['comision', 'equipo', 'proyecto', 'codigo', 'apellido', 'nombre'];
  tablero_('Semaforo', base.concat(['estado', 'motivo', 'commits', 'pr_aprobados', 'informes', 'cumplimiento']), sem, 7);
  tablero_('Cierre', base.concat(['dni', 'nota_grupal', 'factor', 'nota_sugerida', 'nota_decidida', 'fundamento', 'para_revisar', 'descuento_grupal', 'descuento_individual']), cie, 10, 7);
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
  if (columna) h.getRange(2, columna, filas.length, 1).setBackgrounds(filas.map(x => [COLOR[x.c] || COLOR.Pendiente]));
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
  const d = datos_(), poner = [], estados = [], vistos = {};
  const desde = fecha_(d.param.lunes); desde.setDate(desde.getDate() + (cola.semana - 1) * 7);
  const hasta = new Date(desde); hasta.setDate(hasta.getDate() + 7);
  while (cola.equipos.length && Date.now() - inicio < LIMITE_MS) {
    const nombre = cola.equipos.shift(), e = d.proyectos.find(x => x.equipo === nombre), gente = d.estudiantes.filter(s => s.equipo === nombre), porUsuario = {};
    if (!e) continue;
    const repo = limpiarRepo(e.repo);
    try {
      if (!repo) throw new Error('Falta el repositorio');
      const c = vistos[repo] = vistos[repo] || contar_(repo, desde, hasta);
      estados.push([nombre, 'Repositorio de GitHub', e.repo, null, 'Abre']);
      gente.forEach(s => {
        const u = s.usuario.toLowerCase();
        porUsuario[u] = true;
        poner.push([cola.semana, s.est, u ? c.commits[u] || 0 : '', u ? c.pr[u] || 0 : '', u ? 'si' : 'no'].concat(u ? [(c.dias[u] || []).length, c.abiertos[u] || 0, c.revisiones[u] || 0] : ['', '', '']));
      });
      const otras = Object.keys(Object.assign({}, c.commits, c.pr)).filter(u => !porUsuario[u]);
      if (otras.length) cola.avisos.push(nombre + ': cuentas sin vincular, ' + otras.join(', '));
    } catch (err) {
      cola.avisos.push(nombre + ': ' + (err.message || err));
      if (e.repo && /no existe|debe escribirse/.test(err.message || '')) estados.push([nombre, 'Repositorio de GitHub', e.repo, null, 'No abre']);
      if (err.cortar) { cola.equipos.forEach(x => cola.avisos.push(x + ': sin leer')); cola.equipos = []; }
    }
    cola.listos++;
  }
  conTurno_(() => { aplicar_({ GitHub: { poner: poner, quitar: [] }, Entregas_equipo: { poner: estados, quitar: [] } }); avisosGithub_(cola); resultados_(); });
  if (cola.equipos.length) {
    p.setProperty('COLA', JSON.stringify(cola));
    ScriptApp.newTrigger('seguirGithub').timeBased().after(60000).create();
  } else {
    p.deleteProperty('COLA');
    if (p.getProperty('LUEGO_INFORMES')) { p.setProperty('SEMANA_INFORMES', p.getProperty('LUEGO_INFORMES')); p.deleteProperty('LUEGO_INFORMES'); quitarActivador_('generarInformes'); ScriptApp.newTrigger('generarInformes').timeBased().after(60000).create(); }
  }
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
  const vistos = {}, commits = {}, pr = {}, dias = {}, abiertos = {}, revisiones = {}, base = '/repos/' + repo;
  const ramas = paginas_(base + '/branches');
  if (ramas.length > MAX_RAMAS) throw new Error('Tiene más de ' + MAX_RAMAS + ' ramas: hay que contarlo a mano');
  ramas.forEach(b => paginas_(base + '/commits?sha=' + encodeURIComponent(b.name) + '&since=' + desde.toISOString() + '&until=' + new Date(hasta - 1000).toISOString()).forEach(x => {
    if (vistos[x.sha] || x.parents.length > 1 || (x.author && x.author.type === 'Bot')) return;
    vistos[x.sha] = true;
    const u = x.author ? x.author.login.toLowerCase() : (x.commit.author.email || 'desconocido').toLowerCase();
    commits[u] = (commits[u] || 0) + 1;
    const dia = String(x.commit.author.date || '').slice(0, 10);
    dias[u] = dias[u] || []; if (dias[u].indexOf(dia) < 0) dias[u].push(dia);
  }));
  paginas_(base + '/pulls?state=all&sort=updated&direction=desc', x => new Date(x.updated_at) >= desde).forEach(x => {
    if (!x.user || x.user.type === 'Bot') return;
    const en = f => f && new Date(f) >= desde && new Date(f) < hasta, autor = x.user.login.toLowerCase();
    if (en(x.created_at)) abiertos[autor] = (abiertos[autor] || 0) + 1;
    const otras = paginas_(base + '/pulls/' + x.number + '/reviews').filter(r => r.user && r.user.type !== 'Bot' && r.user.login.toLowerCase() !== autor);
    otras.filter(r => en(r.submitted_at)).forEach(r => { const q = r.user.login.toLowerCase(); revisiones[q] = (revisiones[q] || 0) + 1; });
    if (en(x.merged_at) && otras.some(r => r.state === 'APPROVED')) pr[autor] = (pr[autor] || 0) + 1;
  });
  return { commits: commits, pr: pr, dias: dias, abiertos: abiertos, revisiones: revisiones };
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
  avisar_('Programado.\n\nTodos los días se leen los formularios y se envían los correos pendientes. Cada lunes se leen los repositorios, se controlan las entregas y se generan los informes.\n\nLos informes empiezan en modo de prueba. Para que salgan a los estudiantes, activalos desde el panel, en Informes.');
}
function quitarActivador_(n) { ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === n).forEach(t => ScriptApp.deleteTrigger(t)); }
function cadaDia() {
  conTurno_(() => { respuestas_(); resultados_(); });
  const d = datos_();
  if (propiedades_().getProperty('FORM_AVANCE') && propiedades_().getProperty('FIRMA') !== firma_(d)) crearFormularios_(d);
  enviarCola_();
}
function cadaLunes() {
  const p = datos_().param;
  if (!p.lunes) return;
  const semana = Math.floor(Math.round((Date.now() - fecha_(p.lunes)) / 864e5) / 7);
  if (semana < p.ini || semana > p.ini + SEMANAS - 1) return;
  conTurno_(() => { respuestas_(); aplicar_({ Parametros: { poner: [['Semana actual', semana]], quitar: [] } }); });
  propiedades_().setProperty('LUEGO_INFORMES', String(semana));
  iniciarGithub_(semana);
}
function menuActualizar() {
  try {
    const f = panelFormularios(), g = iniciarGithub_(datos_().param.act), a = f.avisos.concat(g.avisos);
    avisar_('Respuestas nuevas: ' + f.total + '. Repositorios leídos: ' + g.listos + (g.faltan ? '. Faltan ' + g.faltan + ': continúa sola en un minuto' : '') + '.' + (a.length ? '\n\nPara revisar:\n' + a.slice(0, 25).join('\n') : ''));
  } catch (e) { avisar_(e.message); }
}
function avisar_(t) { SpreadsheetApp.getUi().alert(t); }
