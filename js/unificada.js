/** Lee la planilla unificada de proyectos: una pestaña por comisión y una fila por equipo, con integrantes y correos en texto libre. */
export const normal = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const texto = c => String(c?.v ?? '').replace(/\s+/g, ' ').trim();
const enlace = c => (c?.url || (String(c?.v ?? '').match(/https?:\/\/\S+/) || [''])[0]).trim();

// Nombres de pila frecuentes. Sirven para saber si alguien escribió "Nombre Apellido" o "Apellido Nombre".
const PILA = new Set('abigail abril adrian adriana agustin agustina alan alberto alejandra alejandro alex alvaro amir ana andrea andres angel angela angeles antonella antonio ariel ayrton axel barbara beatriz belen benjamin brandon braian brian bruno camila candela candelaria carlos carolina casandra catalina cecilia celeste cesar christian claudia claudio cristian cristina damian daniel daniela dario david debora demian diana diego donato dylan eduardo elena elias emanuel emiliano emilia emma enrique enzo erika ernesto esteban esther eugenia eva ezequiel fabian fabiola fabricio fabrizio facundo federico felipe fernanda fernando florencia francesco francisco franco gabriel gabriela gaston gerardo german gian gisela gonzalo graciela guadalupe guido guillermo gustavo hector hernan hugo ignacio irene ivan jazmin javier jesica jessica jimena joaquin jonatan jonathan jorge jose juan juana julia julian juliana julieta julio karen kevin laura lautaro lautara leandro leo leonardo leonel lisandro lorena lucas lucia luciana luciano luis luisa magali maicol malena manuel marcela marcelo marcos marco maria mariana mariano mario martin martina matias mateo mauricio mauro maxi maximiliano maximo maycol melanie melany melina micaela miguel miguelina milagros mirta monica nadia nahiara nahuel natalia nazarena nestor nicolas noelia norma octavio omar oscar pablo pamela paola paolo patricia patricio paula paulo pedro rafael ramiro ramon raul ricardo rita roberto rocio rodrigo romina ruben sabrina samuel sandra santiago santino sebastian sergio silvia simon sixto sofia sol sonia sonny susana tamara thiago thomas tiago tobias tomas valentin valentina valeria vanesa veronica victor victoria virginia vladimir walter yamila yanina yerik yesica yuriangel'.split(' '));

/** Separa "Ana Paz (Scrum Master), Leo Sosa(DEV)" en personas con su rol. */
export function leerIntegrantes(celda) {
  const r = [];
  for (const m of String(celda ?? '').matchAll(/([^(),;\n]+)(\([^)]*\)?)?/g)) {
    const nombre = m[1].replace(/\s+/g, ' ').replace(/^[\s.\-–•]+|[\s.\-–•]+$/g, ''), rol = (m[2] || '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!nombre || /^(devs?|integrantes|equipo|roles?)$/i.test(nombre)) continue;
    const previo = r[r.length - 1];
    if (!nombre.includes(' ') && previo && !previo.completo.includes(' ') && !previo.rol) { previo.completo += ' ' + nombre; previo.rol = rol; continue; }
    r.push({ completo: nombre, rol });
  }
  const sentido = r.map(p => {
    const t = p.completo.split(' ').map(normal), a = PILA.has(t[0]), b = PILA.has(t[t.length - 1]);
    return t.length < 2 ? 0 : a && !b ? 1 : b && !a ? -1 : 0;
  }), total = sentido.reduce((x, y) => x + y, 0);
  return r.map((p, i) => {
    const t = p.completo.split(' '), v = sentido[i] || Math.sign(total) || 1, pila = x => PILA.has(normal(x));
    let k = 1;
    if (v > 0) while (k < t.length - 1 && pila(t[k])) k++;
    else while (k < t.length - 1 && pila(t[t.length - 1 - k])) k++;
    const [nombre, apellido] = t.length < 2 ? [t[0], ''] : v > 0 ? [t.slice(0, k).join(' '), t.slice(k).join(' ')] : [t.slice(t.length - k).join(' '), t.slice(0, t.length - k).join(' ')];
    return { apellido, nombre, rol: p.rol, correo: '', revisar: sentido[i] ? '' : 'Confirmar cuál es el apellido' };
  });
}

/** Asigna un correo solo cuando se parece al nombre de una única persona. */
export function asignarCorreos(personas, celda) {
  const correos = [...new Set((String(celda ?? '').match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).map(x => x.toLowerCase()))], pares = [];
  personas.forEach((p, i) => correos.forEach((c, j) => {
    const local = normal(c.split('@')[0]).replace(/[^a-z]/g, '');
    const puntos = normal(p.nombre + ' ' + p.apellido).split(/\s+/).filter(t => t.length > 2 && local.includes(t)).reduce((x, t) => x + t.length, 0);
    if (puntos >= 4) pares.push({ i, j, puntos });
  }));
  const usados = new Set(), listos = new Set();
  pares.sort((a, b) => b.puntos - a.puntos).forEach((x, _, todos) => {
    if (usados.has(x.j) || listos.has(x.i)) return;
    if (todos.some(y => y !== x && y.puntos === x.puntos && ((y.i === x.i && !usados.has(y.j)) || (y.j === x.j && !listos.has(y.i))))) return;
    personas[x.i].correo = correos[x.j]; usados.add(x.j); listos.add(x.i);
  });
  return correos.filter((_, j) => !usados.has(j));
}

