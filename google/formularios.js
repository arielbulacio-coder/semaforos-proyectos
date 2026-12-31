
/* ---------- Formularios ---------- */

const FORMS = { FORM_EQUIPO: 'Alta del equipo', FORM_AVANCE: 'Avance semanal', FORM_MASTER: 'Planilla del Scrum Master', FORM_ENTREGA: 'Entregas del equipo', FORM_ALERTA: 'Aviso al docente', FORM_360: 'Evaluación 360 final' };
const YO = '¿Quién sos?', EQUIPO = 'Equipo', CUMPLIO = { 'Cumplió': 5, 'En parte': 3, 'No cumplió': 1 };
const G_LIDER = '¿Cada integrante cumplió lo que acordaron para la semana?', G_360 = ['Cumplió lo que se comprometió a hacer', 'La calidad de su trabajo fue adecuada', 'Se comunicó y ayudó al equipo'], G_ESFUERZO = '¿Cuánto del esfuerzo total hizo cada integrante? Incluite';
const P_AVANCE = ['¿Qué hiciste desde el último informe? Nombrá la tarea o el PR', '¿Qué vas a hacer esta semana?', '¿Qué te está trabando? Si no hay nada, escribí «nada»'];

const OTROS = [3, 4, 5, 6], U_GITHUB = q => 'Usuario de GitHub: ' + q;
const usuario_ = t => String(t || '').trim().replace(/^@|^https?:[/]{2}(www\.)?github\.com[/]/i, '').replace(/[/].*$/, '');
const A_QUIEN = '¿Por quién avisás?', A_MOTIVO = '¿Qué pasa?', A_HECHO = '¿Desde cuándo y qué intentó el equipo?';
const etiqueta_ = s => s.est + ' · ' + ([s.apellido, s.nombre].filter(String).join(', ') || 'sin nombre') + (s.comision ? ' · ' + s.comision : '');
const etiquetaEquipo_ = e => e.equipo + (e.proyecto ? ' · ' + e.proyecto : '');
const codigo_ = t => String(t || '').split(' · ')[0].trim();
const gente_ = (d, f) => d.estudiantes.filter(f || (() => true)).sort((a, b) => (a.comision + a.apellido + a.nombre).localeCompare(b.comision + b.apellido + b.nombre)).map(etiqueta_);

