/** Demostración: cursos inventados que se arman en el momento. No usa la red ni guarda nada. */
import { vacio } from './motor.js';
import { validar } from './tablas.js';
import { ENTREGAS, PROPIAS, analizar, evaluar, datosInforme, armarCorreo } from './scrum.js';

export const DEMOS = { moviles: 'Aplicaciones Móviles', web: 'Diseño Web Full Stack' };
const NOMBRES = 'Abril,Bautista,Camila,Dante,Emma,Franco,Giuliana,Hernán,Irina,Joaquín,Kiara,Lautaro,Malena,Nicolás,Oriana,Pedro,Renata,Santino,Tamara,Uriel,Valentina,Walter,Ximena,Yago,Zoe,Alma,Bruno,Celeste,Damián,Elisa'.split(',');
const APELLIDOS = 'Acosta,Benítez,Cabrera,Domínguez,Espinosa,Figueroa,Godoy,Herrera,Ibáñez,Juárez,Ledesma,Medina,Navarro,Ojeda,Peralta,Quiroga,Rivero,Salinas,Toledo,Urquiza,Vallejos,Yáñez,Zárate,Arias,Bravo,Correa,Duarte,Escobar,Funes,Giménez'.split(',');
const APPS = {
  moviles: [['Huerta a mano', 'Organiza las tareas de una huerta escolar'], ['Turnos club', 'Reserva canchas en un club de barrio'], ['Lector claro', 'Lee en voz alta apuntes para personas con baja visión'], ['Viaje compartido', 'Coordina viajes entre estudiantes'], ['Botiquín', 'Recuerda vencimientos del botiquín familiar'], ['Feria cerca', 'Muestra ferias y horarios del barrio']],
  web: [['Biblioteca viva', 'Gestiona préstamos de una biblioteca popular'], ['Mesa de ayuda', 'Ordena pedidos de soporte de una escuela'], ['Trueque', 'Intercambia libros y materiales'], ['Taller abierto', 'Inscribe a talleres municipales'], ['Refugio', 'Publica mascotas en adopción'], ['Cuentas claras', 'Reparte gastos entre convivientes']],
};
/* Una historia distinta por equipo: así la demo muestra cada caso */
const CASOS = ['al-dia', 'concentrado', 'se-freno', 'abandono', 'atrasado', 'al-dia'], TAMANOS = [5, 4, 6, 5, 4, 4];
const HICE = ['Terminé la pantalla de registro', 'Conecté el formulario con la base', 'Corregí errores de la lista', 'Escribí pruebas del inicio de sesión', 'Preparé los prototipos de la próxima tarea', 'Revisé el PR de una compañera'];
const HARE = ['Sumar validaciones', 'Pedir revisión del PR', 'Mejorar la accesibilidad', 'Cerrar la tarea del tablero'];
const TRABAS = ['No logro publicar la aplicación', 'La base rechaza la conexión', 'No entiendo cómo resolver un conflicto de ramas'];

