// Arma google/Codigo.txt y google/Panel.html a partir de los mismos módulos de la aplicación. Uso: npm run google
import { readFileSync as leer, writeFileSync as escribir } from 'node:fs';
const raiz = new URL('../', import.meta.url), t = f => leer(new URL(f, raiz), 'utf8');
function modulo(f) {
  const nombres = [];
  let c = t('js/' + f).replace(/^import \{([^}]+)\} from '\.\/([^']+)';$/gm, (_, x, de) => `const {${x.replace(/ as /g, ': ')}} = M['${de}'];`)
    .replace(/^export \{([^}]+)\} from '\.\/([^']+)';$/gm, (_, x, de) => { nombres.push(...x.split(',').map(y => `${y.trim()}: M['${de}'].${y.trim()}`)); return ''; })
    .replace(/^export (async function|function|const) (\w+)/gm, (_, x, n) => { nombres.push(n); return x + ' ' + n; })
    .replace(/^export const LUNES = ('[^']+'), UNIFICADA/gm, 'const LUNES = $1, UNIFICADA');
  if (f === 'tablas.js') nombres.push('UNIFICADA');
  if (/^(import|export) /m.test(c)) throw new Error('Falta convertir ' + f);
  return `M['${f}'] = (() => {\n${c}\nreturn { ${nombres.join(', ')} };\n})();\n`;
}
const cabecera = t('google/servidor.js'), corte = cabecera.indexOf('*/') + 2;
escribir(new URL('google/Codigo.txt', raiz), cabecera.slice(0, corte) + '\n\nconst M = {};\n' + ['motor.js', 'tablas.js', 'unificada.js', 'github.js', 'scrum.js', 'informe.js'].map(modulo).join('\n') + cabecera.slice(corte) + t('google/formularios.js') + t('google/informes.js'));
// El editor de Google puede confundir "//" dentro de un texto con un comentario: se escribe "/\/"
const js = ['motor.js', 'tablas.js', 'xlsx.js', 'datos.js', 'github.js', 'textos.js', 'scrum.js', 'informe.js', 'nube.js', 'demo.js', 'cursos.js', 'app.js'].map(modulo).join('\n').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ [^'"`]*$/gm, '').replace(/:\/\//g, ':/\\/').replace(/<\/script/gi, '<\\/script');
const cuerpo = t('index.html').replace('#/inicio', '#/semana').match(/<body>([\s\S]*)<script/)[1].replace(/src="iconos\/icono\.svg"/, `src="data:image/svg+xml;base64,${Buffer.from(t('iconos/icono.svg')).toString('base64')}"`);
escribir(new URL('google/Panel.html', raiz), `<!DOCTYPE html>\n<html lang="es-AR">\n<head>\n<base target="_top">\n<meta charset="utf-8">\n<style>\n${t('css/app.css')}</style>\n</head>\n<body>${cuerpo}<script>\nconst M = {};\n${js}</script>\n</body>\n</html>\n`);
console.log('Listo');