function menuFormularios() {
  preparar_();
  const d = datos_();
  if (!d.estudiantes.length) { avisar_('Primero cargá la lista del curso.'); return; }
  crearFormularios_(d);
  avisar_('Listos. Cada estudiante recibe en su informe un enlace personal con su nombre ya puesto.\n\n' + enlaces_().map(x => x[0] + ': ' + x[1]).join('\n'));
}
function panelCrearFormularios() {
  exigirDocente_(); preparar_();
  const d = datos_();
  if (!d.estudiantes.length) throw new Error('Primero cargá la lista del curso');
  crearFormularios_(d);
  return { total: enlaces_().length };
}
function panelCrear360() {
  exigirDocente_();
  const r = seguir360();
  if (!r.equipos) throw new Error('Todavía no hay equipos cargados');
  return { equipos: r.equipos, listos: r.listos };
}
/** Manda el enlace de la 360 a quienes todavía no la respondieron. Si no alcanza el cupo, la próxima vez sigue con los que faltan. */
function panelPedir360() {
  exigirDocente_();
  return conTurno_(() => {
    const p = propiedades_(), d = datos_(), enlaces = precargador_(d);
    if (p.getProperty('LISTA_360') !== 'si') throw new Error('Primero creá la evaluación 360');
    let ya = JSON.parse(p.getProperty('PEDIDOS_360') || '[]');
    const faltan = d.estudiantes.filter(s => s.equipo && s.rol !== 'Baja' && s.correo && !d.eval360.some(x => x.evaluador === s.est) && d.estudiantes.filter(y => y.equipo === s.equipo && y.rol !== 'Baja').length > 1);
    let turno = faltan.filter(s => ya.indexOf(s.est) < 0);
    if (!turno.length) { ya = []; turno = faltan; }
    let cupo = MailApp.getRemainingDailyQuota() - RESERVA_CORREOS, n = 0;
    for (const s of turno) {
      if (cupo <= 0) break;
      const u = (enlaces(s).find(x => x[0] === FORMS.FORM_360) || [])[1];
      if (!u) continue;
      ya.push(s.est); p.setProperty('PEDIDOS_360', JSON.stringify(ya));
      MailApp.sendEmail({ to: s.correo, subject: conMateria_('Falta tu evaluación 360'), name: 'Equipo docente', replyTo: Session.getEffectiveUser().getEmail(), body: 'Hola, ' + (s.nombre || s.est) + ':\n\nTodavía no respondiste la evaluación 360 de tu equipo. Es individual y confidencial: solo la ve el docente.\n\n' + u + '\n\nSi ya la respondiste, no hace falta que hagas nada.' });
      cupo--; n++;
    }
    return { enviados: n, faltan: turno.length - n };
  });
}
/** Resume listas y equipos: si cambia, hay que actualizar los formularios. */
function firma_(d) {
  const t = JSON.stringify([d.estudiantes.map(s => [etiqueta_(s), s.equipo, s.rol === 'Baja']), d.proyectos.map(e => [etiquetaEquipo_(e), e.lider]), d.entregas]);
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return t.length + '.' + h;
}
function abrir_(k, texto) {
  const p = propiedades_();
  if (p.getProperty(k)) return FormApp.openById(p.getProperty(k)).setTitle(conMateria_(FORMS[k]));
  const f = FormApp.create(conMateria_(FORMS[k])).setTitle(conMateria_(FORMS[k])).setDescription(texto).setCollectEmail(true);
  try { f.setPublished(true); } catch (e) { /* las versiones anteriores ya lo publican */ }
  p.setProperty(k, f.getId());
  return f;
}
/** Conserva la primera pregunta, para que los enlaces precargados sigan sirviendo, y vuelve a armar el resto. */
function reiniciar_(f, titulo, opciones) {
  let primera = f.getItems()[0];
  primera = primera ? primera.asListItem() : f.addListItem().setTitle(titulo).setRequired(true);
  primera.setChoiceValues(opciones);
  // Google no borra una sección si otra pregunta todavía lleva a ella
  f.getItems(FormApp.ItemType.PAGE_BREAK).forEach(x => x.asPageBreakItem().setGoToPage(FormApp.PageNavigationType.CONTINUE));
  f.getItems(FormApp.ItemType.MULTIPLE_CHOICE).forEach(x => x.asMultipleChoiceItem().setChoiceValues(['No', 'Sí']));
  for (let i = f.getItems().length - 1; i > 0; i--) f.deleteItem(i);
  return primera;
}
const lista_ = (f, t, v, si) => f.addListItem().setTitle(t).setChoiceValues(v).setRequired(si !== false);
const texto_ = (f, t, si) => f.addTextItem().setTitle(t).setRequired(si !== false);
const largo_ = (f, t, si) => f.addParagraphTextItem().setTitle(t).setRequired(si !== false);
const grilla_ = (f, t, filas, col) => f.addGridItem().setTitle(t).setRows(filas).setColumns(col).setRequired(true);

