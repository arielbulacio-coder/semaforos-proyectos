/** Lector mínimo de .xlsx, sin bibliotecas. Devuelve { NombreDePestaña: [[celda, …], …] }. */
const texto = b => new TextDecoder().decode(b);

async function inflar(b) {
  const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

function indice(buf) {
  const v = new DataView(buf);
  let i = buf.byteLength - 22;
  while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error('El archivo no es una planilla .xlsx');
  const n = v.getUint16(i + 10, true), m = new Map();
  let p = v.getUint32(i + 16, true);
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('El archivo está dañado');
    const largo = v.getUint16(p + 28, true);
    m.set(texto(new Uint8Array(buf, p + 46, largo)), {
      metodo: v.getUint16(p + 10, true), tam: v.getUint32(p + 20, true), pos: v.getUint32(p + 42, true),
    });
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async nombre => {
    const e = m.get(nombre);
    if (!e) return null;
    const ini = e.pos + 30 + v.getUint16(e.pos + 26, true) + v.getUint16(e.pos + 28, true);
    const b = new Uint8Array(buf, ini, e.tam);
    return new DOMParser().parseFromString(texto(e.metodo ? await inflar(b) : b), 'application/xml');
  };
}

const todos = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const columna = r => [...r.replace(/\d/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function leerXlsx(buf, pestanas) {
  const abrir = indice(buf), libro = await abrir('xl/workbook.xml');
  if (!libro) throw new Error('El archivo no es una planilla .xlsx');
  const rels = {};
  for (const r of todos(await abrir('xl/_rels/workbook.xml.rels'), 'Relationship')) rels[r.getAttribute('Id')] = r.getAttribute('Target');
  const ss = await abrir('xl/sharedStrings.xml');
  const cad = ss ? todos(ss, 'si').map(s => todos(s, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [];
  const res = {};
  for (const h of todos(libro, 'sheet')) {
    const nombre = h.getAttribute('name');
    if (!pestanas.includes(nombre)) continue;
    const id = h.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const destino = rels[id], x = await abrir(destino.startsWith('/') ? destino.slice(1) : 'xl/' + destino);
    res[nombre] = todos(x, 'row').map(f => {
      const fila = [];
      for (const c of todos(f, 'c')) {
        const t = c.getAttribute('t'), v = todos(c, 'v')[0], ref = c.getAttribute('r');
        let val = '';
        if (t === 'inlineStr') val = todos(c, 't').map(y => y.textContent).join('');
        else if (v) val = t === 's' ? cad[+v.textContent] : t === 'str' || t === 'e' ? v.textContent : t === 'b' ? v.textContent === '1' : Number(v.textContent);
        fila[ref ? columna(ref) : fila.length] = val;
      }
      return Array.from(fila, y => (y === undefined ? '' : y));
    });
  }
  return res;
}
