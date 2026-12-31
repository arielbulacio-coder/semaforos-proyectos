/**
 * Motor de cálculo. No usa el navegador ni la red: recibe datos y devuelve resultados.
 * Aplica las mismas reglas que la planilla "Semáforos de proyectos".
 */
export const SEMANAS = 12;

export const PARAMETROS = {
  ini: 4, act: 4, lunes: '', mc: 3, mp: 1, wc: 0.6, wp: 0.4, uv: 0.8, ur: 0.5, lb: 2,
  pP: 0.4, pG: 0.3, pE: 0.2, pL: 0.1, me: 2, nv: 7, na: 4, fe: 0.65, dr: 2,
  pz: 0, za: 0.1, zt: 1, zm: 0.1, z3: 0.5, zi: 1.5, zs: 0.1, zx: 0.3, zf: 0.5, zg: 1.5,
};

export const vacio = () => ({
  version: 1, ejemplo: false, param: { ...PARAMETROS }, proyectos: [], estudiantes: [],
  semanal: [], github: [], liderazgo: [], eval360: [], entregas: [], presentadas: [], sprints: [], alertas: [], justificadas: [], decisiones: {},
});

const num = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const prom = a => (a.length ? a.reduce((x, y) => x + Number(y), 0) / a.length : null);
const suma = a => a.reduce((x, y) => x + Number(y || 0), 0);
const clave = (s, c) => s + '|' + c;

/** Factor de participación: sube por tramos, sin saltos, de 0,40 a 1,05. */
export function factor(k) {
  if (k <= 1.5) return 0.4;
  if (k <= 2.5) return 0.4 + 0.25 * (k - 1.5);
  if (k <= 3.5) return 0.65 + 0.2 * (k - 2.5);
  if (k <= 4.25) return 0.85 + 0.2 * (k - 3.5);
  if (k <= 4.75) return 1 + 0.1 * (k - 4.25);
  return 1.05;
}

function estadoSemana(p, f) {
  if (!f.acceso) return ['Pendiente', 'Verificar acceso o datos'];
  if (f.sin >= 2) return ['Rojo', f.sin + ' semanas sin aportes'];
  if (f.cumplimiento < p.ur) return ['Rojo', 'Muy por debajo de la meta'];
  if (f.bloqueo) return ['Amarillo', 'Pidió ayuda por un bloqueo'];
  if (f.sin === 1) return ['Amarillo', 'Una semana sin aportes'];
  if (f.cumplimiento < p.uv) return ['Amarillo', 'Debajo de la meta'];
  if (f.lider !== null && f.lider <= p.lb) return ['Amarillo', 'Conversar: liderazgo señala dificultades'];
  if (!f.informe) return ['Amarillo', 'Falta el informe semanal'];
  return ['Verde', 'Al día'];
}

export function colorNota(p, n) {
  if (n === null) return 'Pendiente';
  return n >= p.nv ? 'Verde' : n >= p.na ? 'Amarillo' : 'Rojo';
}

