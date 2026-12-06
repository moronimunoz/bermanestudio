/* Arregla las rutas de fotos y videos de las obras y novedades para que Pages CMS las reconozca.
   Pasa "casa-m/01.jpg" a "/img/obras/casa-m/01.jpg" (así las guarda el panel). El sitio acepta las dos formas,
   así que no cambia nada de lo que se ve publicado. Se puede correr las veces que haga falta.
   Uso:  node normalizar-rutas.js   (desde la carpeta del proyecto) */
const fs = require('fs'), path = require('path');
const cabe = (v, pref) => (typeof v === 'string' && v && !v.startsWith('/') ? pref + v : v);
let archivos = 0;
for (const [carpeta, img] of [['obras', '/img/obras/'], ['novedades', '/img/novedades/']]) {
  const dir = path.join(__dirname, 'content', carpeta);
  if (!fs.existsSync(dir)) continue;
  for (const nombre of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const file = path.join(dir, nombre);
    const original = fs.readFileSync(file, 'utf8');
    const d = JSON.parse(original);
    ['miniatura', 'portada'].forEach(k => { if (d[k]) d[k] = cabe(d[k], img); });
    if (Array.isArray(d.fotos)) d.fotos = d.fotos.map(v => cabe(v, img));
    (d.videos || []).forEach(v => {
      if (v.archivo) v.archivo = cabe(v.archivo, '/video/');
      if (v.poster) v.poster = cabe(v.poster, img);
    });
    const nuevo = JSON.stringify(d, null, 2);
    if (nuevo !== original.trim()) { fs.writeFileSync(file, nuevo); archivos++; }
  }
}
console.log(archivos ? `Listo: se corrigieron ${archivos} archivos.` : 'Todo estaba bien: no hubo que cambiar nada.');