function crearFormularios_(d) {
  const enviar = FormApp.PageNavigationType.SUBMIT, todos = gente_(d), equipos = d.proyectos.filter(e => d.estudiantes.some(s => s.equipo === e.equipo));

  let f = abrir_('FORM_AVANCE', 'Las tres preguntas de Scrum. Completalo todas las semanas, antes del lunes a las 6.');
  if (f.getItems().length) f.getItems()[0].asListItem().setChoiceValues(todos);
  else { lista_(f, YO, todos); P_AVANCE.forEach(t => largo_(f, t)); }

  const comisiones = d.estudiantes.map(s => s.comision).filter((c, i, l) => c && l.indexOf(c) === i).sort();
  if (comisiones.length) {
    f = abrir_('FORM_EQUIPO', 'Lo completa solo el Scrum Master, en nombre de todo el equipo. Si algo cambia, enviá otra vez el formulario completo: vale la última respuesta. El equipo tiene entre 4 y 6 integrantes. Scrum Master y Product Owner tienen que ser dos personas distintas.');
    const primera = reiniciar_(f, 'Comisión', comisiones), paginas = comisiones.map(c => {
      const g = gente_(d, s => s.comision === c), h = f.addPageBreakItem().setTitle(c);
      texto_(f, 'Nombre de la aplicación'); largo_(f, 'Resumen de la aplicación: qué hace y para quién');
      ['Scrum Master', 'Product Owner'].forEach(q => { lista_(f, q, g); texto_(f, U_GITHUB(q)); });
      OTROS.forEach(n => { lista_(f, 'Integrante ' + n, g, n <= MINIMO); texto_(f, U_GITHUB('integrante ' + n), n <= MINIMO); });
      texto_(f, 'Repositorio de GitHub'); texto_(f, 'Tablero Kanban');
      return h;
    });
    paginas.slice(1).forEach(h => h.setGoToPage(enviar));
    primera.setChoices(comisiones.map((c, i) => primera.createChoice(c, paginas[i])));
  }

  if (equipos.length) {
    f = abrir_('FORM_ENTREGA', 'Lo completa solo el Scrum Master, con una respuesta por entrega o cuando cambie un enlace. El enlace tiene que abrirse sin pedir permiso.');
    if (f.getItems().length) { f.getItems()[0].asListItem().setChoiceValues(equipos.map(etiquetaEquipo_)); f.getItems()[1].asListItem().setChoiceValues(d.entregas.map(x => x.entrega).filter(x => x !== 'Equipo Scrum completo')); }
    else { lista_(f, EQUIPO, equipos.map(etiquetaEquipo_)); lista_(f, 'Entrega', d.entregas.map(x => x.entrega).filter(x => x !== 'Equipo Scrum completo')); texto_(f, 'Enlace').setValidation(FormApp.createTextValidation().requireTextIsUrl().build()); }

    f = abrir_('FORM_ALERTA', 'Para avisar que alguien abandonó o no participa. Lo completa el Scrum Master; si es quien falta, lo completa el Product Owner. Solo lo ve el docente, que va a hablar con esa persona antes de decidir algo. Contá hechos, sin opiniones ni datos de salud o de la vida privada.');
    const quienes = reiniciar_(f, EQUIPO, equipos.map(etiquetaEquipo_)), hojas = equipos.map(e => {
      const h = f.addPageBreakItem().setTitle(etiquetaEquipo_(e));
      lista_(f, A_QUIEN, gente_(d, s => s.equipo === e.equipo && s.rol !== 'Baja').concat(['Todo el equipo']));
      return h;
    }), final = f.addPageBreakItem().setTitle('Qué pasa');
    f.addMultipleChoiceItem().setTitle(A_MOTIVO).setChoiceValues(['Avisó que abandona', 'No responde los mensajes', 'Responde, pero no hace sus tareas', 'Otro']).setRequired(true);
    largo_(f, A_HECHO);
    hojas.slice(1).forEach(h => h.setGoToPage(final));
    quienes.setChoices(equipos.map((e, i) => quienes.createChoice(etiquetaEquipo_(e), hojas[i])));
    quitarActivador_('alAvisar');
    ScriptApp.newTrigger('alAvisar').forForm(f).onFormSubmit().create();

    f = abrir_('FORM_MASTER', 'La completa solo el Scrum Master todas las semanas, antes del lunes a las 6.');
    const primera = reiniciar_(f, EQUIPO, equipos.map(etiquetaEquipo_)), paginas = equipos.map(e => {
      const h = f.addPageBreakItem().setTitle(etiquetaEquipo_(e));
      grilla_(f, G_LIDER, gente_(d, s => s.equipo === e.equipo && s.est !== e.lider && s.rol !== 'Baja').concat(d.estudiantes.filter(s => s.equipo === e.equipo && s.rol !== 'Baja').length < 2 ? ['Sin otros integrantes'] : []), Object.keys(CUMPLIO).concat(['No tenía tarea']));
      largo_(f, 'Contá un hecho concreto de la semana');
      return h;
    });
    const sprint = f.addPageBreakItem().setTitle('El sprint'), numeros = Array.from({ length: SPRINTS }, (_, i) => String(i + 1));
    const hubo = f.addMultipleChoiceItem().setTitle('¿Esta semana cerraron o planificaron un sprint?').setRequired(true);
    const cierre = f.addPageBreakItem().setTitle('Cierre: revisión y retrospectiva');
    lista_(f, 'Sprint que cerraron', numeros, false); texto_(f, 'Tareas terminadas', false); texto_(f, 'Enlace al incremento que mostraron', false);
    f.addMultipleChoiceItem().setTitle('¿El Product Owner aceptó el incremento?').setChoiceValues(['Sí', 'No']);
    largo_(f, 'Una mejora concreta para el próximo sprint', false);
    f.addMultipleChoiceItem().setTitle('¿Aplicaron la mejora del sprint anterior?').setChoiceValues(['Sí', 'No', 'Es el primer sprint']);
    f.addPageBreakItem().setTitle('Planificación');
    lista_(f, 'Sprint que planificaron', numeros, false); largo_(f, 'Objetivo del sprint', false); texto_(f, 'Tareas comprometidas', false);
    hubo.setChoices([hubo.createChoice('No', enviar), hubo.createChoice('Sí', cierre)]);
    paginas.slice(1).forEach(h => h.setGoToPage(sprint));
    primera.setChoices(equipos.map((e, i) => primera.createChoice(etiquetaEquipo_(e), paginas[i])));
  }
  propiedades_().setProperty('FIRMA', firma_(d));
}

