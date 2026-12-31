import { controlar, vacio, SEMANAS } from './motor.js';
import { abrir, guardar, olvidar, validar, importarPlanilla, leerPersona, limpiarDni, descargar, csv } from './datos.js';
import { contar, limpiarRepo } from './github.js';
import { EN_GOOGLE, APP, llamar, observar, pendiente, leerNube, guardarNube, esperarGuardado } from './nube.js';
import { analizar, evaluar, datosFaltantes, sinNombres as quitarNombres, verDni, ESTADOS } from './scrum.js';
import { DEMOS, crearDemo, informeDemo, nubeDemo } from './demo.js';
import { contexto, informeEstudiante, informeEquipo, informeGeneral, aTexto, leerCorreos } from './informe.js';
import { enlaceValido, leerCursos, guardarCursos, sumarCurso } from './cursos.js';
import { mensaje, pedidoIndividual, pedidoGrupal } from './textos.js';

const $ = s => document.querySelector(s), vista = $('#vista');
let demo = '', cursos = EN_GOOGLE ? [] : leerCursos(), d = EN_GOOGLE ? null : abrir(), nube = null, fallo = '', com = '', rutaNube = '#/semana', ver = d?.param.act, token = '', instalar = null, memoria = false;

/* ---------- Utilidades ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, k = 2) => (v === null || v === undefined || v === '' ? '—' : Number(v).toLocaleString('es-AR', { minimumFractionDigits: k, maximumFractionDigits: k }));
const pct = v => (v === null || v === undefined ? '—' : Math.round(v * 100) + ' %');
const luz = (e, c = '', t = '') => `<span class="luz ${e} ${c}" role="img" aria-label="${esc(t + e)}" title="${esc(t + e)}">${e === 'Pendiente' ? '?' : e[0]}</span>`;
const url = v => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
const ruta = (...p) => '#/' + p.map(encodeURIComponent).join('/');
const leerNum = v => { const t = String(v).trim().replace(',', '.'); return t === '' || !Number.isFinite(+t) ? null : +t; };
const limita = (v, a, b) => (v === null ? null : Math.min(b, Math.max(a, v)));
const fecha = w => { if (!d.param.lunes) return ''; const f = new Date(d.param.lunes + 'T00:00:00'); f.setDate(f.getDate() + (w - 1) * 7); return f; };
const dia = f => (f ? f.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }) : '');
const ficha = c => d.estudiantes.find(s => s.est === c) || { est: c };
const nom = c => { const s = ficha(c); return [s.apellido, s.nombre].filter(Boolean).join(', ') || c; };
const porNombre = (a, b) => nom(a.est).localeCompare(nom(b.est), 'es');
const sinNombres = t => quitarNombres(d, t);
const orden = { Rojo: 0, Amarillo: 1, Pendiente: 2, Verde: 3 };

function avisar(texto, boton, accion) {
  const c = document.createElement('div');
  c.textContent = texto;
  if (boton) { const b = document.createElement('button'); b.textContent = boton; b.onclick = () => { c.remove(); accion(); }; c.append(b); }
  $('#avisos').replaceChildren(c);
  if (accion !== recargar) setTimeout(() => c.remove(), boton ? 9000 : 4500);
}
/* La demo no toca los datos guardados. Solo se recuerda, en esta pestaña, cuál estaba abierta */
const EN_LINEA = () => EN_GOOGLE || !!demo;
function recordarDemo(k) { try { if (k) sessionStorage.setItem('semaforos-demo', k); else sessionStorage.removeItem('semaforos-demo'); } catch { /* sin almacenamiento */ } }
function abrirDemo(k) { demo = k; d = crearDemo(k); nube = nubeDemo(d, k); ver = d.param.act; com = ''; recordarDemo(k); }
function salirDemo() { demo = ''; nube = null; d = abrir(); ver = d?.param.act; com = ''; recordarDemo(''); }
const recargar = () => location.reload();
/* Dentro de Google la dirección no se puede usar para navegar: la ruta se guarda en memoria */
const rutaActual = () => (EN_GOOGLE ? rutaNube : location.hash);
function ir(r) { if (!EN_GOOGLE) { location.hash = r; return; } rutaNube = r; pintar(); scrollTo(0, 0); vista.focus({ preventScroll: true }); }
function salvar() {
  if (EN_GOOGLE) return guardarNube(d);
  if (demo) return;
  if (guardar(d)) return;
  if (!memoria) { memoria = true; avisar('Este navegador no permite guardar. Descargá un respaldo antes de cerrar.'); }
}
async function copiar(t) {
  try { await navigator.clipboard.writeText(t); avisar('Copiado.'); } catch {
    const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select();
    const bien = document.execCommand('copy'); a.remove(); avisar(bien ? 'Copiado.' : 'No se pudo copiar. Seleccioná el texto a mano.');
  }
}
const hoy = () => new Date().toLocaleDateString('sv-SE');
function reemplazar(nuevo, texto) {
  if (demo) salirDemo();
  const antes = d;
  d = nuevo; ver = d.param.act; salvar(); ir('#/semana'); pintar();
  avisar(texto, antes ? 'Deshacer' : '', () => { d = antes; ver = d.param.act; salvar(); pintar(); });
}

/* ---------- Pantallas ---------- */
const inicio = () => `<h1>Seguí a cada equipo y a cada estudiante</h1>
<p style="margin-top:12px">Un semáforo semanal muestra a quién conviene acercarse. Al cierre, la aplicación sugiere una nota grupal y una individual, con la cuenta a la vista. La nota la decidís vos.</p>
<section><h2>Mis cursos</h2>${cursos.length ? `<p class="suave">Los datos están en tus planillas privadas de Google. Entrás con tu cuenta.</p><ul class="lista tareas">${cursos.map((x, i) => `<li><b>${esc(x.materia)}</b><span class="fila"><a class="boton fuerte" href="${esc(x.enlace)}" target="_blank" rel="noopener noreferrer">Abrir</a><button data-a="quitar-curso" data-v="${i}" aria-label="Quitar ${esc(x.materia)}">Quitar</button></span></li>`).join('')}</ul><p class="suave" style="margin-top:12px">Si Google dice que no pudo abrir el archivo, hay otra cuenta abierta en el navegador. Usá un perfil o una ventana de incógnito donde solo esté la tuya.</p><p><a href="#/conectar">Conectar otro curso</a></p>` : '<p>Conectá tus planillas de Google para trabajar con los datos reales.</p><a class="boton fuerte" href="#/conectar">Conectar un curso</a>'}</section>
<section><h2>Demo</h2><p>Dos cursos inventados, para probar todo o mostrarlo en clase. Los cambios no se guardan.</p><p class="fila">${Object.entries(DEMOS).map(([k, m]) => `<button data-a="demo" data-v="${k}">${esc(m)}</button>`).join('')}</p></section>
<section><h2>Trabajar sin Google</h2><p>Los datos quedan solo en este dispositivo y no se envían a ningún servidor. Como incluyen nombres y DNI, usá uno tuyo, con clave.</p><p class="fila">${abrir() ? '<button class="fuerte" data-a="local">Seguir con mi curso guardado</button>' : '<button data-a="nuevo">Empezar un curso</button>'}<button data-a="elegir-xlsx">Traer una planilla .xlsx</button><button data-a="elegir-json">Abrir un respaldo</button></p></section>`;
function pConectar(materia, enlace) {
  const e = enlaceValido(enlace || '');
  return `<a class="volver" href="#/inicio">‹ Inicio</a><h1>Conectar un curso</h1>
${enlace && !e ? '<p style="margin-top:12px"><b>Ese enlace no es de un panel de Google.</b></p>' : ''}<form data-f="conectar" class="campos" style="margin-top:16px"><label>Materia<input name="materia" required maxlength="80" value="${esc(materia || '')}"></label><label style="grid-column:span 2">Enlace del panel <small>empieza con script.google.com</small><input name="enlace" type="url" required value="${esc(e)}"></label><button class="fuerte">Guardar</button></form>
<section><h2>De dónde sale el enlace</h2><ol class="simple"><li>Abrí la planilla del curso y entrá a Extensiones › Apps Script.</li><li>Elegí Implementar › Nueva implementación › Aplicación web.</li><li>En «Ejecutar como», dejá tu cuenta. En «Quién tiene acceso», elegí Solo yo.</li><li>Copiá la dirección que termina en /exec.</li></ol><p>El enlace se guarda en este dispositivo. No sirve sin tu cuenta de Google.</p></section>`;
}