/** hojas: [{ nombre, filas: [[{ v, url }]] }] → { equipos, omitidos } */
export function leerUnificada(hojas) {
  const equipos = [], omitidos = [];
  for (const h of hojas) {
    const n = h.filas.slice(0, 15).findIndex(f => f.some(c => /^integrantes/i.test(texto(c))));
    if (n < 0) continue;
    const donde = re => h.filas[n].findIndex(c => re.test(texto(c)));
    const c = { nro: donde(/^nro/i), gente: donde(/^integrantes/i), correos: donde(/^mails?|^correos?/i), app: donde(/^nombre app/i), repo: donde(/repositorio/i), tablero: donde(/trello|tablero/i), diseno: donde(/padlet|figma|diseño/i), produccion: donde(/producci[oó]n/i) };
    const comision = h.nombre.trim(), prefijo = (comision.match(/\d+/) || [''])[0];
    h.filas.slice(n + 1).forEach((f, i) => {
      if (!texto(f[c.gente])) return;
      const nro = parseInt(texto(f[c.nro]), 10) || i + 1, equipo = prefijo ? `C${prefijo}-${nro}` : `${comision} ${nro}`, proyecto = texto(f[c.app]).replace(/^["“”\s]+|["“”\s]+$/g, '');
      if (/abandon/i.test(proyecto)) { omitidos.push(`${equipo}: figura «${proyecto}»`); return; }
      const personas = leerIntegrantes(f[c.gente].v);
      asignarCorreos(personas, f[c.correos]?.v);
      equipos.push({ equipo, comision, proyecto, repo: enlace(f[c.repo]), tablero: enlace(f[c.tablero]), diseno: enlace(f[c.diseno]), produccion: enlace(f[c.produccion]), personas });
    });
  }
  return { equipos, omitidos };
}

const fichas = p => new Set(normal(`${p.nombre} ${p.apellido}`).split(/\s+/).filter(Boolean));
const misma = (a, b) => { const x = fichas(a), y = fichas(b), c = [...x].filter(t => y.has(t)).length; return c >= 2 && c === Math.min(x.size, y.size); };

/** Suma lo nuevo a los datos. No borra a nadie ni pisa lo que el docente ya cargó. Devuelve un informe. */
export function combinar(d, { equipos, omitidos }) {
  const r = { equipos: 0, estudiantes: 0, avisos: omitidos.map(x => 'No se cargó ' + x + '.') };
  let n = 1;
  const usados = new Set(d.estudiantes.map(s => s.est));
  const codigo = () => { while (usados.has('E' + n)) n++; usados.add('E' + n); return 'E' + n; };
  for (const q of equipos) {
    let e = d.proyectos.find(x => x.equipo === q.equipo);
    if (!e) { d.proyectos.push(e = { equipo: q.equipo, comision: '', proyecto: '', repo: '', tablero: '', diseno: '', produccion: '', lider: '', tecnica: null, gestion: null, reflexion: null, defensa: null, po: '', resumen: '' }); r.equipos++; }
    for (const k of ['comision', 'proyecto', 'repo', 'tablero', 'diseno', 'produccion']) if (q[k]) e[k] = q[k];
    const previos = d.estudiantes.filter(s => s.equipo === q.equipo), vistos = new Set();
    for (const p of q.personas) {
      let s = previos.find(x => !vistos.has(x.est) && misma(x, p));
      if (!s) { d.estudiantes.push(s = { est: codigo(), equipo: q.equipo, usuario: '', rol: p.rol, apellido: p.apellido, nombre: p.nombre, dni: '', correo: p.correo, revisar: p.revisar, comision: q.comision }); r.estudiantes++; }
      else { if (!s.correo) s.correo = p.correo; if (!s.rol) s.rol = p.rol; }
      vistos.add(s.est);
      if (!e.lider && /\bSM\b|scrum/i.test(p.rol)) e.lider = s.est;
      if (!e.po && /\bPO\b|product owner|project owner|proyect owner/i.test(p.rol)) e.po = s.est;
    }
    const falta = previos.filter(s => !vistos.has(s.est));
    if (falta.length) r.avisos.push(`${q.equipo}: ya no figuran en la planilla unificada ${falta.map(s => `${s.nombre} ${s.apellido}`.trim() || s.est).join(', ')}. No se borraron.`);
  }
  return r;
}