/** Se crea al final, cuando los equipos ya no cambian. Con muchos equipos se arma por partes y sigue sola. */
function crear360() {
  const r = seguir360();
  avisar_(r.equipos ? 'La evaluación 360 está en marcha: ' + r.listos + ' de ' + r.equipos + ' equipos.' + (r.listos < r.equipos ? ' Google sigue en un minuto.' : ' El enlace sale en los informes semanales. También podés compartirlo:\n\n' + r.enlace) : 'Todavía no hay equipos.');
}
function seguir360() {
  quitarActivador_('seguir360');
  const inicio = Date.now();
  const d = datos_(), equipos = d.proyectos.filter(e => d.estudiantes.filter(s => s.equipo === e.equipo && s.rol !== 'Baja').length > 1), enviar = FormApp.PageNavigationType.SUBMIT;
  if (!equipos.length) return { equipos: 0 };
  const f = abrir_('FORM_360', 'Es individual y confidencial: solo la ve el docente. En las grillas, 1 es nada y 5 es totalmente. En el esfuerzo, poné partes: si alguien hizo el doble que otra persona, dale el doble. El sistema lo lleva a 100.');
  const seccion = () => f.getItems(FormApp.ItemType.PAGE_BREAK).map(x => x.asPageBreakItem()), ya = seccion().map(x => x.getTitle());
  if (!f.getItems().length) lista_(f, EQUIPO, ['En preparación']);
  for (const e of equipos) {
    if (ya.indexOf(etiquetaEquipo_(e)) >= 0) continue;
    if (Date.now() - inicio > LIMITE_MS - 60000) break;
    ya.push(etiquetaEquipo_(e));
    const g = gente_(d, s => s.equipo === e.equipo && s.rol !== 'Baja'), h = f.addPageBreakItem().setTitle(etiquetaEquipo_(e));
    if (ya.length > 1) h.setGoToPage(enviar);
    lista_(f, YO, g);
    G_360.forEach(t => grilla_(f, t, g, ['1', '2', '3', '4', '5']));
    grilla_(f, G_ESFUERZO, g, ['0', '1', '2', '3', '4', '5']);
    largo_(f, 'Contá un hecho concreto de al menos dos compañeros');
  }
  const listos = equipos.filter(e => ya.indexOf(etiquetaEquipo_(e)) >= 0).length;
  if (listos < equipos.length) ScriptApp.newTrigger('seguir360').timeBased().after(60000).create();
  else {
    const primera = f.getItems()[0].asListItem(), paginas = seccion();
    primera.setChoices(equipos.map(e => primera.createChoice(etiquetaEquipo_(e), paginas.find(x => x.getTitle() === etiquetaEquipo_(e)))));
    propiedades_().setProperty('LISTA_360', 'si');
  }
  return { equipos: equipos.length, listos: listos, enlace: f.getPublishedUrl() };
}