export function calcular(d, corte = d.param.act) {
  const p = d.param, gh = new Map(), inf = new Map(), lid = new Map(), ev = new Map();
  const junta = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const x of d.github) junta(gh, clave(x.semana, x.est), x);
  for (const x of d.semanal) junta(inf, clave(x.semana, x.est), x);
  for (const x of d.liderazgo) if (num(x.puntaje)) junta(lid, clave(x.semana, x.evaluado), x);
  for (const x of d.eval360) if (x.evaluador !== x.evaluado) junta(ev, x.evaluado, x);

  const equipos = {}, estudiantes = {};
  for (const e of d.proyectos) equipos[e.equipo] = { ...e, integrantes: [] };

  for (const s of d.estudiantes) {
    const eq = equipos[s.equipo], lider = eq ? eq.lider : '';
    const filas = [];
    let c = 0, pr = 0, con = 0, sin = 0;
    for (let w = p.ini; w <= Math.min(corte, p.ini + SEMANAS - 1); w++) {
      const g = gh.get(clave(w, s.est)) || [], r = inf.get(clave(w, s.est)) || [];
      const acceso = g.some(x => x.acceso);
      const cm = acceso ? suma(g.map(x => x.commits)) : 0, pa = acceso ? suma(g.map(x => x.pr)) : 0;
      if (acceso) { c += cm; pr += pa; con++; sin = cm + pa === 0 ? sin + 1 : 0; } else sin = 0;
      const ls = (lid.get(clave(w, s.est)) || []).filter(x => (s.est === lider ? x.evaluador !== s.est : x.evaluador === lider));
      const f = {
        semana: w, acceso, commits: cm, pr: pa, informe: r.length > 0, bloqueo: r.some(x => x.bloqueo),
        lider: prom(ls.map(x => x.puntaje)), cAcum: c, prAcum: pr, conDatos: con, sin,
        cumplimiento: acceso ? p.wc * Math.min(1, c / (p.mc * con)) + p.wp * Math.min(1, pr / (p.mp * con)) : null,
      };
      [f.estado, f.motivo] = estadoSemana(p, f);
      filas.push(f);
    }
    const u = filas[filas.length - 1];
    const r = {
      est: s.est, equipo: s.equipo, usuario: s.usuario, rol: s.rol, filas,
      estado: u ? u.estado : 'Pendiente', motivo: u ? u.motivo : 'Todavía no hay semanas para mirar',
      commits: c, pr, conDatos: con, cumplimiento: u ? u.cumplimiento : null,
      lider: prom(filas.filter(f => f.lider !== null).map(f => f.lider)),
    };
    estudiantes[s.est] = r;
    if (eq && s.rol !== 'Baja') eq.integrantes.push(r);
  }

  for (const e of Object.values(equipos)) {
    const m = e.integrantes, n = m.length, cuenta = k => m.filter(x => x.estado === k).length;
    e.verdes = cuenta('Verde'); e.amarillos = cuenta('Amarillo'); e.rojos = cuenta('Rojo'); e.pendientes = cuenta('Pendiente');
    const ult = m.map(x => x.filas[x.filas.length - 1]).filter(Boolean);
    e.informes = ult.filter(f => f.informe).length;
    e.bloqueos = ult.filter(f => f.bloqueo).length;
    e.estado = !n || e.pendientes * 2 >= n ? 'Pendiente' : e.rojos * 2 >= n ? 'Rojo'
      : e.rojos === 0 && e.verdes >= 0.8 * n ? 'Verde' : 'Amarillo';

    // Nota grupal
    e.commits = suma(m.map(x => x.commits)); e.pr = suma(m.map(x => x.pr));
    const con = suma(m.map(x => x.conDatos)), metaC = p.mc * con, metaP = p.mp * con;
    e.colaboracion = con ? 0.6 * Math.min(1, e.commits / metaC) + 0.5 * Math.min(1, e.pr / metaP)
      + 0.4 * m.filter(x => x.pr > 0).length / n + m.filter(x => x.commits >= 3).length / n : null;
    const partes = [e.tecnica, e.gestion, e.reflexion, e.defensa];
    e.nota = e.pendientes === 0 && e.colaboracion !== null && partes.every(num) ? suma(partes) + e.colaboracion : null;
    e.colorNota = colorNota(p, e.nota);

    // Notas individuales
    const mediaC = n ? e.commits / n : 0, mediaP = n ? e.pr / n : 0;
    const g = (v, media, meta) => 1 + 4 * (v === 0 ? 0 : Math.min(1, v / Math.min(media, meta)));
    for (const x of m) {
      const r = ev.get(x.est) || [], col = k => prom(r.filter(y => num(y[k])).map(y => y[k]));
      x.contribucion = x.conDatos ? p.wc * g(x.commits, mediaC, p.mc * x.conDatos) + p.wp * g(x.pr, mediaP, p.mp * x.conDatos) : null;
      x.evaluaciones = r.length;
      const cr = ['cumplimiento', 'calidad', 'comunicacion', 'ayuda'].map(col).filter(v => v !== null);
      x.pares = r.length >= p.me && cr.length >= 3 ? suma(cr) / cr.length : null;
      const es = col('esfuerzo');
      x.esfuerzoPct = es;
      x.esfuerzo = es === null ? null : 1 + 4 * Math.min(1, es / (100 / n));
      const listo = [x.contribucion, x.pares, x.esfuerzo].every(v => v !== null);
      x.puntaje = listo ? (p.pP * x.pares + p.pG * x.contribucion + p.pE * x.esfuerzo + p.pL * (x.lider ?? 0))
        / (p.pP + p.pG + p.pE + (x.lider !== null ? p.pL : 0)) : null;
      x.factor = x.puntaje === null ? null : factor(x.puntaje);
      x.notaGrupal = e.nota;
      x.sugerida = x.factor === null || e.nota === null ? null : Math.min(10, e.nota * x.factor);
      x.colorNota = colorNota(p, x.sugerida);
      x.revisar = e.nota === null ? 'Falta un dato del equipo' : x.sugerida === null ? 'Faltan evaluaciones de pares o esfuerzo'
        : x.factor < p.fe ? 'Entrevistar antes de cerrar'
        : Math.abs(x.pares - x.contribucion) >= p.dr ? 'Pares y contribución no coinciden' : '';
    }
  }
  return { corte, equipos, estudiantes };
}

