#!/usr/bin/env node
/* Lista las obras que están en borrador (no se ven en el sitio) y qué le falta a cada una para poder publicarla.
   No cambia ninguna obra: solo lee content/obras/*.json.

   Uso (desde la carpeta del proyecto):
     node scripts/listar-borradores.js             -> muestra la lista en pantalla
     node scripts/listar-borradores.js --guardar   -> la guarda en BORRADORES-PENDIENTES.md

   Qué se considera "falta":
     - Fotos reales: la obra solo tiene el cartel "Publicación en obra" (carpeta img/obras/provisorio/) o no tiene fotos.
     - Descripción: el texto largo de la ficha está vacío.
     - Dirección para el mapa: sin ella el pin queda en el centro de la ciudad (no en la obra).
     - Comitente: quién encargó la obra.
   El resumen para Google y la foto de portada son opcionales y no se piden. */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DIR = path.join(RAIZ, 'content/obras');
const guardar = process.argv.includes('--guardar');

const obras = fs.readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => {
  const o = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  return { id: f.replace(/\.json$/, ''), ...o };
});
const borradores = obras.filter(o => o.publicada === false);
const vacio = v => v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
const fotosReales = o => (o.fotos || []).filter(f => !/(^|\/)provisorio\//.test(f)).length;

const FALTAS = [
  ['fotos', 'fotos reales', o => fotosReales(o) === 0],
  ['descripcion', 'descripción', o => vacio(o.descripcion)],
  ['mapa', 'dirección para el mapa', o => vacio(o.mapa)],
  ['comitente', 'comitente', o => vacio(o.comitente)]
];
const filas = borradores.map(o => ({ o, faltas: FALTAS.filter(([, , falta]) => falta(o)).map(([clave, texto]) => ({ clave, texto })) }))
  .sort((a, b) => a.faltas.length - b.faltas.length || (a.o.orden || 0) - (b.o.orden || 0) || a.o.nombre.localeCompare(b.o.nombre, 'es'));

const celda = t => String(t || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const cuenta = clave => filas.filter(f => f.faltas.some(x => x.clave === clave)).length;
const terminadas = obras.filter(o => o.estado === 'terminado').length;
const terminadasVisibles = obras.filter(o => o.publicada !== false && o.estado === 'terminado').length;

const md = [];
md.push('# Obras en borrador: qué falta para publicarlas');
md.push('');
md.push('Lista generada con `node scripts/listar-borradores.js --guardar`. Se puede volver a generar cuando se quiera: no se actualiza sola.');
md.push('');
md.push(`- Obras en el catálogo: **${obras.length}**. Publicadas (se ven en el sitio): **${obras.length - borradores.length}**. En borrador: **${borradores.length}**.`);
md.push(`- Obras terminadas: **${terminadas}** en el catálogo completo, de las cuales **${terminadasVisibles}** están publicadas. (La cifra "Obras ejecutadas" de Nosotros se edita a mano en \`content/empresa/cifras.json\`.)`);
md.push('');
md.push('## Resumen de lo que falta');
md.push('');
md.push('| Falta | Obras |');
md.push('|---|---|');
FALTAS.forEach(([clave, texto]) => md.push(`| ${texto[0].toUpperCase() + texto.slice(1)} | ${cuenta(clave)} de ${borradores.length} |`));
md.push('');
md.push('Las fotos son lo principal: sin fotos reales la obra no conviene publicarla (se vería el cartel "Publicación en obra").');
md.push('');
md.push('## Cómo publicar una obra del borrador');
md.push('');
md.push('1. En el panel (Pages CMS), abrí la obra desde la colección **Obras**.');
md.push('2. Subí las fotos reales a **Galería de fotos** y sacá el cartel "Publicación en obra".');
md.push('3. Completá lo que falte de la lista de abajo (descripción, dirección para el mapa).');
md.push('4. Activá **Publicada en el sitio** y guardá.');
md.push('5. En GitHub: *Actions > Generar páginas > Run workflow*. En 2 a 4 minutos la obra aparece en el sitio (Ctrl+F5 para verla).');
md.push('');
md.push('## Lista (primero las que están más cerca de estar listas)');
md.push('');
md.push('| Obra | Categoría | Ubicación | Falta |');
md.push('|---|---|---|---|');
filas.forEach(({ o, faltas }) => md.push(`| ${celda(o.nombre)} | ${celda(o.categoria)} | ${celda(o.ubicacion).replace(/\.$/, '')} | ${faltas.length ? faltas.map(f => f.texto).join(', ') : 'Nada: se puede publicar'} |`));
md.push('');

const salida = md.join('\n');
if (guardar) {
  fs.writeFileSync(path.join(RAIZ, 'BORRADORES-PENDIENTES.md'), salida);
  console.log(`Guardado BORRADORES-PENDIENTES.md (${borradores.length} obras en borrador).`);
} else {
  console.log(salida);
}