function enlaces_() {
  const p = propiedades_();
  return Object.keys(FORMS).filter(k => p.getProperty(k)).map(k => { try { return [FORMS[k], FormApp.openById(p.getProperty(k)).getPublishedUrl()]; } catch (e) { return [FORMS[k], '']; } });
}
/** Enlaces con el nombre o el equipo ya puestos. */
function precargador_(d) {
  const p = propiedades_(), hechos = {};
  const uno = (k, valor) => {
    if (!p.getProperty(k)) return '';
    const c = k + valor;
    if (!hechos[c]) {
      const f = hechos[k] = hechos[k] || FormApp.openById(p.getProperty(k)), i = f.getItems()[0].asListItem();
      hechos[c] = f.createResponse().withItemResponse(i.createResponse(valor)).toPrefilledUrl();
    }
    return hechos[c];
  };
  return s => {
    const e = d.proyectos.find(x => x.equipo === s.equipo), r = [];
    r.push(['Avance semanal', uno('FORM_AVANCE', etiqueta_(s))]);
    if (e && e.lider === s.est) r.push(['Planilla del Scrum Master', uno('FORM_MASTER', etiquetaEquipo_(e))], ['Entregas y enlaces del equipo', uno('FORM_ENTREGA', etiquetaEquipo_(e))]);
    if (e && p.getProperty('LISTA_360')) r.push(['Evaluación 360 final', uno('FORM_360', etiquetaEquipo_(e))]);
    if (e && (e.lider === s.est || e.po === s.est)) r.push(['Avisar al docente si alguien abandona o no participa', uno('FORM_ALERTA', etiquetaEquipo_(e))]);
    return r.filter(x => x[1]);
  };
}

/** Una respuesta enviada antes del lunes a las 6 cuenta para la semana que terminó. */
function semanaDe_(p, fecha) { return Math.floor((fecha.getTime() - 6 * 36e5 - fecha_(p.lunes).getTime()) / 6048e5) + 1; }

