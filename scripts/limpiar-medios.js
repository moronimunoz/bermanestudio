#!/usr/bin/env node
/* Busca fotos y videos que NINGUNA obra, novedad ni página usa (por ejemplo, fotos que se subieron al panel, se
   sacaron de la obra y quedaron guardadas en la carpeta). No cambian nada de lo que ve el visitante: solo ocupan lugar
   en el repositorio y hacen más lenta cada publicación.

   Uso (desde la carpeta del proyecto):
     node scripts/limpiar-medios.js            -> solo MUESTRA lo que sobra (no borra nada)
     node scripts/limpiar-medios.js --lista    -> además imprime cada archivo
     node scripts/limpiar-medios.js --aplicar  -> BORRA lo que sobra (queda en el historial de Git: se puede recuperar)
     Con --sin-videos no se tocan los videos (por si alguno falta vincular a su obra): solo fotos.

   Qué mira: docs/img/obras, docs/img/novedades y docs/video. No toca el resto (logos, fondos, marcas, favicon, og),
   ni la carpeta "_sin-asignar" (fotos por ordenar). Una foto cuenta como "usada" si su ruta aparece en cualquier
   archivo de content/ o en el código (HTML, JS, CSS, build.js, scripts). Las versiones -sm.webp / -lg.webp
   siguen a su foto original. Después de --aplicar conviene correr  node build.js  y mirar que no haya avisos. */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const aplicar = process.argv.includes('--aplicar');
const lista = process.argv.includes('--lista');
const sinVideos = process.argv.includes('--sin-videos');
const EXT = sinVideos ? /\.(jpe?g|png|webp)$/i : /\.(jpe?g|png|webp|mp4|webm)$/i;
const CARPETAS = ['docs/img/obras', 'docs/img/novedades', 'docs/video'];
const IGNORAR = ['_sin-asignar'];

const norm = p => path.posix.normalize(p.replace(/\\/g, '/'));
const caminar = (dir, salida = []) => {
  if (!fs.existsSync(dir)) return salida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) { if (!IGNORAR.includes(e.name)) caminar(ruta, salida); }
    else salida.push(ruta);
  }
  return salida;
};
// "obras/x/00-sm.webp", "obras/x/00.jpg" y "obras/x/00.png" comparten la misma base: obras/x/00
const base = p => norm(p).replace(/-(sm|lg)\.webp$/i, '').replace(/\.[a-z0-9]+$/i, '');

/* ---------- 1) Todo lo que el contenido y el código citan ---------- */
const citados = new Set();
const cadenas = [];
const recorrer = x => {
  if (typeof x === 'string') cadenas.push(x);
  else if (Array.isArray(x)) x.forEach(recorrer);
  else if (x && typeof x === 'object') Object.values(x).forEach(recorrer);
};
caminar(path.join(RAIZ, 'content')).filter(f => f.endsWith('.json')).forEach(f => {
  try { recorrer(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { console.error('JSON ilegible (se ignora): ' + f); }
});
// El contenido guarda rutas relativas a la carpeta de fotos o de videos: se prueban todas las posibilidades
const PREFIJOS = ['', 'docs/', 'docs/img/', 'docs/img/obras/', 'docs/img/novedades/', 'docs/video/', 'docs/video/obras/', 'docs/video/novedades/'];
cadenas.forEach(c => { const limpio = c.trim().replace(/^\/+/, ''); if (limpio) PREFIJOS.forEach(pre => citados.add(base(pre + limpio))); });

// Rutas escritas a mano en el código (las páginas generadas y los *-data.js no cuentan: se arman desde content/)
const codigo = [];
['docs', 'docs/js', 'docs/css', 'scripts', '.'].forEach(d => {
  const dir = path.join(RAIZ, d);
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile()).forEach(e => {
    if (!/\.(html|js|css)$/.test(e.name) || /^(obra|novedad)-.+\.html$/.test(e.name) || /-data\.js$/.test(e.name)) return;
    if (d === '.' && !['build.js', 'optimizar-imagenes.js', 'organizar-fotos.js'].includes(e.name)) return;
    codigo.push(fs.readFileSync(path.join(dir, e.name), 'utf8'));
  });
});
const patron = /(?:img|video)\/[\w\-./%]+\.(?:jpe?g|png|webp|mp4|webm)/g;
for (const m of codigo.join('\n').matchAll(patron)) citados.add(base('docs/' + m[0]));

/* ---------- 2) Qué archivos no están citados ---------- */
const sobran = [];
CARPETAS.forEach(c => caminar(path.join(RAIZ, c)).filter(f => EXT.test(f)).forEach(f => {
  const rel = norm(path.relative(RAIZ, f));
  if (!citados.has(base(rel))) sobran.push({ rel, bytes: fs.statSync(f).size });
}));

const mb = b => (b / 1e6).toFixed(1) + ' MB';
const total = sobran.reduce((s, a) => s + a.bytes, 0);
const porCarpeta = {};
sobran.forEach(a => { const k = path.posix.dirname(a.rel).replace('docs/', ''); (porCarpeta[k] = porCarpeta[k] || { n: 0, b: 0 }); porCarpeta[k].n++; porCarpeta[k].b += a.bytes; });

console.log(`Archivos sin uso: ${sobran.length} (${mb(total)})`);
Object.entries(porCarpeta).sort((a, b) => b[1].b - a[1].b).slice(0, 12)
  .forEach(([k, v]) => console.log(`  ${k.padEnd(40)} ${String(v.n).padStart(4)} archivos  ${mb(v.b)}`));
if (lista) sobran.sort((a, b) => a.rel.localeCompare(b.rel)).forEach(a => console.log('  ' + a.rel));

if (!aplicar) {
  if (sobran.length) console.log('\nNo se borró nada. Para borrarlos: node scripts/limpiar-medios.js --aplicar');
  process.exit(0);
}
sobran.forEach(a => fs.unlinkSync(path.join(RAIZ, a.rel)));
// carpetas que quedaron vacías
CARPETAS.forEach(c => {
  const vaciar = dir => {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).forEach(e => vaciar(path.join(dir, e.name)));
    if (dir !== path.join(RAIZ, c) && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
  };
  vaciar(path.join(RAIZ, c));
});
console.log(`\nBorrados ${sobran.length} archivos (${mb(total)}). Ahora corré  node build.js  y revisá que no haya avisos.`);