/** Avisos sobre datos mal cargados. */
export function controlar(d) {
  const cod = new Set(d.estudiantes.map(s => s.est)), eqs = new Set(d.proyectos.map(e => e.equipo)), p = d.param, a = [];
  const quien = s => (s.apellido || s.nombre ? [s.apellido, s.nombre].filter(Boolean).join(' ') : s.est);
  const faltan = (lista, campo, donde) => {
    const f = [...new Set(lista.map(x => x[campo]).filter(x => x && !cod.has(x)))];
    if (f.length) a.push(`${donde}: hay códigos que no están en la lista de estudiantes (${f.slice(0, 5).join(', ')}${f.length > 5 ? '…' : ''}).`);
  };
  faltan(d.semanal, 'est', 'Informes'); faltan(d.github, 'est', 'Aportes');
  faltan(d.liderazgo, 'evaluado', 'Liderazgo'); faltan(d.eval360, 'evaluado', 'Evaluación 360');
  const lista = (x, t) => { if (x.length) a.push(`${t}: ${x.slice(0, 6).join(', ')}${x.length > 6 ? '…' : ''}.`); };
  lista(d.estudiantes.filter(s => !eqs.has(s.equipo)).map(quien), 'Estudiantes sin un equipo válido');
  lista(d.proyectos.filter(e => !cod.has(e.lider)).map(e => e.equipo), 'Equipos sin líder');
  lista(d.proyectos.filter(e => !e.repo).map(e => e.equipo), 'Equipos sin repositorio');
  lista(d.estudiantes.filter(s => !s.usuario).map(quien), 'Estudiantes sin usuario de GitHub');
  lista(d.estudiantes.filter(s => !s.apellido || !s.nombre).map(s => s.est), 'Estudiantes sin apellido o nombre');
  lista(d.estudiantes.filter(s => !s.dni).map(quien), 'Estudiantes sin DNI');
  lista(d.estudiantes.filter((s, i) => s.dni && d.estudiantes.findIndex(x => x.dni === s.dni) !== i).map(quien), 'DNI repetido');
  lista(d.estudiantes.filter(s => s.revisar).map(quien), 'Confirmar cuál es el apellido');
  if (Math.abs(p.pP + p.pG + p.pE + p.pL - 1) > 1e-4) a.push('Los cuatro pesos de la nota individual no suman 100 %.');
  if (Math.abs(p.wc + p.wp - 1) > 1e-4) a.push('Los pesos de commits y PR no suman 100 %.');
  return a;
}