/** Suma las respuestas nuevas. Si alguien respondió dos veces, vale la última. */
function respuestas_() {
  const p = propiedades_(), d = datos_(), antes = aTablas(d), avisos = [], alertas = [], hasta = {};
  let total = 0;
  const persona = c => d.estudiantes.find(s => s.est === c), equipo = c => d.proyectos.find(e => e.equipo === c), num = x => { const n = parseFloat(String(x || '').replace(',', '.')); return isFinite(n) ? n : null; };
  const poner = (lista, igual, x) => { const i = lista.findIndex(igual); if (i < 0) lista.push(x); else lista[i] = Object.assign({}, lista[i], x); };
  /** Cambiar un enlace que ya se podía abrir no lo convierte en una entrega tardía. */
  const presenta = (eq, entrega, enlace, w) => {
    if (!enlace) return;
    const x = d.presentadas.find(y => y.equipo === eq && y.entrega === entrega), vale = x && x.enlace && !/^(No abre|Sin permiso)$/.test(x.estado);
    poner(d.presentadas, y => y === x, { equipo: eq, entrega: entrega, enlace: enlace, semana: vale ? x.semana : Math.max(1, w), estado: '' });
  };
  Object.keys(FORMS).forEach(k => {
    if (!p.getProperty(k)) return;
    if (!d.param.lunes && k !== 'FORM_EQUIPO' && k !== 'FORM_ALERTA') return;
    const desde = Number(p.getProperty(k + '_HASTA') || 0), form = FormApp.openById(p.getProperty(k));
    const lista = (desde ? form.getResponses(new Date(desde)) : form.getResponses()).filter(r => r.getTimestamp().getTime() > desde);
    lista.forEach(r => {
      total++;
      const v = {}, grilla = {}, correo = String(r.getRespondentEmail() || '').toLowerCase();
      r.getItemResponses().forEach(x => {
        const i = x.getItem(), t = i.getTitle(), z = x.getResponse();
        if (i.getType() === FormApp.ItemType.GRID) i.asGridItem().getRows().forEach((f, n) => { (grilla[t] = grilla[t] || []).push([codigo_(f), z[n]]); });
        else if (z !== '' && z !== null && z !== undefined) v[t] = z;
      });
      const w = d.param.lunes ? semanaDe_(d.param, r.getTimestamp()) : 0, yo = codigo_(v[YO]), s = persona(yo), e = equipo(codigo_(v[EQUIPO])), quien = x => [x.apellido, x.nombre].filter(String).join(', ') || x.est;
      const ajeno = x => { if (x && correo && x.correo && x.correo.toLowerCase() !== correo) avisos.push(FORMS[k] + ': respondieron por ' + quien(x) + ' desde ' + correo); };
      if (k === 'FORM_AVANCE') {
        if (!s) return;
        ajeno(s);
        const traba = String(v[P_AVANCE[2]] || ''), hice = String(v[P_AVANCE[0]] || '');
        poner(d.semanal, x => x.est === yo && x.semana === w, { semana: w, est: yo, hice: hice, enlace: (hice.match(/https?:[/]{2}\S+/) || [''])[0], bloqueo: hayTraba(traba), detalle: hayTraba(traba) ? traba : '', ia: '', proximo: String(v[P_AVANCE[1]] || '') });
      }
      if (k === 'FORM_EQUIPO') {
        const lider = persona(codigo_(v['Scrum Master'])), po = persona(codigo_(v['Product Owner']));
        if (!lider || !po) return;
        ajeno(lider);
        if (lider === po) avisos.push('Alta del equipo de ' + quien(lider) + ': Scrum Master y Product Owner son la misma persona');
        let q = equipo(lider.equipo);
        if (!q) {
          const c = (lider.comision.match(/\d+/) || [''])[0], base = c ? 'C' + c + '-' : lider.comision + ' ';
          let n = 1; while (equipo(base + n)) n++;
          d.proyectos.push(q = { equipo: base + n, comision: lider.comision, proyecto: '', repo: '', tablero: '', diseno: '', produccion: '', lider: '', po: '', tecnica: null, gestion: null, reflexion: null, defensa: null, resumen: '' });
        }
        Object.assign(q, { proyecto: String(v['Nombre de la aplicación'] || '').trim(), resumen: String(v['Resumen de la aplicación: qué hace y para quién'] || '').trim(), lider: lider.est, po: po === lider ? '' : po.est, repo: String(v['Repositorio de GitHub'] || '').trim(), tablero: String(v['Tablero Kanban'] || '').trim() });
        presenta(q.equipo, 'Repositorio de GitHub', q.repo, w); presenta(q.equipo, 'Tablero Kanban', q.tablero, w);
        const gente = [[lider.est, v[U_GITHUB('Scrum Master')]], [po.est, v[U_GITHUB('Product Owner')]]].concat(OTROS.map(n => [codigo_(v['Integrante ' + n]), v[U_GITHUB('integrante ' + n)]])).filter((x, i, l) => persona(x[0]) && l.findIndex(y => y[0] === x[0]) === i);
        d.estudiantes.filter(x => x.equipo === q.equipo && x.rol !== 'Baja' && !gente.some(y => y[0] === x.est)).forEach(x => { x.equipo = ''; x.rol = ''; avisos.push(quien(x) + ': ' + q.equipo + ' ya no lo incluye. Quedó sin equipo'); });
        gente.forEach(y => {
          const x = persona(y[0]), u = usuario_(y[1]), otro = u && d.estudiantes.find(z => z !== x && z.usuario.toLowerCase() === u.toLowerCase());
          if (x.equipo && x.equipo !== q.equipo) { avisos.push(quien(x) + ': figura en ' + x.equipo + ' y también lo sumó ' + q.equipo + '. No se cambió'); return; }
          if (x.rol === 'Baja') { avisos.push(quien(x) + ': tiene la baja confirmada y ' + q.equipo + ' volvió a incluirlo. No se cambió'); return; }
          x.equipo = q.equipo; x.rol = x === lider ? 'Scrum Master' : x === po ? 'Product Owner' : 'Desarrollo';
          if (otro) avisos.push(quien(x) + ': el usuario de GitHub ' + u + ' ya es de ' + quien(otro) + '. No se cambió'); else if (u) x.usuario = u;
        });
      }
      if (k === 'FORM_ENTREGA' && e) {
        ajeno(persona(e.lider));
        const propio = PROPIAS[v.Entrega];
        if (propio) e[propio] = String(v.Enlace || '').trim();
        presenta(e.equipo, String(v.Entrega), String(v.Enlace || '').trim(), w);
      }
      if (k === 'FORM_ALERTA' && e) {
        const c = codigo_(v[A_QUIEN]), autor = d.estudiantes.find(x => correo && x.correo.toLowerCase() === correo), destino = persona(c) ? [c] : d.estudiantes.filter(x => x.equipo === e.equipo && x.rol !== 'Baja').map(x => x.est);
        if (!autor || autor.equipo !== e.equipo) avisos.push(FORMS[k] + ' de ' + e.equipo + ': llegó desde ' + (correo || 'un correo sin registrar') + ', que no es de un integrante del equipo');
        destino.forEach(est => {
          const x = d.alertas.find(y => y.semana === w && y.equipo === e.equipo && y.est === est), hecho = String(v[A_HECHO] || '').trim();
          if (x) { if (x.detalle.indexOf(hecho) < 0) x.detalle += '\n' + hecho; x.motivo = v[A_MOTIVO]; if (x.estado === 'Resuelta') x.estado = 'Pendiente'; }
          else d.alertas.push({ semana: w, equipo: e.equipo, est: est, informa: autor ? autor.est : correo, motivo: String(v[A_MOTIVO] || ''), detalle: hecho, estado: 'Pendiente', nota: '' });
          alertas.push(e.equipo + ' ' + e.proyecto + ', por ' + quien(persona(est)) + ': ' + v[A_MOTIVO] + '.\n' + hecho + '\nAvisa: ' + (autor ? quien(autor) : correo));
        });
      }
      if (k === 'FORM_MASTER' && e) {
        ajeno(persona(e.lider));
        (grilla[G_LIDER] || []).forEach(x => {
          const puntaje = CUMPLIO[x[1]] || null;
          if (persona(x[0])) poner(d.liderazgo, y => y.semana === w && y.evaluador === e.lider && y.evaluado === x[0], { semana: w, evaluador: e.lider, evaluado: x[0], puntaje: puntaje, hecho: puntaje ? '' : 'No tenía tarea' });
        });
        if (d.liderazgo.length && v['Contá un hecho concreto de la semana']) { const z = d.liderazgo.filter(y => y.semana === w && y.evaluador === e.lider)[0]; if (z) z.hecho = String(v['Contá un hecho concreto de la semana']); }
        const cerro = num(v['Sprint que cerraron']), plan = num(v['Sprint que planificaron']), nuevo = n => d.sprints.find(x => x.equipo === e.equipo && x.sprint === n) || { equipo: e.equipo, sprint: n, objetivo: '', comprometidas: null, terminadas: null, incremento: '', aceptado: false, mejora: '', aplicada: false };
        if (cerro) poner(d.sprints, x => x.equipo === e.equipo && x.sprint === cerro, Object.assign(nuevo(cerro), { terminadas: num(v['Tareas terminadas']), incremento: String(v['Enlace al incremento que mostraron'] || '').trim(), aceptado: v['¿El Product Owner aceptó el incremento?'] === 'Sí', mejora: String(v['Una mejora concreta para el próximo sprint'] || '').trim(), aplicada: v['¿Aplicaron la mejora del sprint anterior?'] === 'Sí' }));
        if (plan) poner(d.sprints, x => x.equipo === e.equipo && x.sprint === plan, Object.assign(nuevo(plan), { objetivo: String(v['Objetivo del sprint'] || '').trim(), comprometidas: num(v['Tareas comprometidas']) }));
      }
      if (k === 'FORM_360' && e && s && s.equipo === e.equipo) {
        ajeno(s);
        const partes = {}; (grilla[G_ESFUERZO] || []).forEach(x => { partes[x[0]] = Number(x[1]) || 0; });
        const suma = Object.keys(partes).reduce((a, c) => a + partes[c], 0), nota = (i, c) => { const x = (grilla[G_360[i]] || []).find(y => y[0] === c); return x && c !== yo ? num(x[1]) : null; };
        Object.keys(partes).filter(persona).forEach(c => poner(d.eval360, x => x.evaluador === yo && x.evaluado === c, { evaluador: yo, evaluado: c, cumplimiento: nota(0, c), calidad: nota(1, c), comunicacion: nota(2, c), ayuda: null, esfuerzo: suma ? Math.round(partes[c] / suma * 1e4) / 100 : null, hecho: c === yo ? String(v['Contá un hecho concreto de al menos dos compañeros'] || '') : '' }));
      }
    });
    if (lista.length) hasta[k] = Math.max.apply(null, lista.map(r => r.getTimestamp().getTime()));
  });
  aplicar_(diferencias(antes, aTablas(d)));
  Object.keys(hasta).forEach(k => p.setProperty(k + '_HASTA', String(hasta[k])));
  if (avisos.length) guardarAvisos_(avisos);
  if (alertas.length && MailApp.getRemainingDailyQuota() > 0) MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: conMateria_('Un equipo pide que intervengas'), body: alertas.join('\n\n') + '\n\nEs la versión de una parte: conviene hablar con la persona antes de decidir. Registrá qué hiciste en el panel, en su ficha.' });
  return { total: total, avisos: avisos };
}
/** Corre en el momento en que un equipo envía un aviso. */
function alAvisar() { conTurno_(() => { respuestas_(); resultados_(); }); }
/** Los avisos de las lecturas automáticas quedan en una pestaña y llegan en el resumen del lunes. */
function guardarAvisos_(avisos) {
  const libro = SpreadsheetApp.getActive(), h = libro.getSheetByName('Avisos') || libro.insertSheet('Avisos');
  if (!h.getLastRow()) h.getRange(1, 1, 1, 2).setValues([['fecha', 'aviso']]).setFontWeight('bold');
  const n = h.getLastRow() + 1;
  if (h.getMaxRows() < n + avisos.length) h.insertRowsAfter(h.getMaxRows(), avisos.length + 1);
  h.getRange(n, 1, avisos.length, 2).setValues(avisos.map(a => [new Date(), celda_(a)]));
}
/** Pone código a quienes se pegaron en Estudiantes sin él. */
function codigos_() {
  const h = hoja_('Estudiantes'), n = h.getLastRow() - 1;
  if (n < 1) return;
  const f = h.getRange(2, 1, n, HOJAS.Estudiantes.col.length).getValues(), usados = {};
  f.forEach(x => { usados[String(x[0]).trim()] = true; });
  let i = 1, cambio = false;
  f.forEach(x => {
    if (String(x[0]).trim() || !(String(x[4]).trim() || String(x[5]).trim())) return;
    while (usados['E' + i]) i++;
    x[0] = 'E' + i; usados[x[0]] = true; cambio = true;
  });
  if (cambio) h.getRange(2, 1, n, 1).setValues(f.map(x => [x[0]]));
}