const comisiones = () => [...new Set(d.proyectos.map(e => e.comision).filter(Boolean))];
const deCom = e => !com || e.comision === com;
const filtro = () => { const c = comisiones(); if (!c.includes(com)) com = ''; return c.length < 2 ? '' : `<label>Comisión<select id="com"><option value="">Todas</option>${c.map(x => `<option ${x === com ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`; };
const cargando = () => fallo ? `<h1>No se pudo abrir la planilla</h1><p style="margin-top:12px">${esc(fallo)}</p>${/PERMISSION_DENIED/.test(fallo) ? '<p>Suele pasar cuando Chrome tiene varias cuentas de Google abiertas. Abrí la planilla en un perfil de Chrome o en una ventana de incógnito donde solo esté tu cuenta.</p>' : ''}<button class="fuerte" data-a="releer">Reintentar</button>` : '<h1>Abriendo tu planilla…</h1>';
const franja = () => (demo ? `<div class="franja"><p><b>Demo de ${esc(DEMOS[demo])}: todo es inventado.</b> Los cambios no se guardan.</p>${Object.keys(DEMOS).filter(k => k !== demo).map(k => `<button data-a="demo" data-v="${k}">Ver ${esc(DEMOS[k])}</button>`).join('')}<button data-a="demo" data-v="${demo}">Reiniciar</button><button data-a="salir-demo">Salir</button></div>` : d.ejemplo ? `<div class="franja"><p><b>Estás viendo datos ficticios.</b> Podés cambiar lo que quieras.</p><button data-a="nuevo">Empezar mi curso</button><button data-a="elegir-xlsx">Traer mi planilla</button></div>` : '');

const pasos = () => `<div class="pasos"><button data-a="sem" data-v="-1" aria-label="Semana anterior" ${ver <= d.param.ini ? 'disabled' : ''}>‹</button><button data-a="sem" data-v="1" aria-label="Semana siguiente" ${ver >= d.param.ini + SEMANAS - 1 ? 'disabled' : ''}>›</button></div>`;

const abiertas = () => d.alertas.filter(x => x.estado === 'Pendiente' || x.estado === 'En seguimiento');
function avisosEquipos() {
  const l = abiertas().filter(x => deCom(d.proyectos.find(e => e.equipo === x.equipo) || {})).sort((a, b) => ESTADOS.indexOf(a.estado) - ESTADOS.indexOf(b.estado) || b.semana - a.semana);
  return l.length ? `<section><h2>${l.length} ${l.length === 1 ? 'aviso' : 'avisos'} de los equipos</h2><p class="suave">Es lo que cuenta el equipo. Hablá con la persona antes de decidir.</p><ul class="lista">${l.map(x => `<li><a href="${ruta('estudiante', x.est)}"><span class="luz c ${x.estado === 'Pendiente' ? 'Rojo' : 'Amarillo'}" aria-hidden="true">!</span><span><b>${esc(nom(x.est))}</b> <span class="suave">${esc(x.equipo)}</span><br>${esc(x.motivo)}</span><span class="der suave">Semana ${x.semana}<br>${esc(x.estado)}</span></a></li>`).join('')}</ul></section>` : '';
}
const verAlertas = id => { const l = d.alertas.map((x, i) => [x, i]).filter(x => x[0].est === id).reverse(); return l.length ? `<section><h2>Avisos del equipo</h2><p class="suave">No aparecen en los informes de los estudiantes. Con «Baja confirmada», la persona deja de contar en las metas del equipo y no recibe más informes. Sus datos se conservan.</p>${l.map(([x, i]) => `<blockquote><b>Semana ${x.semana}: ${esc(x.motivo)}</b><br><span style="white-space:pre-line">${esc(x.detalle)}</span><br><span class="suave">Avisa: ${esc(nom(x.informa))}</span><div class="campos" style="margin-top:10px"><label>Estado<select data-c="alerta-estado" data-v="${i}">${ESTADOS.map(e => `<option ${e === x.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></label><label style="grid-column:span 2">Qué hiciste<input data-c="alerta-nota" data-v="${i}" value="${esc(x.nota)}"></label></div></blockquote>`).join('')}</section>` : ''; };

function pSemana() {
  if (!d.proyectos.length && EN_GOOGLE) return `<h1>Tu planilla está lista</h1><p style="margin-top:12px">Falta traer los equipos.</p><a class="boton fuerte" href="#/cargar/archivos">Traer equipos</a>`;
  if (!d.proyectos.length) return `${franja()}<h1>Tu curso está vacío</h1><p style="margin-top:12px">Empezá por los equipos y sus integrantes. Podés pegar la lista desde una planilla.</p><a class="boton fuerte" href="#/cargar/equipos">Agregar equipos</a>`;
  const f0 = filtro(), r = evaluar(d, ver), eq = Object.values(r.equipos).filter(deCom), mirar = Object.values(r.estudiantes).filter(x => x.estado !== 'Verde' && x.equipo && x.rol !== 'Baja' && deCom(r.equipos[x.equipo] || {})).sort((a, b) => orden[a.estado] - orden[b.estado] || a.equipo.localeCompare(b.equipo) || porNombre(a, b));
  const f = fecha(ver), act = d.param.act, a = conScrum() ? analizar(d, ver) : {};
  return `${franja()}<div class="cab"><div><h1>Semana ${ver}</h1><p class="suave" style="margin:4px 0 0">${nube?.materia ? esc(nube.materia) + '. ' : ''}${f ? 'Desde el lunes ' + dia(f) + '. ' : ''}${ver === act ? 'Es la semana actual del curso.' : `La semana actual es la ${act}.`}</p></div>${f0}${pasos()}
${ver !== act ? `<button data-a="fijar">Marcarla como actual</button>` : `<a class="boton" href="#/cargar/semana">Cargar la semana</a>`}</div>
${avisosEquipos()}
<section><h2>${mirar.length ? `${mirar.length} ${mirar.length === 1 ? 'persona' : 'personas'} para mirar` : 'Nadie necesita atención especial'}</h2><p class="suave">${mirar.length ? 'El color es un motivo para conversar, no una sanción.' : 'Todo el curso está al día según los datos cargados.'}</p>
${mirar.length ? `<ul class="lista">${mirar.map(x => `<li><a href="${ruta('estudiante', x.est)}">${luz(x.estado)}<span><b>${esc(nom(x.est))}</b> <span class="suave">${esc(x.equipo)}</span><br>${esc(x.motivo)}</span><span class="der suave">${x.commits} commits, ${x.pr} PR</span></a></li>`).join('')}</ul>` : ''}</section>
<section><h2>Equipos</h2><ul class="lista">${eq.map(e => `<li><a href="${ruta('equipo', e.equipo)}">${luz(e.estado)}<span><b>${esc(e.equipo)}</b> <span class="suave">${esc(e.proyecto)}</span><br><span class="luces">${e.integrantes.map(x => luz(x.estado, 'c', nom(x.est) + ': ')).join('')}</span></span><span class="der suave">${e.informes} de ${e.integrantes.length} informes${e.bloqueos ? `<br>${e.bloqueos} con bloqueo` : ''}${a[e.equipo] ? `<br>Scrum ${pct(a[e.equipo].scrum.puntos)}${a[e.equipo].frenado ? ', se frenó' : ''}` : ''}</span></a></li>`).join('')}</ul></section>`;
}

const historia = (m, titulo) => {
  const ws = m[0]?.filas.map(f => f.semana) || [];
  return `<div class="desliza"><table><thead><tr><th scope="col">${titulo}</th>${ws.map(w => `<th scope="col" class="cen">S${w}</th>`).join('')}<th scope="col">Commits</th><th scope="col">PR</th><th scope="col">Cumplimiento</th></tr></thead><tbody>${[...m].sort(porNombre).map(x => `<tr><td class="quien"><a href="${ruta('estudiante', x.est)}">${esc(nom(x.est))}</a></td>${x.filas.map(f => `<td class="cen">${luz(f.estado, 'c', `Semana ${f.semana}: `)}</td>`).join('')}<td>${x.commits}</td><td>${x.pr}</td><td>${pct(x.cumplimiento)}</td></tr>`).join('')}</tbody></table></div>`;
};

function fichaEquipo(e) {
  const max = Math.max(0, ...e.integrantes.map(x => x.commits));
  return [`Equipo: ${e.equipo}. Proyecto: ${e.proyecto}. Semana ${ver}. Estado: ${e.estado}.`, `Informes: ${e.informes} de ${e.integrantes.length}. Bloqueos: ${e.bloqueos}. Mayor concentración de commits: ${e.commits ? Math.round(max / e.commits * 100) + ' % en una cuenta' : 'sin commits'}.`,
    ...e.integrantes.map(x => `- ${x.est}: ${x.estado}, ${x.motivo.toLowerCase()}; ${x.commits} commits, ${x.pr} PR aprobados, cumplimiento ${pct(x.cumplimiento)}.`)].join('\n');
}

const conScrum = () => EN_LINEA() || d.sprints.length > 0;
const enlazar = (u, t) => (url(u) ? `<a href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>` : esc(t));
function verScrum(id, m) {
  const x = analizar(d, ver)[id], s = x.scrum, sp = d.sprints.filter(y => y.equipo === id).sort((a, b) => a.sprint - b.sprint), max = Math.max(1, ...m.map(y => y.commits));
  const alerta = [x.inactivos.length && `Sin avance ni aportes en dos semanas: ${x.inactivos.map(nom).join('; ')}.`, x.reparto.concentrado && 'Una persona hizo la mitad o más de los commits.', x.frenado && 'La actividad bajó a menos de la mitad en las últimas dos semanas.', x.reparto.sinCommits.length && `Sin commits vinculados: ${x.reparto.sinCommits.map(nom).join('; ')}.`].filter(Boolean);
  return `<section><h2>${luz(s.estado, 'c', 'Scrum: ')} Scrum, ${pct(s.puntos)} de cumplimiento</h2><p class="suave">Sprint ${x.sprint || '—'}. ${s.cerrados} ${s.cerrados === 1 ? 'cerrado' : 'cerrados'}.</p>
${s.faltan.length ? `<details ${s.faltan.length < 6 ? 'open' : ''}><summary>Falta: ${s.faltan.length}</summary><div><ul class="simple">${s.faltan.map(y => `<li>${esc(y)}</li>`).join('')}</ul></div></details>` : '<p>Está todo al día.</p>'}
${sp.length ? `<div class="desliza"><table><thead><tr><th scope="col">Sprint</th><th scope="col" class="izq">Objetivo</th><th scope="col">Tareas</th><th scope="col" class="izq">Incremento</th><th scope="col" class="izq">Mejora acordada</th></tr></thead><tbody>${sp.map(y => `<tr><td>${y.sprint}</td><td class="izq ancho">${esc(y.objetivo || '—')}</td><td>${y.terminadas ?? '—'} de ${y.comprometidas ?? '—'}</td><td class="izq">${y.incremento ? enlazar(y.incremento, y.aceptado ? 'Aceptado' : 'Sin aceptar') : '—'}</td><td class="izq ancho">${esc(y.mejora || '—')}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>
<section><h2>Entregas, ${x.entregas.hechas} de ${x.entregas.total}</h2><ul class="lista tareas">${x.entregas.lista.map(y => `<li><span>${enlazar(y.enlace, y.entrega)}<br><span class="suave">Semana ${y.semana}</span></span><b class="${y.vencida ? 'peligro' : ''}">${y.hecha ? 'Hecha' : y.vencida ? 'Vencida' : 'Pendiente'}${/abre|permiso/i.test(y.estado) && y.estado !== 'Abre' ? ': ' + esc(y.estado.toLowerCase()) : ''}</b></li>`).join('')}</ul></section>
<section><h2>Reparto de los aportes</h2>${alerta.map(y => `<p>${esc(y)}</p>`).join('')}<div class="desliza"><table><thead><tr><th scope="col">Estudiante</th><th scope="col" class="izq">Commits</th><th scope="col">Días con commits</th><th scope="col">PR abiertos</th><th scope="col">PR aprobados</th><th scope="col">Revisiones hechas</th></tr></thead><tbody>${[...m].sort((a, b) => b.commits - a.commits).map(y => { const g = d.github.filter(z => z.est === y.est && z.semana <= ver), t = k => (g.some(z => z[k] !== null) ? g.reduce((a, z) => a + (z[k] || 0), 0) : '—'); return `<tr><td class="quien">${esc(nom(y.est))}</td><td class="izq"><span class="barrita" style="width:${Math.round(y.commits / max * 110)}px"></span> ${y.commits}</td><td>${t('dias')}</td><td>${t('abiertos')}</td><td>${y.pr}</td><td>${t('revisiones')}</td></tr>`; }).join('')}</tbody></table></div></section>`;
}
function verFaltas(quien, f) {
  if (!d.param.pz) return '';
  return `<section><h2>Incumplimientos${f.lista.length ? `, descuentan ${nf(f.total)}` : ''}</h2>${f.lista.length ? `<p class="suave">Marcá «Justificada» si hubo un motivo. No hace falta escribirlo.</p><ul class="lista tareas">${f.lista.map(x => `<li><span>${esc(x.que)}<br><span class="suave">${esc(x.detalle)}</span></span><span class="fila"><b>${x.justificada || !x.puntos ? '—' : '−' + nf(x.puntos)}</b><label class="tilde"><input type="checkbox" data-c="justificar" data-v="${esc(quien)}" data-q="${esc(x.que)}" ${x.justificada ? 'checked' : ''}>Justificada</label></span></li>`).join('')}</ul>` : '<p>No hay.</p>'}</section>`;
}
function pEquipo(id) {
  const r = evaluar(d, ver), e = r.equipos[id];
  if (!e) return noEsta('ese equipo');
  const links = [['Repositorio', e.repo ? 'https://github.com/' + limpiarRepo(e.repo) : ''], ['Tablero Kanban', e.tablero], ['Prototipos', e.diseno], ['Aplicación', e.produccion]].filter(x => url(x[1]));
  return `<a class="volver" href="#/semana">‹ Semana ${ver}</a><div class="cab">${luz(e.estado, 'g')}<div><h1>${esc(id)}</h1><p class="suave" style="margin:4px 0 0">${esc(e.proyecto)}${e.comision ? ' · ' + esc(e.comision) : ''} · Scrum Master: ${esc(e.lider ? nom(e.lider) : 'falta')}${conScrum() ? ' · Product Owner: ' + esc(e.po ? nom(e.po) : 'falta') : ''}</p></div>${pasos()}</div>
${e.resumen ? `<p style="margin-top:12px">${esc(e.resumen)}</p>` : ''}${links.length ? `<p class="fila" style="margin-top:16px">${links.map(([t, u]) => `<a href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${t}</a>`).join('')}</p>` : ''}
<section><h2>Integrantes</h2>${e.integrantes.length ? historia(e.integrantes, 'Estudiante') : '<p>Todavía no hay integrantes. <a href="#/cargar/equipos">Agregalos</a>.</p>'}
<p class="fila" style="margin-top:16px"><button data-a="ia-equipo" data-v="${esc(id)}">Copiar ficha para un asistente de IA</button><a class="boton" href="${ruta('cargar', 'pares', id)}">Cargar evaluación 360</a></p></section>
${conScrum() ? verScrum(id, e.integrantes) : ''}
${verFaltas(id, e.faltas)}
<section><h2>Nota grupal</h2><p class="suave">La colaboración sale de los aportes hasta la semana ${ver}. Las otras cuatro partes las ponés vos.</p>
<form class="campos" data-f="notas" data-v="${esc(id)}">${[['tecnica', 'Técnica', 4], ['gestion', 'Gestión', 2], ['reflexion', 'Reflexión', 0.5], ['defensa', 'Defensa', 1]].map(([k, t, m]) => `<label>${t} <small>de 0 a ${nf(m, m % 1 ? 1 : 0)}</small><input inputmode="decimal" name="${k}" data-m="${m}" value="${e[k] === null ? '' : String(e[k]).replace('.', ',')}"></label>`).join('')}</form>
<dl class="datos"><div><dt>Colaboración, de 0 a 2,5</dt><dd id="ng-c">${nf(e.colaboracion)}</dd></div>${e.faltas.total ? `<div><dt>Descuento por entregas</dt><dd>−${nf(e.faltas.total)}</dd></div>` : ''}<div><dt>Nota grupal sugerida</dt><dd id="ng">${nf(e.nota)}</dd></div></dl>
<p class="suave" id="ng-t" style="margin-top:8px">${faltaGrupal(e)}</p></section>`;
}
const faltaGrupal = e => (e.nota !== null ? '' : e.pendientes ? 'Hay integrantes con datos pendientes. Mientras falten, no se sugiere una nota.' : 'Falta completar alguna de las partes.');

function fichaPersona(x) {
  const inf = d.semanal.filter(i => i.est === x.est && i.semana <= ver).sort((a, b) => a.semana - b.semana).slice(-3);
  return [`Código: ${x.est}. Equipo: ${x.equipo}. Semana ${ver}. Estado: ${x.estado}. Motivo: ${x.motivo}.`, `Historia: ${x.filas.map(f => `S${f.semana} ${f.estado}`).join(', ')}.`,
    `Aportes: ${x.commits} commits y ${x.pr} PR aprobados. Cumplimiento: ${pct(x.cumplimiento)}. Informes: ${x.filas.filter(f => f.informe).length} de ${x.filas.length}. Liderazgo, promedio: ${nf(x.lider, 1)}.`,
    ...inf.map(i => `Informe de la semana ${i.semana}: ${i.hice || 'sin detalle'}.${i.bloqueo ? ` Bloqueo: ${i.detalle || 'sin detalle'}.` : ''}${i.proximo ? ` Próximo paso: ${i.proximo}.` : ''}`)].join('\n');
}

function pPersona(id) {
  const x = evaluar(d, ver).estudiantes[id];
  if (!x) return noEsta('ese estudiante');
  const s = ficha(id), p = d.param, inf = d.semanal.filter(i => i.est === id && i.semana <= ver).sort((a, b) => b.semana - a.semana), dec = d.decisiones[id];
  const filas = [['Evaluación de pares', p.pP, x.pares, x.evaluaciones + ' evaluaciones'], ['Contribución', p.pG, x.contribucion, `${x.commits} commits, ${x.pr} PR`], ['Reparto del esfuerzo', p.pE, x.esfuerzo, x.esfuerzoPct === null ? '' : `le asignan ${nf(x.esfuerzoPct, 0)} de 100`], ['Liderazgo', p.pL, x.lider, x.lider === null ? 'su peso se reparte' : '']];
  return `<a class="volver" href="${ruta('equipo', x.equipo)}">‹ ${esc(x.equipo)}</a><div class="cab">${luz(x.estado, 'g')}<div><h1>${esc(nom(id))}</h1><p class="suave" style="margin:4px 0 0">${s.dni ? 'DNI ' + esc(verDni(s.dni)) : 'Sin DNI cargado'} · Código ${esc(id)}${s.usuario ? ' · GitHub: ' + esc(s.usuario) : ''}</p><p style="margin:4px 0 0">${esc(x.motivo)}</p></div>${pasos()}</div>
<section><h2>Semana a semana</h2>${historia([x], 'Estudiante')}
<dl class="datos"><div><dt>Informes</dt><dd>${x.filas.filter(f => f.informe).length} de ${x.filas.length}</dd></div><div><dt>Liderazgo, de 1 a 5</dt><dd>${nf(x.lider, 1)}</dd></div><div><dt>Rol</dt><dd style="font-size:1.0625rem">${esc(x.rol || '—')}</dd></div></dl></section>
${verAlertas(id)}
<section><h2>Últimos informes</h2>${inf.slice(0, 3).map(i => `<blockquote><b>Semana ${i.semana}</b><br>${esc(i.hice || 'Entregado, sin detalle.')}${i.bloqueo ? `<br><b>Bloqueo:</b> ${esc(i.detalle || 'sin detalle')}` : ''}${i.proximo ? `<br>Próximo paso: ${esc(i.proximo)}` : ''}${url(i.enlace) ? `<br><a href="${esc(url(i.enlace))}" target="_blank" rel="noopener noreferrer">Ver evidencia</a>` : ''}</blockquote>`).join('') || '<p class="suave">Todavía no hay informes.</p>'}</section>
<section><h2>Acercarse</h2><p class="suave">Leé el mensaje y cambialo antes de enviarlo.</p><textarea id="msj" aria-label="Mensaje">${esc(mensaje(x.motivo, s.nombre))}</textarea>
<p class="fila" style="margin-top:10px"><button data-a="correo" data-v="${esc(id)}">Abrir en el correo</button><button data-a="copiar-msj">Copiar mensaje</button><button data-a="ia-persona" data-v="${esc(id)}">Copiar ficha para un asistente de IA</button></p><p class="suave" style="margin-top:10px">La ficha lleva el código en lugar del nombre y el DNI. Revisala antes de pegarla.</p></section>
${verFaltas(id, x.faltas || { lista: [], total: 0 })}
<section><h2>Nota individual</h2><p class="suave">Con los datos hasta la semana ${ver}.${x.revisar ? ` <b>${esc(x.revisar)}.</b>` : ''}</p>
<div class="cuenta"><div class="desliza" style="margin:0"><table><thead><tr><th scope="col">Componente</th><th scope="col">Peso</th><th scope="col">Valor, de 1 a 5</th><th scope="col" class="izq">Detalle</th></tr></thead><tbody>${filas.map(f => `<tr><td>${f[0]}</td><td>${pct(f[1])}</td><td>${nf(f[2])}</td><td class="izq">${esc(f[3])}</td></tr>`).join('')}</tbody></table></div>
<p style="margin:14px 0 0">${x.sugerida === null ? 'No hay nota sugerida: falta algún dato.' : `Puntaje ${nf(x.puntaje)} → factor ${nf(x.factor)}. Nota grupal ${nf(x.notaGrupal)} × ${nf(x.factor)}${x.faltas.total ? ` − ${nf(x.faltas.total)} por incumplimientos` : ''} = <b style="font-size:1.375rem">${nf(x.sugerida)}</b> sugerida.`}</p></div>
<form class="campos" data-f="decision" data-v="${esc(id)}" style="margin-top:16px"><label>Tu nota <small>de 0 a 10</small><input inputmode="decimal" name="nota" value="${dec ? String(dec.nota).replace('.', ',') : ''}"></label><label style="grid-column:span 2">Fundamento <small>obligatorio si cambia la sugerida</small><input name="fundamento" value="${esc(dec?.fundamento || '')}"></label><button class="fuerte">Registrar decisión</button></form>
${dec ? `<p class="suave" style="margin-top:8px">Registrada el ${esc(dec.fecha.split('-').reverse().join('/'))}, con datos hasta la semana ${dec.corte}. <button data-a="quitar-dec" data-v="${esc(id)}">Quitar</button></p>` : ''}</section>`;
}

function pCierre() {
  const f0 = filtro(), r = evaluar(d, ver), eq = Object.values(r.equipos).filter(deCom), m = eq.flatMap(e => e.integrantes);
  const listas = m.filter(x => d.decisiones[x.est]).length;
  return `${franja()}<div class="cab"><div><h1>Cierre</h1><p class="suave" style="margin:4px 0 0">Con datos hasta la semana ${ver}. ${listas} de ${m.length} notas decididas.</p></div>${f0}${pasos()}<button data-a="csv" ${m.length ? '' : 'disabled'}>Descargar notas</button></div>
${eq.map(e => `<section><h2>${luz(e.colorNota, 'c')} <a href="${ruta('equipo', e.equipo)}">${esc(e.equipo)}</a></h2><p class="suave">Nota grupal sugerida: <b>${nf(e.nota)}</b>. ${faltaGrupal(e)}</p>${e.integrantes.length ? `<div class="desliza"><table><thead><tr><th scope="col">Estudiante</th><th scope="col">DNI</th><th scope="col">Contribución</th><th scope="col">Pares</th><th scope="col">Esfuerzo</th><th scope="col">Liderazgo</th><th scope="col">Factor</th><th scope="col">Sugerida</th><th scope="col">Decidida</th><th scope="col" class="izq">Para revisar</th></tr></thead><tbody>${[...e.integrantes].sort(porNombre).map(x => `<tr><td class="quien">${luz(x.colorNota, 'c')} <a href="${ruta('estudiante', x.est)}">${esc(nom(x.est))}</a></td><td>${esc(verDni(ficha(x.est).dni))}</td><td>${nf(x.contribucion, 1)}</td><td>${nf(x.pares, 1)}</td><td>${nf(x.esfuerzo, 1)}</td><td>${nf(x.lider, 1)}</td><td>${nf(x.factor)}</td><td>${nf(x.sugerida)}</td><td><b>${nf(d.decisiones[x.est]?.nota)}</b></td><td class="izq">${esc(x.revisar)}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>`).join('') || '<p style="margin-top:20px">Todavía no hay equipos.</p>'}`;
}

/* ---------- Carga ---------- */
const partes = a => `<h1>Cargar datos</h1><div class="partes" role="navigation" aria-label="Tipo de datos">${[['equipos', 'Equipos'], ['semana', 'Semana'], ['github', 'GitHub'], ['pares', 'Evaluación 360'], ['archivos', EN_LINEA() ? 'Planilla' : 'Archivos']].map(([k, t]) => `<a href="#/cargar/${k}" ${k === a ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</div>`;
const elegir = (id, sel, nombre = 'Equipo') => `<label style="max-width:320px">${nombre}<select id="${id}">${d.proyectos.map(e => `<option value="${esc(e.equipo)}" ${e.equipo === sel ? 'selected' : ''}>${esc(e.equipo)}${e.proyecto ? ' · ' + esc(e.proyecto) : ''}</option>`).join('')}</select></label>`;
let eqSel = '', evSel = '';

function cEquipos() {
  const a = controlar(d).concat(EN_LINEA() ? datosFaltantes(d) : []);
  const sueltos = d.estudiantes.filter(s => !s.equipo).length;
  return `${EN_GOOGLE ? `<section><h2>Lista del curso</h2><p>Con esta lista se arman los formularios. ${d.estudiantes.length ? `Hay ${d.estudiantes.length} estudiantes, ${sueltos} sin equipo.` : ''}</p><form data-f="lista"><label>Pegá las columnas desde tu planilla <small>Una persona por línea: comisión, apellido, nombre, DNI, correo.</small><textarea name="lista" required placeholder="Comisión 2, Apellido, Nombre, 12345678, correo@example.com"></textarea></label><button class="fuerte" style="margin-top:12px">Cargar lista</button></form></section>` : ''}<section><h2>Agregar un equipo</h2><form data-f="equipo" class="campos"><label>Nombre del equipo<input name="equipo" required maxlength="40"></label><label>Proyecto<input name="proyecto" maxlength="80"></label><label>Repositorio <small>usuario/repositorio</small><input name="repo" autocapitalize="off"></label><label style="grid-column:1/-1">Integrantes <small>Uno por línea: apellido, nombre, DNI, usuario de GitHub. Podés pegar esas columnas desde una planilla. El primero queda como líder.</small><textarea name="gente" placeholder="Apellido, Nombre, 12345678, usuario1&#10;Apellido, Nombre, 23456789, usuario2" autocapitalize="off"></textarea></label><button class="fuerte">Agregar equipo</button></form></section>
${a.length && d.proyectos.length ? `<section><h2>Para corregir</h2><ul class="simple">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
${d.estudiantes.some(s => !s.apellido || !s.nombre || !s.dni) ? `<section><h2>Completar nombres y DNI</h2><form data-f="nombres"><label>Lista <small>Uno por línea: código, apellido, nombre, DNI.</small><textarea name="lista" required placeholder="${esc(d.estudiantes.find(s => !s.apellido || !s.nombre || !s.dni).est)}, Apellido, Nombre, 12345678"></textarea></label><button class="fuerte" style="margin-top:12px">Completar</button></form></section>` : ''}
<section><h2>Equipos cargados</h2>${d.proyectos.map((e, i) => { const m = d.estudiantes.filter(s => s.equipo === e.equipo); return `<details><summary>${esc(e.equipo)} <span class="suave">${m.length} ${m.length === 1 ? 'integrante' : 'integrantes'}</span></summary><div><form class="campos" data-f="editar" data-v="${i}">${[['proyecto', 'Proyecto'], ['comision', 'Comisión'], ['repo', 'Repositorio'], ['tablero', 'Enlace al tablero'], ['diseno', 'Enlace a los prototipos'], ['produccion', 'Enlace de descarga o producción'], ['resumen', 'Resumen']].map(([k, t]) => `<label>${t}<input name="${k}" value="${esc(e[k])}"></label>`).join('')}${[['lider', 'Scrum Master'], ['po', 'Product Owner']].map(([k, t]) => `<label>${t}<select name="${k}"><option value=""></option>${m.map(s => `<option value="${esc(s.est)}" ${s.est === e[k] ? 'selected' : ''}>${esc(nom(s.est))}</option>`).join('')}</select></label>`).join('')}</form>
<div class="desliza"><table><thead><tr><th scope="col">Código</th><th scope="col" class="izq">Apellido</th><th scope="col" class="izq">Nombre</th><th scope="col" class="izq">DNI</th><th scope="col" class="izq">Usuario de GitHub</th><th></th></tr></thead><tbody>${m.map(s => `<tr><td>${esc(s.est)}</td>${[['apellido', 'Apellido'], ['nombre', 'Nombre'], ['dni', 'DNI'], ['usuario', 'Usuario']].map(([k, t]) => `<td class="izq"><input class="medio" data-c="${k}" data-v="${esc(s.est)}" value="${esc(k === 'dni' ? verDni(s.dni) : s[k])}" aria-label="${t} de ${esc(s.est)}" ${k === 'usuario' ? 'autocapitalize="off"' : ''}></td>`).join('')}<td><button class="peligro" data-a="borrar-est" data-v="${esc(s.est)}">Quitar</button></td></tr>`).join('')}</tbody></table></div>
<form class="fila" data-f="sumar" data-v="${esc(e.equipo)}" style="margin:12px 0"><input name="linea" placeholder="Apellido, Nombre, DNI, usuario de GitHub" aria-label="Nuevo integrante" style="flex:1 1 220px;width:auto" autocapitalize="off" required><button>Sumar integrante</button><button type="button" class="peligro" data-a="borrar-eq" data-v="${esc(e.equipo)}">Borrar equipo</button></form></div></details>`; }).join('') || '<p class="suave">Todavía no hay equipos.</p>'}</section>`;
}

function cSemana() {
  if (!d.proyectos.length) return sinEquipos();
  if (!d.proyectos.some(e => e.equipo === eqSel)) eqSel = d.proyectos[0].equipo;
  const e = d.proyectos.find(x => x.equipo === eqSel), m = d.estudiantes.filter(s => s.equipo === eqSel).sort(porNombre);
  return `<section><div class="cab"><div><h2>Semana ${ver}</h2><p class="suave" style="margin:0">Los cambios se guardan solos.</p></div>${pasos()}${elegir('eq-sem', eqSel)}</div>
<div class="desliza"><table><thead><tr><th scope="col">Estudiante</th><th scope="col" class="cen">Pude revisar</th><th scope="col">Commits válidos</th><th scope="col">PR aprobados</th><th scope="col" class="cen">Envió informe</th><th scope="col" class="izq">Bloqueo</th><th scope="col">Liderazgo, 1 a 5</th></tr></thead><tbody>${m.map(s => {
    const g = d.github.find(x => x.semana === ver && x.est === s.est), i = d.semanal.find(x => x.semana === ver && x.est === s.est);
    const l = d.liderazgo.filter(x => x.semana === ver && x.evaluado === s.est && (s.est === e.lider ? x.evaluador !== s.est : x.evaluador === e.lider)), jefe = s.est === e.lider, varios = jefe && l.some(x => x.evaluador !== 'Equipo');
    const a = (k, t) => `data-c="${k}" data-v="${esc(s.est)}" aria-label="${t} de ${esc(nom(s.est))}"`;
    return `<tr><td class="quien">${esc(nom(s.est))}${jefe ? ' <span class="suave">líder</span>' : ''}</td><td class="cen"><input type="checkbox" ${a('acceso', 'Pude revisar los aportes')} ${g?.acceso ? 'checked' : ''}></td><td><input type="number" min="0" max="999" ${a('commits', 'Commits')} value="${g?.acceso ? g.commits : ''}"></td><td><input type="number" min="0" max="999" ${a('pr', 'PR aprobados')} value="${g?.acceso ? g.pr : ''}"></td><td class="cen"><input type="checkbox" ${a('informe', 'Informe')} ${i ? 'checked' : ''}></td><td class="izq"><input class="largo" ${a('bloqueo', 'Bloqueo')} value="${i?.bloqueo ? esc(i.detalle || 'Sí') : ''}" placeholder="Vacío si no hay"></td><td>${varios ? nf(l.reduce((x, y) => x + y.puntaje, 0) / l.length, 1) : `<input type="number" min="1" max="5" ${a('puntaje', 'Liderazgo')} value="${l[0]?.puntaje ?? ''}">`}</td></tr>`; }).join('')}</tbody></table></div>
<p class="suave" style="margin-top:12px">Los commits válidos no incluyen fusiones ni bots. Un PR cuenta si lo aprobó otra persona. En «Liderazgo», quien lidera puntúa a su equipo, y el equipo a quien lidera.</p></section>`;
}

const cGithubNube = () => `<section><div class="cab"><div><h2>Traer los aportes de la semana ${ver}</h2><p class="suave" style="margin:0">${d.param.lunes ? 'Desde el lunes ' + dia(fecha(ver)) + '.' : 'Falta indicar el lunes de la semana 1 en <a href="#/ajustes">Ajustes</a>.'}</p></div>${pasos()}</div>
<p style="margin-top:14px">Lee los repositorios desde Google y guarda el resultado en la planilla. Con muchos equipos puede tardar varios minutos y continúa sola aunque cierres el panel.</p><p class="suave">Con más de cinco equipos necesitás una clave de GitHub de solo lectura. Se guarda desde el menú Semáforos de la planilla.</p>
<button class="fuerte" data-a="nube-github" ${d.param.lunes ? '' : 'disabled'}>Traer aportes</button><div id="res" role="status" style="margin-top:16px"></div></section>`;
const cGithub = () => (!d.proyectos.length ? sinEquipos() : `<section><div class="cab"><div><h2>Traer los aportes de la semana ${ver}</h2><p class="suave" style="margin:0">${d.param.lunes ? `Del lunes ${dia(fecha(ver))} al domingo ${dia(new Date(+fecha(ver + 1) - 6e7))}.` : 'Falta indicar el lunes de la semana 1 en <a href="#/ajustes">Ajustes</a>.'}</p></div>${pasos()}</div>
<p style="margin-top:14px">Cuenta commits sin fusiones ni bots, y PR integrados que aprobó otra persona. Reemplaza lo cargado para esta semana en los repositorios que pueda leer.</p>
<details><summary>Repositorios privados o muchos equipos</summary><div><label>Clave de GitHub de solo lectura<input type="password" id="token" autocomplete="off" value="${esc(token)}"></label><p class="suave" style="margin-top:6px">Se usa solo mientras la aplicación está abierta. No se guarda ni entra en los respaldos. Creala con permiso de lectura y vencimiento corto.</p></div></details>
<button class="fuerte" data-a="traer" ${d.param.lunes ? '' : 'disabled'}>Traer aportes</button><div id="res" role="status" style="margin-top:16px"></div></section>`);

function cPares(id) {
  if (!d.proyectos.length) return sinEquipos();
  if (id) eqSel = id;
  if (!d.proyectos.some(e => e.equipo === eqSel)) eqSel = d.proyectos[0].equipo;
  const m = d.estudiantes.filter(s => s.equipo === eqSel);
  if (!m.some(s => s.est === evSel)) evSel = m[0]?.est || '';
  const v = x => d.eval360.find(y => y.evaluador === evSel && y.evaluado === x) || {};
  return `<section><h2>Evaluación 360 del cierre</h2><p class="suave">Cada estudiante evalúa a sus compañeros de 1 a 5 y reparte 100 puntos de esfuerzo entre todo el equipo, incluida su propia parte.</p>
<div class="campos">${elegir('eq-par', eqSel)}<label>Responde<select id="ev-par">${m.map(s => `<option value="${esc(s.est)}" ${s.est === evSel ? 'selected' : ''}>${esc(nom(s.est))}</option>`).join('')}</select></label></div>
${m.length ? `<form data-f="pares"><div class="desliza"><table><thead><tr><th scope="col">Evalúa a</th><th scope="col">Cumplió</th><th scope="col">Calidad</th><th scope="col">Comunicación</th><th scope="col">Ayuda</th><th scope="col">Esfuerzo</th><th scope="col" class="izq">Un hecho concreto</th></tr></thead><tbody>${m.map(s => { const y = v(s.est), yo = s.est === evSel; return `<tr data-p="${esc(s.est)}"><td class="quien">${esc(nom(s.est))}${yo ? ' <span class="suave">su parte</span>' : ''}</td>${['cumplimiento', 'calidad', 'comunicacion', 'ayuda'].map(k => `<td>${yo ? '' : `<input type="number" min="1" max="5" name="${k}" aria-label="${k} de ${esc(nom(s.est))}" value="${y[k] ?? ''}">`}</td>`).join('')}<td><input type="number" min="0" max="100" name="esfuerzo" aria-label="Esfuerzo de ${esc(nom(s.est))}" value="${y.esfuerzo ?? ''}"></td><td class="izq">${yo ? '' : `<input class="largo" name="hecho" aria-label="Hecho sobre ${esc(nom(s.est))}" value="${esc(y.hecho || '')}">`}</td></tr>`; }).join('')}</tbody></table></div><p class="fila" style="margin-top:14px"><button class="fuerte">Guardar respuesta</button><span id="suma" class="suave"></span></p></form>` : '<p>Este equipo no tiene integrantes.</p>'}
<p class="suave">Si usás un formulario en línea, reuní las respuestas en la planilla y traela desde <a href="#/cargar/archivos">Archivos</a>.</p></section>`;
}

const cDemo = () => `<section><h2>Formularios</h2><p>En un curso real salen de tu lista, con los nombres ya puestos.</p><div class="desliza"><table><thead><tr><th scope="col">Formulario</th><th scope="col" class="izq">Quién</th><th scope="col" class="izq">Cuándo</th></tr></thead><tbody>${[['Alta del equipo', 'Scrum Master', 'Una vez, o si algo cambia'], ['Entregas del equipo', 'Scrum Master', 'En cada entrega'], ['Planilla del Scrum Master', 'Scrum Master', 'Cada semana'], ['Aviso al docente', 'Scrum Master', 'Si alguien no participa'], ['Avance semanal', 'Todos', 'Cada semana'], ['Evaluación 360 final', 'Todos', 'Al cierre']].map(x => `<tr><td>${x[0]}</td><td class="izq">${x[1]}</td><td class="izq">${x[2]}</td></tr>`).join('')}</tbody></table></div></section>
<section><h2>Planilla de Google</h2><p>Con un curso real, todo lo que ves acá se lee y se guarda en tu planilla privada.</p><a class="boton fuerte" href="#/conectar">Conectar un curso</a></section>`;
const enApp = () => `<section><h2>Abrirlo desde la aplicación</h2>${url(nube.web) ? `<p>Agrega este curso a la pantalla de inicio de la aplicación, en este dispositivo.</p><a class="boton" href="${APP}#/conectar/${encodeURIComponent(nube.materia || 'Mi curso')}/${encodeURIComponent(nube.web)}" target="_blank" rel="noopener noreferrer">Agregar a la aplicación</a>` : '<p>En Apps Script, elegí Implementar › Nueva implementación › Aplicación web, con «Ejecutar como: yo» y acceso «Solo yo». Después volvé acá.</p>'}</section>`;
const faltan360 = () => d.estudiantes.filter(s => s.equipo && s.rol !== 'Baja' && !d.eval360.some(x => x.evaluador === s.est));
const c360 = () => { const t = d.estudiantes.filter(s => s.equipo && s.rol !== 'Baja').length, f = faltan360(); return `<section><h2>Evaluación 360</h2><p>Creala al final, cuando los equipos ya no cambien. Trae los nombres de cada equipo, tres criterios, el reparto del esfuerzo y un hecho concreto.</p>${nube.lista360 ? `<p>Respondieron ${t - f.length} de ${t}.</p>${f.length && f.length < t ? `<details><summary>Faltan ${f.length}</summary><div><ul class="simple">${f.map(s => `<li>${esc(nom(s.est))}, ${esc(s.equipo)}</li>`).join('')}</ul></div></details>` : ''}${f.length ? `<details><summary>Enviar el enlace a quienes faltan</summary><div><p>Sale un correo a cada estudiante que todavía no respondió: ${f.filter(s => s.correo).length}.</p><button class="fuerte" data-a="pedir-360">Enviar ahora</button></div></details>` : ''}` : `<button data-a="crear-360" ${d.proyectos.length ? '' : 'disabled'}>Crear la evaluación 360</button>`}</section>`; };
const cNube = () => demo ? cDemo() + c360() + '<div id="res" role="status"></div>' : `<section><h2>Traer equipos de otra planilla</h2><p>Lee una planilla unificada como la de 2026: comisiones, equipos, integrantes, correos y enlaces. Agrega lo nuevo y no borra ni pisa lo que cargaste.</p>
<form data-f="unificada"><label>Enlace<input name="enlace" type="url" required value="${esc(nube.unificada)}"></label><button class="fuerte" style="margin-top:12px">Traer equipos</button></form></section>
<section><h2>Formularios</h2>${nube.formularios.length ? `<ul class="simple">${nube.formularios.map(([t, u]) => `<li><a href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></li>`).join('')}</ul><button data-a="nube-formularios">Traer respuestas nuevas</button>` : '<p>Se crean con la lista del curso, los equipos y las entregas que cargaste.</p>'}<p class="fila" style="margin-top:12px"><button data-a="nube-crear" ${d.estudiantes.length ? '' : 'disabled'}>${nube.formularios.length ? 'Actualizar los formularios' : 'Crear los formularios'}</button></p></section>
${c360()}
<section><h2>Tu planilla privada</h2><p>Todo lo que cargás en el panel se guarda ahí. Si la editaste a mano, volvé a leerla.</p><p class="fila"><a class="boton" href="${esc(url(nube.planilla))}" target="_blank" rel="noopener noreferrer">Abrir planilla</a><button data-a="releer">Volver a leer</button><button data-a="respaldo">Descargar respaldo</button></p></section>${enApp()}<div id="res" role="status" style="margin-top:20px"></div>`;
const cArchivos = () => EN_LINEA() ? cNube() : `<section><h2>Traer la planilla</h2><p>Descargá la hoja «Semáforos de proyectos» como Microsoft Excel (.xlsx) y elegila acá. Reemplaza los datos del curso. Conserva los nombres, los DNI y las notas decididas si coinciden el código, el equipo y el usuario de GitHub.</p><p class="suave">La planilla une los datos por código. Si es solo tuya, podés agregar en «Estudiantes» las columnas apellido, nombre y dni. No las agregues en una planilla compartida.</p><button class="fuerte" data-a="elegir-xlsx">Elegir planilla</button></section>
<section><h2>Respaldo</h2><p>Guardá uno por semana. Sirve para pasar el curso a otro dispositivo. Incluye nombres, DNI y notas: no lo compartas ni lo subas a un sitio público.</p><p class="fila"><button data-a="respaldo">Descargar respaldo</button><button data-a="elegir-json">Abrir un respaldo</button></p></section>`;
const sinEquipos = () => '<section><p>Primero cargá los equipos y sus integrantes.</p><a class="boton fuerte" href="#/cargar/equipos">Agregar equipos</a></section>';
const noEsta = q => `<h1>No encontramos ${q}</h1><p style="margin-top:12px"><a href="#/semana">Volver a la semana</a></p>`;

/* ---------- Informes ---------- */
const fil = { eq: '', est: '', completo: true };
let envio = null;
/** Estudiantes y equipos que quedan después de los filtros. */
function elegidos() {
  const eqs = d.proyectos.filter(deCom), est = d.estudiantes.filter(s => s.rol !== 'Baja' && eqs.some(e => e.equipo === s.equipo) && (!fil.eq || s.equipo === fil.eq) && (!fil.est || s.est === fil.est)).sort((a, b) => nom(a.est).localeCompare(nom(b.est), 'es'));
  return { eqs: eqs.filter(e => est.some(s => s.equipo === e.equipo)), est };
}
const verInforme = (i, h = 'h2') => `<${h}>${esc(i.titulo)}</${h}><p class="suave">${esc(i.sub)}</p>${i.partes.map(p => `<h3>${esc(p.t)}</h3>${p.datos ? `<dl class="ficha">${p.datos.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}${p.lista?.length ? `<ul class="simple">${p.lista.map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}${p.tabla ? `<div class="desliza"><table><thead><tr>${p.tabla.cab.map((c, k) => `<th scope="col" class="${k && p.tabla.filas.some(f => /[a-z]{4}/i.test(f[k])) ? 'izq' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${p.tabla.filas.map((f, n) => `<tr>${f.map((v, k) => `<td class="${k && p.tabla.filas.some(z => /[a-z]{4}/i.test(z[k])) ? 'izq ancho' : ''}">${!k && p.tabla.ir ? `<button class="enlace" data-a="ver-informe" data-v="${esc(p.tabla.ir[n].join('|'))}">${esc(v)}</button>` : /^https?:/.test(v) ? enlazar(v, 'Abrir') : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`).join('')}`;
function armados() {
  const c = contexto(d, ver), { est } = elegidos();
  if (fil.est) return [informeEstudiante(d, fil.est, c, fil.completo)];
  if (fil.eq) return [informeEquipo(d, fil.eq, c, fil.completo), ...est.map(s => informeEstudiante(d, s.est, c, fil.completo))];
  return [informeGeneral(d, com, c)];
}
function pInformes() {
  if (!d.proyectos.length) return `<h1>Informes</h1>${sinEquipos()}`;
  if (fil.eq && !d.proyectos.some(e => e.equipo === fil.eq && deCom(e))) fil.eq = '';
  if (fil.est && !elegidos().est.length) fil.est = '';
  const lista = (id, t, v, todos, l) => `<label>${t}<select id="${id}"><option value="">${todos}</option>${l.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const guarda = fil.est; fil.est = ''; const opciones = elegidos().est; fil.est = guarda;
  const inf = armados(), { eqs, est } = elegidos(), general = !fil.eq && !fil.est;
  return `${franja()}<div class="cab"><div><h1>Informes</h1><p class="suave" style="margin:4px 0 0">Datos hasta la semana ${ver}.</p></div>${pasos()}</div>
<div class="campos noimp" style="margin-top:16px">${filtro()}${lista('f-eq', 'Equipo', fil.eq, 'Todos', d.proyectos.filter(deCom).map(e => [e.equipo, `${e.equipo} ${e.proyecto}`]))}${lista('f-est', 'Estudiante', fil.est, 'Todos', opciones.map(s => [s.est, nom(s.est)]))}${general ? '' : `<label>Versión<select id="f-ver"><option value="1" ${fil.completo ? 'selected' : ''}>Completa, para docentes</option><option value="" ${fil.completo ? '' : 'selected'}>Para estudiantes</option></select></label>`}</div>
<p class="suave noimp" style="margin-top:12px">${general || fil.completo ? 'Tiene notas y evaluaciones: es solo para docentes.' : 'Sin notas, semáforos ni evaluaciones de compañeros. Es la que reciben los estudiantes.'}</p>
<p class="fila noimp"><button data-a="imprimir">Imprimir o guardar en PDF</button><button data-a="copiar-informe">Copiar texto</button>${general ? '' : '<button data-a="ver-informe" data-v="|">Mostrar todo</button>'}</p>
<section class="informe">${verInforme(inf[0])}</section>
${inf.length > 1 ? `<section class="informe"><h2>Integrantes</h2>${inf.slice(1).map(i => `<details><summary>${esc(i.titulo)}</summary><div>${verInforme(i, 'h3')}</div></details>`).join('')}</section>` : ''}
${EN_LINEA() ? enviarInformes(eqs, est, general) + automaticos() : '<section class="noimp"><h2>Enviar por correo</h2><p>El envío necesita un curso conectado a Google.</p></section>'}`;
}
function enviarInformes(eqs, est, general) {
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  return `<section class="noimp"><h2>Enviar ahora</h2><p class="suave">Usa los filtros de arriba. Hoy quedan ${nube.informes.cupo} correos.</p><form data-f="enviar"><div class="campos">
<label>Informe<select name="tipo"><option value="individual">Individual: ${pl(est.length, 'estudiante', 'estudiantes')}</option>${fil.est ? '' : `<option value="grupal" ${fil.eq ? 'selected' : ''}>Grupal: ${pl(eqs.length, 'equipo', 'equipos')}</option>`}${general ? '<option value="general">General, solo para docentes</option>' : ''}</select></label>
<label>Destino<select name="destino"><option value="estudiantes">Los propios estudiantes</option><option value="lista">Otra lista de correos</option><option value="yo">Solo a mi correo</option></select></label>
<label>Versión, si no va a estudiantes<select name="version"><option value="1">Completa, para docentes</option><option value="">Para estudiantes</option></select></label></div>
<label style="margin-top:12px">Lista de correos <small>solo si elegiste otra lista; separalos con comas</small><textarea name="correos" rows="2"></textarea></label>
<label style="margin-top:12px">Mensaje al comienzo <small>opcional</small><textarea name="mensaje" rows="2" maxlength="1000"></textarea></label>
<button class="fuerte" style="margin-top:12px">Preparar envío</button></form><div id="res" role="status" style="margin-top:16px"></div></section>`;
}
function automaticos() {
  const i = nube.informes, k = i.config, n = Object.entries(i.cuenta).map(([e, v]) => `${v} ${{ Prueba: 'de prueba', Enviado: 'enviados', Pendiente: 'en espera', Reemplazado: 'reemplazados', 'Sin correo': 'sin correo' }[e] || 'con error'}`).join(', ');
  return `<section class="noimp"><h2>Envío automático: ${i.activos ? 'activo' : 'en prueba'}</h2><p>${i.activos ? 'Los informes salen solos cada lunes.' : 'Cada lunes se arman, pero no se envían a nadie. Revisalos abajo antes de activar.'}${demo ? ' En la demo no se envía nada.' : ''}</p>
<form data-f="automaticos"><label class="tilde"><input type="checkbox" name="individual" ${k.individual ? 'checked' : ''}>Informe individual a cada estudiante</label><label class="tilde"><input type="checkbox" name="grupal" ${k.grupal ? 'checked' : ''}>Informe grupal a cada equipo</label>
<div class="campos" style="margin-top:12px"><label>Frecuencia<select name="cada"><option value="1">Cada semana</option><option value="2" ${k.cada === 2 ? 'selected' : ''}>Cada dos semanas, al cerrar el sprint</option></select></label><label style="grid-column:span 2">Informe general para esta lista de docentes <small>opcional; tiene notas</small><input name="lista" value="${esc(k.lista.join(', '))}"></label></div>
<p class="fila" style="margin-top:12px"><button class="fuerte">Guardar</button></p></form>
${i.activos ? '<p class="fila"><button data-a="nube-activar" data-v="">Pausar los envíos</button></p>' : '<details><summary>Activar los envíos</summary><div><p>Desde el próximo lunes salen sin que los revises antes. Los de prueba no se envían. Podés pausarlo cuando quieras.</p><button class="fuerte" data-a="nube-activar" data-v="si">Activar</button></div></details>'}
<p class="fila" style="margin-top:12px"><button data-a="nube-informes" ${d.param.lunes ? '' : 'disabled'}>Armar ahora los de la semana ${demo ? ver : d.param.act}</button></p>
<p class="suave">${i.claude ? 'Claude escribe un comentario en los informes individuales automáticos. Recibe códigos, sin nombres, DNI ni correos.' : 'Sin la clave de Claude, los informes automáticos salen solo con los datos. Se carga en el menú Semáforos, paso 4.'}${i.error ? ` <b>La última vez Claude no respondió en algún equipo (${esc(i.error)}).</b>` : ''}</p></section>
${i.lista.length ? `<section class="noimp"><h2>Armados o enviados, semana ${i.semana}</h2><p class="suave">${esc(n)}.</p>${i.lista.map(x => `<details><summary>${esc(d.estudiantes.some(s => s.est === x.est) ? nom(x.est) : x.est)} <span class="suave">${esc(ficha(x.est)?.equipo || '')} · ${esc(x.estado)} · ${esc(x.origen)}</span></summary><div><pre class="correo">${esc(x.texto)}</pre></div></details>`).join('')}</section>` : ''}`;
}

/* ---------- Ajustes ---------- */
const CAMPOS = [['Calendario', [['ini', 'Primera semana con código', 1, 40], ['act', 'Semana actual', 1, 52], ['lunes', 'Lunes de la semana 1']]],
  ['Metas por integrante y semana', [['mc', 'Commits válidos', 0.1, 50], ['mp', 'PR aprobados', 0.1, 20], ['wc', 'Peso de los commits, en %', 0, 1, 1], ['wp', 'Peso de los PR, en %', 0, 1, 1]]],
  ['Semáforo semanal', [['uv', 'Verde desde, en %', 0, 1, 1], ['ur', 'Rojo por debajo de, en %', 0, 1, 1], ['lb', 'Puntaje de liderazgo que pide mirar', 1, 5]]],
  ['Nota individual', [['pP', 'Peso de los pares, en %', 0, 1, 1], ['pG', 'Peso de la contribución, en %', 0, 1, 1], ['pE', 'Peso del esfuerzo, en %', 0, 1, 1], ['pL', 'Peso del liderazgo, en %', 0, 1, 1], ['me', 'Evaluaciones de pares mínimas', 1, 10], ['fe', 'Factor que pide entrevista', 0.4, 1.05], ['dr', 'Diferencia que pide revisar', 0, 4]]],
  ['Descuentos por incumplimientos, en puntos', [['pz', 'Aplicar: 1 sí, 0 no', 0, 1], ['za', 'Avance semanal sin responder', 0, 2], ['zt', 'Avances que se toleran', 0, 12], ['zm', 'Planilla del Scrum Master sin responder', 0, 2], ['z3', 'Evaluación 360 sin responder', 0, 5], ['zi', 'Tope individual', 0, 10], ['zs', 'Entrega tarde, por semana', 0, 2], ['zx', 'Tope por entrega tarde', 0, 5], ['zf', 'Entrega sin presentar', 0, 5], ['zg', 'Tope grupal', 0, 10]]],
  ['Color de las notas', [['nv', 'Verde desde', 0, 10], ['na', 'Amarillo desde', 0, 10]]]];
const pAjustes = () => `<h1>Ajustes</h1><p style="margin-top:12px">Los valores iniciales son ejemplos. Acordalos con el curso y publicalos antes de empezar.</p><p id="aj-av">${avisosPesos()}</p>
${CAMPOS.map(([t, c]) => `<section><h2>${t}</h2><div class="campos">${c.map(([k, n, , , q]) => `<label>${n}<input data-c="param" data-v="${k}" ${k === 'lunes' ? 'type="date"' : 'inputmode="decimal"'} value="${k === 'lunes' ? esc(d.param.lunes) : String(q ? Math.round(d.param[k] * 1000) / 10 : d.param[k]).replace('.', ',')}"></label>`).join('')}</div></section>`).join('')}
${EN_GOOGLE ? '' : `<section><h2>Instalar</h2>${instalar ? '<button class="fuerte" data-a="instalar">Instalar en este dispositivo</button>' : `<p>${matchMedia('(display-mode: standalone)').matches ? 'Ya la estás usando instalada.' : 'En Android o en la computadora, usá «Instalar aplicación» en el menú del navegador. En iPhone, «Compartir» y después «Agregar a inicio».'}</p>`}</section>`}
<section><h2>Cómo se calcula</h2><p>El semáforo compara los aportes acumulados con la meta. La nota individual es la grupal multiplicada por un factor de 0,40 a 1,05, que surge de pares, contribución, esfuerzo y liderazgo. Los incumplimientos sin justificar restan puntos, con un tope. Si falta un dato, el resultado queda pendiente.</p><p>Está pensada para cursos donde todas las personas programan. Los commits indican actividad, no calidad: por eso la decisión y su fundamento quedan a tu cargo.</p></section>
${EN_GOOGLE ? '' : `<section><h2>Datos</h2><p>Están solo en este dispositivo e incluyen nombres y DNI. Si borrás los datos del navegador, se pierden.</p><p class="fila"><button data-a="respaldo">Descargar respaldo</button><button class="peligro" data-a="borrar-todo">Borrar todo</button></p></section>`}`;
const avisosPesos = () => controlar(d).filter(x => /pesos/.test(x)).map(x => `<b>${esc(x)}</b>`).join(' ');

/* ---------- Dibujo ---------- */
function pintar(foco) {
  const [, a = '', b = '', c = ''] = rutaActual().split('/').map(x => { try { return decodeURIComponent(x); } catch { return ''; } });
  const enInicio = !EN_GOOGLE && (a === 'inicio' || a === 'conectar' || (!a && cursos.length > 0 && !demo));
  $('#nav').hidden = !d || enInicio;
  $('#nav').innerHTML = d ? [['semana', 'Semana'], ['cargar', 'Cargar'], ['informes', 'Informes'], ['cierre', 'Cierre'], ['ajustes', 'Ajustes']].map(([k, t]) => `<a href="#/${k}" ${k === a || (k === 'semana' && ['', 'equipo', 'estudiante'].includes(a)) ? 'aria-current="page"' : ''}>${t}</a>`).join('') : '';
  let h;
  if (!EN_GOOGLE && a === 'conectar') h = pConectar(b, c);
  else if (!d) h = EN_GOOGLE ? cargando() : inicio();
  else if (!EN_GOOGLE && (a === 'inicio' || (!a && cursos.length && !demo))) h = inicio();
  else if (a === 'equipo') h = pEquipo(b);
  else if (a === 'estudiante') h = pPersona(b);
  else if (a === 'cierre') h = pCierre();
  else if (a === 'informes') h = pInformes();
  else if (a === 'ajustes') h = pAjustes();
  else if (a === 'cargar') h = partes(b || 'equipos') + ({ semana: cSemana, github: EN_LINEA() ? cGithubNube : cGithub, pares: () => cPares(c), archivos: cArchivos }[b] || cEquipos)();
  else h = pSemana();
  vista.innerHTML = h;
  const t = vista.querySelector('h1')?.textContent;
  document.title = (t ? t + ' · ' : '') + 'Semáforos de proyectos';
  sumar();
  if (foco) vista.querySelector(foco)?.focus();
}
addEventListener('hashchange', () => { const m = location.hash.match(/^#\/demo\/?(\w*)$/); if (m && !EN_GOOGLE) { abrirDemo(DEMOS[m[1]] ? m[1] : 'moviles'); history.replaceState(null, '', '#/semana'); } pintar(); scrollTo(0, 0); vista.focus({ preventScroll: true }); });

/* ---------- Acciones ---------- */
function archivo(tipo) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = tipo === 'json' ? '.json,application/json' : '.xlsx';
  i.onchange = async () => {
    const f = i.files[0];
    if (!f) return;
    if (f.size > 2e7) return avisar('El archivo es demasiado grande.');
    try {
      if (tipo === 'json') return reemplazar(validar(JSON.parse(await f.text())), 'Respaldo abierto.');
      const n = await importarPlanilla(await f.arrayBuffer());
      if (d && !d.ejemplo) for (const s of n.estudiantes) {
        const v = d.estudiantes.find(x => x.est === s.est);
        // Un código repetido en otro curso no alcanza: también tienen que coincidir equipo, usuario y DNI
        if (!v || v.equipo !== s.equipo || v.usuario.toLowerCase() !== s.usuario.toLowerCase() || (s.dni && v.dni && s.dni !== v.dni)) continue;
        for (const k of ['apellido', 'nombre', 'dni']) s[k] ||= v[k];
        if (d.decisiones[s.est]) n.decisiones[s.est] = d.decisiones[s.est];
      }
      const a = controlar(n);
      reemplazar(n, `Planilla cargada: ${n.proyectos.length} equipos y ${n.estudiantes.length} estudiantes.${a.length ? ' Hay datos para corregir en Cargar, Equipos.' : ''}`);
    } catch (e) { avisar('No se pudo abrir. ' + (e instanceof SyntaxError ? 'El archivo no es un respaldo válido' : e.message) + '. No se cambió nada.'); }
  };
  i.click();
}

const acciones = {
  demo(k) { abrirDemo(k); if (rutaActual() === '#/semana') pintar(); else ir('#/semana'); scrollTo(0, 0); },
  'salir-demo'() { salirDemo(); ir('#/inicio'); pintar(); },
  local() { ir('#/semana'); },
  'quitar-curso'(i) { const antes = cursos; cursos = cursos.filter((_, k) => k !== Number(i)); guardarCursos(cursos); pintar(); avisar('Se quitó de este dispositivo. La planilla sigue en Google.', 'Deshacer', () => { cursos = antes; guardarCursos(cursos); pintar(); }); },
  nuevo() { reemplazar(vacio(), 'Curso nuevo.'); ir('#/cargar/equipos'); navigator.storage?.persist?.(); },
  'elegir-xlsx': () => archivo('xlsx'), 'elegir-json': () => archivo('json'),
  sem(v) { ver = limita(ver + Number(v), d.param.ini, d.param.ini + SEMANAS - 1); pintar(); (vista.querySelector(`[data-a=sem][data-v="${v}"]:not(:disabled)`) || vista.querySelector('[data-a=sem]:not(:disabled)'))?.focus(); },
  fijar() { d.param.act = ver; salvar(); pintar(); avisar(`La semana actual es la ${ver}.`); },
  'ia-equipo': v => copiar(pedidoGrupal(sinNombres(fichaEquipo(evaluar(d, ver).equipos[v])))),
  'ia-persona': v => copiar(pedidoIndividual(sinNombres(fichaPersona(evaluar(d, ver).estudiantes[v])))),
  'copiar-msj': () => copiar($('#msj').value),
  correo(v) { const a = document.createElement('a'); a.target = '_blank'; a.href = 'mailto:' + encodeURIComponent(ficha(v).correo || '').replace(/%40/g, '@') + '?subject=' + encodeURIComponent('Tu proyecto') + '&body=' + encodeURIComponent($('#msj').value); a.click(); },
  'quitar-dec'(v) { const x = d.decisiones[v]; delete d.decisiones[v]; salvar(); pintar(); avisar('Decisión quitada.', 'Deshacer', () => { d.decisiones[v] = x; salvar(); pintar(); }); },
  'borrar-est'(v) { quitar(`${nom(v)} salió del equipo.`, x => x.est !== v && x.evaluado !== v && x.evaluador !== v, () => { for (const e of d.proyectos) if (e.lider === v) e.lider = ''; delete d.decisiones[v]; }); },
  'borrar-eq'(v) { const m = new Set(d.estudiantes.filter(s => s.equipo === v).map(s => s.est)); quitar(`Se borró el equipo ${v}.`, x => x.equipo !== v && !m.has(x.est) && !m.has(x.evaluado) && !m.has(x.evaluador), () => m.forEach(k => delete d.decisiones[k])); },
  respaldo() { descargar(`semaforos-respaldo-${hoy()}.json`, JSON.stringify(d), 'application/json'); avisar('El respaldo incluye nombres, DNI y notas. Guardalo en un lugar privado.'); },
  'borrar-todo'() { if (!confirm('¿Borrar todos los datos de este dispositivo? Conviene descargar antes un respaldo.')) return; const x = d; olvidar(); d = null; location.hash = ''; pintar(); avisar('Se borraron los datos.', 'Deshacer', () => { d = x; ver = d.param.act; salvar(); pintar(); }); },
  async instalar() { instalar?.prompt(); await instalar?.userChoice; instalar = null; pintar(); },
  csv() {
    const r = evaluar(d, ver), f = [['equipo', 'apellido', 'nombre', 'dni', 'codigo', 'nota_grupal_sugerida', 'factor', 'nota_individual_sugerida', 'nota_decidida', 'fundamento', 'para_revisar', 'datos_hasta_semana', 'fecha_decision']];
    for (const x of Object.values(r.estudiantes).sort((a, b) => a.equipo.localeCompare(b.equipo) || porNombre(a, b))) { const k = d.decisiones[x.est], s = ficha(x.est); f.push([x.equipo, s.apellido, s.nombre, s.dni, x.est, x.notaGrupal, x.factor, x.sugerida, k?.nota, k?.fundamento, x.revisar, ver, k?.fecha]); }
    descargar(`notas-semana-${ver}.csv`, csv(f), 'text/csv');
  },
  traer,
  releer: abrirNube,
  'nube-informes': (_, b) => demo ? muestra(() => { nube.informes = { ...informeDemo(d, ver), activos: nube.informes.activos }; }, 'Informes de muestra generados.') : conNube(b, () => llamar('panelInformes', d.param.act), r => `<p>Informes nuevos: ${r.nuevos}.${r.faltan ? ` Faltan ${r.faltan} equipos: Google sigue en un minuto. Volvé a abrir el panel más tarde.` : ''}</p>`),
  imprimir() { document.querySelectorAll('.informe details').forEach(x => { x.open = true; }); print(); },
  async 'copiar-informe'() { const t = armados().map(aTexto).join('\n\n' + '='.repeat(40) + '\n\n'); try { await navigator.clipboard.writeText(t); avisar('Texto copiado.'); } catch { avisar('El navegador no permitió copiar.'); } },
  'ver-informe'(v) { const [k, id] = v.split('|'); fil.eq = k === 'equipo' ? id : k === 'estudiante' ? ficha(id).equipo : ''; fil.est = k === 'estudiante' ? id : ''; pintar(); scrollTo(0, 0); },
  'enviar-no'() { envio = null; $('#res').innerHTML = ''; },
  'enviar-si'(_, b) {
    const o = envio; envio = null; if (!o) return;
    if (demo) { $('#res').innerHTML = ''; return avisar('En un curso real, ahora saldrían. La demo no envía correos.'); }
    conNube(b, () => llamar('panelEnviar', o), r => `<p><b>Correos enviados: ${r.enviados}.</b>${r.enCola ? ` En espera por el cupo diario: ${r.enCola}. Siguen solos.` : ''}${r.sinCorreo ? ` Sin correo cargado: ${r.sinCorreo}.` : ''}</p>`);
  },
  'nube-crear': (_, b) => conNube(b, () => llamar('panelCrearFormularios'), r => `<p>Formularios listos: ${r.total}. Los enlaces están arriba.</p>`),
  'crear-360': (_, b) => conNube(b, () => llamar('panelCrear360'), r => `<p>Evaluación 360: ${r.listos} de ${r.equipos} equipos listos.${r.listos < r.equipos ? ' Google sigue en un minuto.' : ''}</p>`),
  'pedir-360': (_, b) => demo ? muestra(() => {}, 'En un curso real, cada persona recibiría su enlace.') : conNube(b, () => llamar('panelPedir360'), r => `<p>Correos enviados: ${r.enviados}.${r.faltan ? ` Faltan ${r.faltan} por el cupo diario: volvé a tocar el botón mañana.` : ''}</p>`),
  'nube-activar': (v, b) => demo ? muestra(() => { nube.informes.activos = !!v; }, v ? 'En un curso real, ahora saldrían solos. La demo no envía correos.' : 'Los envíos están en pausa.') : conNube(b, () => llamar('panelActivar', !!v), () => `<p>${v ? 'Los envíos están activos.' : 'Los envíos están en pausa.'}</p>`),
  'nube-formularios': (_, b) => conNube(b, () => llamar('panelFormularios'), r => `<p>${r.total ? `Respuestas nuevas: ${r.total}.` : 'No hay respuestas nuevas.'}</p>` + avisosNube(r)),
  'nube-github': (_, b) => demo ? muestra(() => {}, 'La demo ya trae los aportes. En un curso real se leen de GitHub.') : conNube(b, () => llamar('panelGithub', ver), r => `<p>Equipos leídos: ${r.listos}.${r.faltan ? ` Faltan ${r.faltan}: Google sigue en un minuto. Volvé a leer la planilla más tarde.` : ''}</p>` + avisosNube(r)),
};
function muestra(f, texto) { f(); pintar(); avisar(texto); }
const avisosNube = r => (r.avisos.length ? `<h3 style="margin-top:12px">Para revisar</h3><ul class="simple">${r.avisos.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
async function abrirNube() {
  fallo = ''; if (!d) pintar();
  try { if (d) await esperarGuardado(); const r = await leerNube(), antes = d; d = r.d; nube = r.info; if (!antes) ver = d.param.act; pintar(); if (antes) avisar('Planilla leída.'); }
  catch (e) { if (d) avisar(e.message + '.'); else { fallo = e.message; pintar(); } }
}
/** Primero guarda lo pendiente, después trabaja en Google y al final vuelve a leer la planilla. */
async function conNube(boton, tarea, informe) {
  if (demo) return;
  const texto = boton.textContent, r0 = rutaActual();
  boton.disabled = true; boton.textContent = 'Trabajando…';
  try {
    await esperarGuardado();
    const r = await tarea(), n = await leerNube();
    d = n.d; nube = n.info;
    if (rutaActual() === r0) { pintar(); $('#res').innerHTML = informe(r); $('#res').scrollIntoView({ block: 'nearest' }); } else avisar('Se actualizó la planilla.');
  } catch (e) { boton.disabled = false; boton.textContent = texto; avisar(e.message + '.'); }
}
function quitar(texto, pasa, extra) {
  const antes = structuredClone(d);
  for (const k of ['proyectos', 'estudiantes', 'semanal', 'github', 'liderazgo', 'eval360', 'alertas']) d[k] = d[k].filter(pasa);
  extra(); salvar(); pintar(); avisar(texto, 'Deshacer', () => { d = antes; salvar(); pintar(); });
}

async function traer(_, boton) {
  const w = ver, desde = fecha(w), hasta = fecha(w + 1), res = $('#res'), partes = [];
  token = $('#token').value.trim(); boton.disabled = true;
  const pone = t => { res.innerHTML = partes.join('') + t; };
  for (const e of [...d.proyectos]) {
    pone(`<p>Leyendo ${esc(e.equipo)}…</p>`);
    try {
      if (!e.repo) throw new Error('Falta el repositorio');
      const c = await contar(limpiarRepo(e.repo), desde, hasta, token), m = d.estudiantes.filter(s => s.equipo === e.equipo), usados = new Set(m.map(s => s.usuario.toLowerCase()).filter(Boolean));
      for (const s of m) {
        const u = s.usuario.toLowerCase();
        d.github = d.github.filter(x => !(x.semana === w && x.est === s.est));
        d.github.push({ semana: w, est: s.est, commits: c.commits[u] || 0, pr: c.pr[u] || 0, acceso: !!u });
      }
      const otras = [...new Set([...Object.keys(c.commits), ...Object.keys(c.pr)])].filter(u => !usados.has(u));
      partes.push(`<p><b>${esc(e.equipo)}:</b> ${Object.values(c.commits).reduce((a, b) => a + b, 0)} commits y ${Object.values(c.pr).reduce((a, b) => a + b, 0)} PR aprobados.${otras.length ? ` Cuentas sin vincular: ${esc(otras.join(', '))}.` : ''}</p>`);
    } catch (x) {
      partes.push(`<p><b>${esc(e.equipo)}:</b> no se cambió. ${esc(x.message)}.</p>`);
      if (x.cortar) break;
    }
  }
  salvar();
  if (res.isConnected) { pone('<p>Listo. <a href="#/semana">Ver la semana</a></p>'); boton.disabled = false; } else avisar('Se terminaron de traer los aportes.');
}

vista.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones[b.dataset.a]?.(b.dataset.v, b); });

/* Carga semanal, usuarios y parámetros: se guardan al cambiar */
vista.addEventListener('change', e => {
  const t = e.target, c = t.dataset.c, v = t.dataset.v;
  if (t.id === 'eq-sem' || t.id === 'eq-par') { eqSel = t.value; evSel = ''; if (t.id === 'eq-par' && rutaActual() !== '#/cargar/pares') { if (EN_GOOGLE) rutaNube = '#/cargar/pares'; else history.replaceState(null, '', '#/cargar/pares'); } return pintar('#' + t.id); }
  if (t.id === 'f-eq') { fil.eq = t.value; fil.est = ''; return pintar('#f-eq'); }
  if (t.id === 'f-est') { fil.est = t.value; if (t.value) fil.eq = ficha(t.value).equipo; return pintar('#f-est'); }
  if (t.id === 'f-ver') { fil.completo = !!t.value; return pintar('#f-ver'); }
  if (t.id === 'com') { com = t.value; return pintar('#com'); }
  if (t.id === 'ev-par') { evSel = t.value; return pintar('#ev-par'); }
  if (t.closest('[data-f=editar]')) { d.proyectos[t.form.dataset.v][t.name] = t.value.trim(); return salvar(); }
  if (t.closest('[data-f=notas]')) {
    const k = limita(leerNum(t.value), 0, Number(t.dataset.m)); t.value = k === null ? '' : String(k).replace('.', ',');
    d.proyectos.find(x => x.equipo === t.form.dataset.v)[t.name] = k; salvar();
    const q = evaluar(d, ver).equipos[t.form.dataset.v]; $('#ng').textContent = nf(q.nota); $('#ng-t').textContent = faltaGrupal(q); return;
  }
  if (!c) return;
  if (c === 'justificar') {
    d.justificadas = d.justificadas.filter(x => x.quien !== v || x.que !== t.dataset.q);
    if (t.checked) d.justificadas.push({ quien: v, que: t.dataset.q });
    salvar(); return pintar(`[data-q="${CSS.escape(t.dataset.q)}"]`);
  }
  if (c === 'alerta-nota') d.alertas[v].nota = t.value.trim();
  if (c === 'alerta-estado') {
    const x = d.alertas[v], s = ficha(x.est), e = d.proyectos.find(y => y.equipo === x.equipo);
    x.estado = t.value;
    if (x.estado === 'Baja confirmada') { s.rol = 'Baja'; avisar(`${nom(x.est)} deja de contar en el equipo.${e && (e.lider === x.est || e.po === x.est) ? ' Tenía un rol de Scrum: pedí un reemplazo.' : ''}`); }
    else if (s.rol === 'Baja' && !d.alertas.some(y => y.est === x.est && y.estado === 'Baja confirmada')) s.rol = e?.lider === x.est ? 'Scrum Master' : e?.po === x.est ? 'Product Owner' : 'Desarrollo';
  }
  if (c === 'usuario') ficha(v).usuario = t.value.trim().replace(/^@/, '');
  if (c === 'apellido' || c === 'nombre') { ficha(v)[c] = t.value.trim(); ficha(v).revisar = ''; }
  if (c === 'dni') {
    const k = limpiarDni(t.value), otro = k && d.estudiantes.find(s => s.dni === k && s.est !== v);
    if (otro) { avisar(`Ese DNI ya es de ${nom(otro.est)}.`); t.value = verDni(ficha(v).dni); return; }
    ficha(v).dni = k; t.value = verDni(k);
  }
  if (c === 'param') {
    const def = CAMPOS.flatMap(x => x[1]).find(x => x[0] === v);
    if (v === 'lunes') {
      if (t.value && new Date(t.value + 'T00:00:00').getDay() !== 1) { avisar('Elegí un lunes.'); t.value = d.param.lunes; return; }
      d.param.lunes = t.value;
    } else {
      let k = leerNum(t.value);
      if (k !== null) { k = limita(def[4] ? k / 100 : k, def[2], def[3]); if (['ini', 'act', 'me', 'pz', 'zt'].includes(v)) k = Math.round(k); d.param[v] = k; }
      if (v === 'ini' || v === 'act') { d.param.act = limita(d.param.act, d.param.ini, d.param.ini + SEMANAS - 1); ver = d.param.act; for (const z of ['ini', 'act']) vista.querySelector(`[data-v=${z}]`).value = d.param[z]; }
      else t.value = String(def[4] ? Math.round(d.param[v] * 1000) / 10 : d.param[v]).replace('.', ',');
    }
    $('#aj-av').innerHTML = avisosPesos();
  }
  if (['acceso', 'commits', 'pr'].includes(c)) {
    let g = d.github.find(x => x.semana === ver && x.est === v);
    if (!g) d.github.push(g = { semana: ver, est: v, commits: 0, pr: 0, acceso: false });
    d.github = d.github.filter(x => x === g || x.semana !== ver || x.est !== v);
    if (c === 'acceso') g.acceso = t.checked; else { g[c] = Math.round(limita(leerNum(t.value), 0, 999) ?? 0); g.acceso = true; }
    const f = t.closest('tr'); f.querySelector('[data-c=acceso]').checked = g.acceso;
    for (const k of ['commits', 'pr']) f.querySelector(`[data-c=${k}]`).value = g.acceso ? g[k] : '';
  }
  if (c === 'informe' || c === 'bloqueo') {
    const i = d.semanal.find(x => x.semana === ver && x.est === v), f = t.closest('tr');
    if (c === 'informe' && !t.checked) { d.semanal = d.semanal.filter(x => x !== i); f.querySelector('[data-c=bloqueo]').value = ''; if (i?.hice) avisar('Se quitó el informe.', 'Deshacer', () => { d.semanal.push(i); salvar(); pintar(); }); }
    else {
      const x = i || { semana: ver, est: v, hice: '', enlace: '', bloqueo: false, detalle: '', ia: '', proximo: '' };
      if (!i) d.semanal.push(x);
      if (c === 'bloqueo') { x.detalle = t.value.trim(); x.bloqueo = !!x.detalle; f.querySelector('[data-c=informe]').checked = true; }
    }
  }
  if (c === 'puntaje') {
    const eq = d.proyectos.find(x => x.equipo === eqSel), ev = v === eq.lider ? 'Equipo' : eq.lider, k = limita(leerNum(t.value), 1, 5);
    if (!ev) { t.value = ''; return avisar('Primero elegí quién lidera el equipo.'); }
    d.liderazgo = d.liderazgo.filter(x => !(x.semana === ver && x.evaluado === v && x.evaluador === ev));
    if (k !== null) d.liderazgo.push({ semana: ver, evaluador: ev, evaluado: v, puntaje: k, hecho: '' });
    t.value = k ?? '';
  }
  salvar();
});

function sumar() {
  const s = $('#suma');
  if (!s) return true;
  const v = [...vista.querySelectorAll('[name=esfuerzo]')].map(x => x.value).filter(x => x !== ''), t = v.reduce((a, b) => a + Number(b), 0);
  s.textContent = v.length ? `El esfuerzo suma ${t} de 100.` : '';
  return t;
}
vista.addEventListener('input', e => { if (e.target.name === 'esfuerzo') sumar(); });

/** Convierte las líneas en estudiantes nuevos. Devuelve un texto si hay algo para corregir. */
function personas(texto, equipo) {
  const cod = new Set(d.estudiantes.map(s => s.est)), docs = new Map(d.estudiantes.filter(s => s.dni).map(s => [s.dni, nom(s.est)])), g = [];
  let i = 1;
  for (const l of texto.split('\n')) {
    const p = leerPersona(l);
    if (!p) continue;
    if (!p.apellido || !p.nombre) return `Falta el apellido o el nombre en «${l.trim()}».`;
    if (p.dni && docs.has(p.dni)) return `El DNI ${verDni(p.dni)} está repetido: ya es de ${docs.get(p.dni)}.`;
    if (p.est && cod.has(p.est)) return `El código ${p.est} ya existe.`;
    while (!p.est) { if (!cod.has('E' + i)) p.est = 'E' + i; i++; }
    cod.add(p.est); if (p.dni) docs.set(p.dni, `${p.apellido}, ${p.nombre}`);
    g.push({ ...p, equipo, rol: 'Desarrollo' });
  }
  return g;
}
vista.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, t = f.dataset.f, v = f.dataset.v, x = Object.fromEntries(new FormData(f));
  if (t === 'enviar') {
    const { eqs, est } = elegidos(), alumnos = x.destino === 'estudiantes', c = leerCorreos(x.correos);
    if (alumnos && x.tipo === 'general') return avisar('El informe general tiene notas de todos. Elegí otra lista o tu correo.');
    if (x.destino === 'lista' && (c.malos.length || !c.correos.length)) return avisar(c.malos.length ? `Revisá este correo: ${c.malos[0]}` : 'Escribí al menos un correo.');
    const completo = !alumnos && (x.tipo === 'general' || !!x.version), alumno = completo && x.destino === 'lista' && d.estudiantes.find(s => s.correo && c.correos.includes(s.correo.toLowerCase()));
    if (alumno) return avisar(`${alumno.correo} es de un estudiante. La versión completa tiene notas.`);
    const ids = x.tipo === 'grupal' ? eqs.map(e => e.equipo) : est.map(s => s.est), gente = est.filter(s => s.correo).length;
    envio = { tipo: x.tipo, ids, com, semana: ver, destino: x.destino, correos: c.correos.join(', '), completo, mensaje: x.mensaje };
    const que = x.tipo === 'general' ? 'el informe general' : `${ids.length} ${x.tipo === 'grupal' ? (ids.length === 1 ? 'informe grupal' : 'informes grupales') : ids.length === 1 ? 'informe individual' : 'informes individuales'}`, n = alumnos ? gente : x.destino === 'yo' ? 1 : c.correos.length;
    $('#res').innerHTML = `<div class="franja"><p><b>Se va a enviar ${esc(que)} a ${alumnos ? `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}` : esc(x.destino === 'yo' ? nube.informes.yo : c.correos.join(', '))}.</b> ${completo ? 'Versión completa, con notas.' : 'Versión para estudiantes, sin notas.'}${alumnos && gente < est.length ? ` ${est.length - gente} no tienen correo cargado.` : ''}${n > nube.informes.cupo ? ` Hoy quedan ${nube.informes.cupo} correos: el resto sale solo en los próximos días.` : ''}</p><button class="fuerte" data-a="enviar-si">Enviar ahora</button><button data-a="enviar-no">Cancelar</button></div>`;
    $('#res').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (t === 'automaticos') {
    const c = leerCorreos(x.lista);
    if (c.malos.length) return avisar(`Revisá este correo: ${c.malos[0]}`);
    const k = { individual: !!x.individual, grupal: !!x.grupal, cada: Number(x.cada), lista: c.correos.join(', ') };
    if (demo) { nube.informes.config = { ...k, lista: c.correos }; pintar(); return avisar('Guardado en la demo.'); }
    return conNube(f.querySelector('button.fuerte'), () => llamar('panelConfigurar', k), () => '<p>Se guardó la configuración automática.</p>');
  }
  if (t === 'conectar') {
    const e = enlaceValido(x.enlace);
    if (!e) return avisar('El enlace tiene que ser el de la aplicación web, en script.google.com, y terminar en /exec.');
    cursos = sumarCurso(cursos, x.materia.trim(), e);
    const bien = guardarCursos(cursos); ir('#/inicio'); avisar(bien ? `${x.materia.trim()} quedó conectada.` : 'Este navegador no permite guardar el enlace.');
    return;
  }
  if (t === 'unificada') conNube(f.querySelector('button'), () => llamar('panelUnificada', x.enlace), r => `<p>Equipos nuevos: ${r.equipos}. Estudiantes nuevos: ${r.estudiantes}.</p>` + avisosNube(r));
  if (t === 'equipo') {
    const equipo = x.equipo.trim(), g = personas(x.gente, equipo);
    if (!equipo) return;
    if (d.proyectos.some(y => y.equipo.toLowerCase() === equipo.toLowerCase())) return avisar('Ya hay un equipo con ese nombre.');
    if (typeof g === 'string') return avisar(g);
    if (g[0]) g[0].rol = 'Líder';
    d.proyectos.push({ equipo, comision: '', proyecto: x.proyecto.trim(), repo: limpiarRepo(x.repo), tablero: '', diseno: '', produccion: '', lider: g[0]?.est || '', tecnica: null, gestion: null, reflexion: null, defensa: null, po: '', resumen: '' });
    d.estudiantes.push(...g); d.ejemplo = false; salvar(); pintar('[name=equipo]'); avisar(`Se agregó ${equipo}.`);
  }
  if (t === 'sumar') {
    const g = personas(x.linea, v), s = g[0];
    if (typeof g === 'string') return avisar(g);
    if (!s) return;
    d.estudiantes.push(s); const p = d.proyectos.find(y => y.equipo === v); if (!p.lider) { p.lider = s.est; s.rol = 'Líder'; }
    salvar(); pintar(); [...vista.querySelectorAll('[data-f=sumar]')].find(y => y.dataset.v === v).closest('details').open = true; avisar(`Se sumó ${nom(s.est)}.`);
  }
  if (t === 'lista') {
    const docs = new Set(d.estudiantes.map(s => s.dni).filter(Boolean)), cod = new Set(d.estudiantes.map(s => s.est)), g = [], mal = [];
    let i = 1, ya = 0;
    for (const l of x.lista.split('\n')) {
      const [comision = '', apellido = '', nombre = '', dni = '', correo = ''] = l.split(l.includes('\t') ? '\t' : /[,;]/).map(y => y.trim());
      if (!l.trim() || /^apellidos?$/i.test(apellido)) continue;
      if (!comision || !apellido || !nombre || (correo && !/^\S+@\S+\.\S+$/.test(correo))) { mal.push(l.trim()); continue; }
      const k = limpiarDni(dni);
      if (k && docs.has(k)) { ya++; continue; }
      if (k) docs.add(k);
      while (cod.has('E' + i)) i++;
      cod.add('E' + i);
      g.push({ est: 'E' + i, equipo: '', usuario: '', rol: '', apellido, nombre, dni: k, correo, revisar: '', comision });
    }
    if (mal.length) return avisar(`No se cargó nada. Revisá ${mal.length === 1 ? 'esta línea' : `${mal.length} líneas, desde esta`}: «${mal[0].slice(0, 80)}».`);
    d.estudiantes.push(...g); salvar(); pintar(); avisar(`Se cargaron ${g.length}.${ya ? ` ${ya} ya estaban.` : ''}`);
  }
  if (t === 'nombres') {
    const cod = new Set(d.estudiantes.map(s => s.est)), copia = structuredClone(d.estudiantes);
    let hechos = 0;
    for (const l of x.lista.split('\n')) {
      const p = leerPersona(l, cod), s = p && copia.find(y => y.est === p.est);
      if (!p) continue;
      if (!s) return avisar(`No encuentro el código de «${l.trim()}». No se cambió nada.`);
      if (p.dni && copia.some(y => y.dni === p.dni && y.est !== s.est)) return avisar(`El DNI ${verDni(p.dni)} está repetido. No se cambió nada.`);
      for (const k of ['apellido', 'nombre', 'dni', 'usuario']) if (p[k]) s[k] = p[k];
      if (p.apellido && p.nombre) s.revisar = '';
      hechos++;
    }
    d.estudiantes = copia; salvar(); pintar(); avisar(hechos === 1 ? 'Se completó 1 estudiante.' : `Se completaron ${hechos} estudiantes.`);
  }
  if (t === 'pares') {
    const total = sumar(), con = [...f.querySelectorAll('tr[data-p]')].map(r => { const o = { evaluador: evSel, evaluado: r.dataset.p, hecho: '' }; for (const i of r.querySelectorAll('input')) o[i.name] = i.name === 'hecho' ? i.value.trim() : leerNum(i.value); return o; });
    if (con.some(o => o.evaluado !== evSel && ['cumplimiento', 'calidad', 'comunicacion', 'ayuda', 'esfuerzo'].some(k => o[k] === null))) return avisar('Falta completar algún puntaje.');
    if (total !== 100) return avisar(`El esfuerzo suma ${total}. Tiene que sumar 100.`);
    d.eval360 = d.eval360.filter(y => y.evaluador !== evSel).concat(con.map(o => ({ cumplimiento: null, calidad: null, comunicacion: null, ayuda: null, ...o })));
    salvar(); avisar(`Respuesta de ${nom(evSel)} guardada.`);
  }
  if (t === 'decision') {
    const k = evaluar(d, ver).estudiantes[v], nota = leerNum(x.nota), fu = x.fundamento.trim();
    if (nota === null || nota < 0 || nota > 10) return avisar('Escribí una nota de 0 a 10.');
    if (!fu && (k.sugerida === null || Math.abs(nota - k.sugerida) >= 0.005 && Math.abs(nota - Math.round(k.sugerida * 100) / 100) >= 0.005)) return avisar('La nota es distinta de la sugerida. Escribí el fundamento.');
    d.decisiones[v] = { nota, fundamento: fu, sugerida: k.sugerida, corte: ver, fecha: hoy() }; salvar(); pintar(); avisar(`Decisión registrada para ${nom(v)}.`);
  }
});

/* ---------- Instalación y versiones ---------- */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; if (rutaActual() === '#/ajustes') pintar(); });
if (!EN_GOOGLE && 'serviceWorker' in navigator && /^(https:|http:\/\/localhost|http:\/\/127)/.test(location.href)) {
  navigator.serviceWorker.register('sw.js').then(r => {
    const espera = w => avisar('Hay una versión nueva.', 'Actualizar', () => { navigator.serviceWorker.addEventListener('controllerchange', recargar, { once: true }); w.postMessage('activar'); });
    if (r.waiting && navigator.serviceWorker.controller) espera(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) espera(w); }); });
  }).catch(() => {});
}
if (!EN_GOOGLE) {
  let k = ''; try { k = sessionStorage.getItem('semaforos-demo') || ''; } catch { /* sin almacenamiento */ }
  const m = location.hash.match(/^#\/demo\/?(\w*)$/);
  if (m) { abrirDemo(DEMOS[m[1]] ? m[1] : 'moviles'); history.replaceState(null, '', '#/semana'); } else if (DEMOS[k]) abrirDemo(k);
}
pintar();
if (EN_GOOGLE) {
  const e = document.createElement('span'); e.id = 'guardado'; e.setAttribute('role', 'status'); $('.marca').after(e);
  observar(x => { e.textContent = x; });
  addEventListener('beforeunload', x => { if (pendiente()) x.preventDefault(); });
  document.addEventListener('click', x => { const a = x.target.closest('a[href^="#"]'); if (!a) return; x.preventDefault(); const h = a.getAttribute('href'); if (h.startsWith('#/')) ir(h); else vista.focus(); });
  abrirNube();
}