/** Azar repetible: la demo es siempre igual. */
function azar(n) { let s = n; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

export function crearDemo(clave) {
  const r = azar(clave === 'web' ? 77 : 21), de = l => l[Math.floor(r() * l.length)], act = 10, o = { ...vacio(), param: { ini: 4, act, lunes: '2027-03-15', pz: 1 } };
  o.entregas = ENTREGAS.concat(clave === 'web' ? [['API documentada', 9]] : []).map(([entrega, semana]) => ({ entrega, semana }));
  let n = 0;
  const salto = clave === 'web' ? 7 : 0;
  CASOS.forEach((caso, i) => {
    const comision = i < 3 ? 'Comisión 1' : 'Comisión 2', equipo = `C${i < 3 ? 1 : 2}-${i % 3 + 1}`, cod = [], [proyecto, resumen] = APPS[clave][i], repo = `ejemplo/${proyecto.toLowerCase().replace(/[^a-z]+/g, '-')}`;
    for (let k = 0; k < TAMANOS[i]; k++) {
      n++; const est = 'E' + n; cod.push(est);
      o.estudiantes.push({ est, equipo, comision, apellido: APELLIDOS[(n * 7 + salto) % 30], nombre: NOMBRES[(n * 11 + salto) % 30], dni: String(n).padStart(8, '0'), correo: `estudiante${n}@example.com`, usuario: `demo-${n}`, rol: k === 0 ? 'Scrum Master' : k === 1 ? 'Product Owner' : 'Desarrollo' });
    }
    const flojo = caso === 'atrasado', lider = cod[0], deja = caso === 'abandono' ? cod[4] : '';
    o.proyectos.push({ equipo, comision, proyecto, resumen: resumen + '.', repo, tablero: 'https://example.com/tablero', diseno: 'https://example.com/prototipos', produccion: '', lider, po: cod[1], tecnica: flojo ? 2.6 : 3.5, gestion: flojo ? 1 : 1.7, reflexion: 0.4, defensa: 0.8 });
    for (const x of o.entregas) {
      if (x.semana > act || x.entrega === 'Equipo Scrum completo' || (flojo && x.semana >= 6)) continue;
      o.presentadas.push({ equipo, entrega: x.entrega, enlace: PROPIAS[x.entrega] ? 'https://example.com/' + PROPIAS[x.entrega] : 'https://example.com/entrega', semana: x.semana + (caso === 'se-freno' && x.semana >= 6 ? 2 : 0), estado: flojo && x.entrega === 'Requerimientos' ? 'Sin permiso' : 'Abre' });
    }
    for (let k = 1; k <= 4; k++) {
      const cerrado = k <= 3 && !(flojo && k > 1) && !(caso === 'se-freno' && k === 3);
      if (cerrado || (k === 4 && !flojo)) o.sprints.push({ equipo, sprint: k, objetivo: ['Que una persona pueda registrarse', 'Mostrar la información principal', 'Cargar y editar datos', 'Avisos y búsqueda'][k - 1], comprometidas: 8, terminadas: cerrado ? 6 + (i + k) % 3 : null, incremento: cerrado ? 'https://example.com/incremento' : '', aceptado: cerrado, mejora: cerrado ? de(['Dividir las tareas grandes', 'Revisar los PR en el día', 'Avisar antes cuando algo se traba']) : '', aplicada: k > 1 });
    }
    for (let w = 4; w <= act; w++) for (const [k, est] of cod.entries()) {
      const dejo = est === deja && w >= 7, freno = caso === 'se-freno' && w >= 9;
      let c = 3 + Math.floor(r() * 3), pr = 1 + (r() > 0.8 ? 1 : 0);
      if (caso === 'concentrado') { c = k === 0 ? 11 : k === 3 ? 0 : 2; pr = k === 0 ? 2 : k === 3 ? 0 : 1; }
      if (flojo) { c = Math.floor(r() * 3); pr = r() > 0.6 ? 1 : 0; }
      if (freno) { c = r() > 0.7 ? 1 : 0; pr = 0; }
      if (dejo) c = pr = 0;
      o.github.push({ semana: w, est, commits: c, pr, acceso: true, dias: Math.min(c, 1 + Math.floor(r() * 4)), abiertos: pr, revisiones: dejo ? 0 : Math.floor(r() * 3) });
      if (!dejo && !(flojo && r() > 0.6) && r() > 0.05) { const traba = r() > 0.93; o.semanal.push({ semana: w, est, hice: de(HICE), proximo: de(HARE), bloqueo: traba, detalle: traba ? de(TRABAS) : '' }); }
      if (k > 0 && !(flojo && w % 2)) o.liderazgo.push({ semana: w, evaluador: lider, evaluado: est, puntaje: dejo || (caso === 'concentrado' && k === 3) ? 1 : flojo ? 3 : 5, hecho: '' });
    }
    const quedan = cod.filter(e => e !== deja);
    for (const a of quedan) {
      if (flojo && a === cod[3]) continue; // alguien que no respondió la 360
      const peso = quedan.map((_, k) => (caso === 'concentrado' ? [5, 2, 2, 1][k] : 3)), total = peso.reduce((x, y) => x + y, 0);
      quedan.forEach((b, k) => { const base = caso === 'concentrado' && k === 3 ? 2 : flojo ? 3 : 4, v = () => (a === b ? null : Math.min(5, base + (r() > 0.5 ? 1 : 0))); o.eval360.push({ evaluador: a, evaluado: b, cumplimiento: v(), calidad: v(), comunicacion: v(), ayuda: null, esfuerzo: Math.round(peso[k] / total * 1e4) / 100, hecho: '' }); });
    }
    if (deja) o.alertas.push({ semana: 8, equipo, est: deja, informa: lider, motivo: 'No responde los mensajes', detalle: 'Desde la semana 7. Le escribimos y le ofrecimos una tarea más corta.', estado: 'Pendiente', nota: '' });
  });
  return validar(o);
}

const TEXTO = {
  equipo: x => (x.actividad_frenada ? 'El ritmo del equipo bajó en las últimas dos semanas y todavía queda el sprint por delante.' : x.commits_concentrados ? 'El proyecto avanza, pero la mayor parte de los aportes viene de una sola persona.' : x.pendientes_scrum.length > 3 ? 'Hay varios pasos de Scrum sin completar, y eso hace más difícil ver el avance.' : 'El equipo mantiene un ritmo parejo y sostiene el objetivo del sprint.'),
  sigue: x => (x.entregas_vencidas.length ? 'definan quién completa la entrega que falta y para cuándo.' : x.actividad_frenada || x.commits_concentrados ? 'repartan las tareas del sprint en partes que cada persona pueda terminar.' : 'muestren el incremento al Product Owner antes de cerrar el sprint.'),
  persona: x => (x.avance?.traba ? 'Contaste que algo te está trabando. Llevalo a la próxima reunión del equipo con lo que ya probaste.' : !x.commits_semana ? 'No se ven aportes tuyos en el repositorio. Si trabajaste en otra parte del proyecto, contalo en el avance.' : 'Se ven aportes tuyos en el repositorio. Un buen paso es pedir revisión apenas cierres la tarea.'),
};
/** Informes como los de la edición de Google. Los comentarios son de muestra: no se consulta a Claude. */
export function informesDemo(d, w) {
  const r = evaluar(d, w), a = analizar(d, w), l = [];
  for (const e of Object.values(r.equipos)) {
    const datos = datosInforme(d, r, a, e.equipo, w), ia = { equipo: TEXTO.equipo(datos.equipo), siguiente: TEXTO.sigue(datos.equipo), integrantes: datos.integrantes.map(x => ({ codigo: x.codigo, mensaje: TEXTO.persona(x) })) };
    for (const m of e.integrantes) {
      const enlaces = [['Avance semanal', 'https://example.com/avance']].concat(m.est === e.lider ? [['Planilla del Scrum Master', 'https://example.com/planilla'], ['Entregas y enlaces del equipo', 'https://example.com/entregas']] : []);
      l.push({ est: m.est, texto: armarCorreo(d, datos, m.est, ia, enlaces, { propias: m.faltas, equipo: e.faltas }).texto, origen: 'Muestra', estado: 'Prueba' });
    }
  }
  return l;
}
export function informeDemo(d, w) { const lista = informesDemo(d, w); return { config: { individual: true, grupal: false, cada: 1, lista: [] }, cupo: 95, yo: 'docente@example.com', activos: false, semana: w, cuenta: { Prueba: lista.length }, claude: true, error: '', lista }; }
export const nubeDemo = (d, clave) => ({ materia: DEMOS[clave], planilla: '', unificada: '', web: '', formularios: [], lista360: true, informes: informeDemo(d, d.param.act) });
