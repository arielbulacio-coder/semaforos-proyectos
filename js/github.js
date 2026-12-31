/** Consulta los repositorios. Cuenta commits sin fusiones ni bots y PR integrados que aprobó otra persona. */
const MAX_RAMAS = 30;

export const limpiarRepo = r => String(r || '').trim().replace(/^https?:[/]{2}(www\.)?github\.com[/]/i, '').replace(/^([^/\s]+\/[^/\s]+)\/.*$/, '$1').replace(/(\.git)?\/*$/, '');

async function paginas(ruta, token, seguir) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  let todo = [];
  for (let n = 1; ; n++) {
    let r;
    try {
      r = await fetch('https://api.github.com' + ruta + (ruta.includes('?') ? '&' : '?') + 'per_page=100&page=' + n, { headers, cache: 'no-store' });
    } catch { throw new Error('No hay conexión con GitHub'); }
    if (r.status === 409) return [];
    if (r.status === 401) throw new Error('GitHub no aceptó la clave');
    if (r.status === 404) throw new Error('El repositorio no existe o es privado');
    if (r.status === 403 || r.status === 429) throw Object.assign(new Error('GitHub limitó las consultas. Probá más tarde o usá una clave de solo lectura'), { cortar: true });
    if (!r.ok) throw new Error('GitHub respondió con el error ' + r.status);
    const d = await r.json();
    todo = todo.concat(seguir ? d.filter(seguir) : d);
    if (d.length < 100 || (seguir && !seguir(d[d.length - 1]))) return todo;
  }
}

export async function contar(repo, desde, hasta, token) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('El repositorio debe escribirse como usuario/repositorio');
  const base = '/repos/' + repo, vistos = new Set(), commits = {}, pr = {};
  const ramas = await paginas(base + '/branches', token);
  if (ramas.length > MAX_RAMAS) throw new Error(`Tiene más de ${MAX_RAMAS} ramas: hay que contarlo a mano`);
  for (const b of ramas) {
    const lista = await paginas(`${base}/commits?sha=${encodeURIComponent(b.name)}&since=${desde.toISOString()}&until=${new Date(hasta - 1000).toISOString()}`, token);
    for (const x of lista) {
      if (vistos.has(x.sha) || x.parents.length > 1 || x.author?.type === 'Bot') continue;
      vistos.add(x.sha);
      const u = (x.author?.login || x.commit.author?.email || 'desconocido').toLowerCase();
      commits[u] = (commits[u] || 0) + 1;
    }
  }
  for (const x of await paginas(base + '/pulls?state=closed&sort=updated&direction=desc', token, y => new Date(y.updated_at) >= desde)) {
    if (!x.merged_at || !x.user || x.user.type === 'Bot') continue;
    const m = new Date(x.merged_at);
    if (m < desde || m >= hasta) continue;
    const autor = x.user.login.toLowerCase();
    const rev = await paginas(`${base}/pulls/${x.number}/reviews`, token);
    if (rev.some(r => r.state === 'APPROVED' && r.user && r.user.type !== 'Bot' && r.user.login.toLowerCase() !== autor)) pr[autor] = (pr[autor] || 0) + 1;
  }
  return { commits, pr };
}
