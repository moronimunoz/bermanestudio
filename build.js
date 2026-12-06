#!/usr/bin/env node
/* =========================================================
   build.js - genera una página estática por cada obra y novedad
   Uso (desde la raíz del repositorio, al lado de la carpeta docs):   node build.js

   Qué hace:
   - Lee los datos de content/ (obras, novedades y cifras: se editan desde el panel Pages CMS).
   - Regenera docs/js/obras-data.js y docs/js/novedades-data.js, que el sitio carga como siempre
     (ya NO se editan a mano) y actualiza las cifras de docs/estudio.html.
   - Rellena los textos de las páginas Estudio y Contacto desde content/paginas/ (panel: "Página · Estudio" y "Página · Contacto").
   - Las obras/novedades con publicada:false (borradores) no salen en el sitio.
   - Copia docs/obra.html y docs/novedad.html como plantilla y crea:
       docs/obra-<id>.html       docs/novedad-<id>.html
     cada una con su <title>, descripción, canonical, Open Graph (WhatsApp, LinkedIn, Facebook)
     y datos estructurados. El contenido sigue dibujándose con obra.js / novedad.js.
   - Calcula la ubicación de cada obra para el mapa (scripts/ubicaciones.js) y las obras relacionadas de cada ficha.
   - Actualiza en docs/index.html las cifras, el rango de años y la línea de tiempo (content/empresa/),
     la sección "Proyecto destacado" (content/inicio/proyecto-destacado.json) y el orden de las
     secciones del inicio (content/inicio/secciones.json).
   - Crea docs/sitemap.xml y docs/robots.txt.
   Los archivos generados empiezan con "obra-" y "novedad-": se borran y se rehacen en cada corrida.
   ========================================================= */
const fs = require('fs');
const path = require('path');
const { cargarPagina, cargarObras, cargarNovedades, cargarCifras, cargarTrayectoria, cargarProyectoDestacado, cargarSeccionesInicio } = require('./scripts/contenido');
const { resolverCoordenadas } = require('./scripts/ubicaciones');

/* ---------- CONFIGURACIÓN ---------- */
// Datos del sitio: config/sitio.json (dirección pública y datos de la empresa para buscadores)
const CONFIG = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'config/sitio.json'), 'utf8')); } catch { return {}; } })();
// Dirección pública del sitio, SIN barra final. Orden de prioridad:
//   1. la variable SITE_URL (para una prueba puntual:  SITE_URL=https://ejemplo.com node build.js)
//   2. "url" de config/sitio.json (cuando conecten bermanestudio.com.ar, se completa ahí y listo)
//   3. la de GitHub Pages del propio repositorio (dentro de GitHub Actions se arma sola)
const SITE_GITHUB = process.env.GITHUB_REPOSITORY
  ? `https://${process.env.GITHUB_REPOSITORY.split('/')[0].toLowerCase()}.github.io/${process.env.GITHUB_REPOSITORY.split('/')[1]}`
  : 'https://ejemplo.github.io/estudio-berman';
const SITE = (process.env.SITE_URL || CONFIG.url || SITE_GITHUB).replace(/\/+$/, '');
const DOCS = path.join(__dirname, process.env.DOCS_DIR || 'docs');
const EMPRESA = 'Estudio Berman';
const IMAGEN_POR_DEFECTO = 'img/logo-rectangular.png';   // si una obra/novedad no tiene foto
const PAGINAS_FIJAS = ['index.html', 'obras.html', 'novedades.html', 'estudio.html', 'contacto.html'];

/* ---------- Utilidades ---------- */
const leer = f => fs.readFileSync(path.join(DOCS, f), 'utf8');

const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const limpiar = t => String(t).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const recortar = (t, n = 155) => t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '') + '…';
const urlAbs = ruta => /^https?:\/\//.test(ruta) ? ruta : `${SITE}/${ruta.split('/').map(encodeURIComponent).join('/')}`;
const fechaLarga = f => new Date(f + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const idValido = id => /^[A-Za-z0-9_-]+$/.test(id);

const sinTildes = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ciudadDe = o => sinTildes(String(o.ubicacion || '').split(/\s*·\s*/)[0]);

// Obras parecidas a "o": misma categoría (4 puntos), misma ciudad (2) y mismo tipo (1). Si empatan, van primero
// las que siguen a "o" en el listado, así cada ficha muestra obras distintas. Siempre devuelve "n" obras (si hay tantas).
function relacionadas(o, todas, n = 3) {
  const pos = todas.findIndex(x => x.id === o.id);
  return todas.map((x, i) => ({ x, distancia: (i - pos + todas.length) % todas.length }))
    .filter(({ x }) => x.id !== o.id)
    .map(r => ({ ...r, puntos: (sinTildes(r.x.categoria) === sinTildes(o.categoria) ? 4 : 0) + (ciudadDe(r.x) && ciudadDe(r.x) === ciudadDe(o) ? 2 : 0) + (r.x.tipo === o.tipo ? 1 : 0) }))
    .sort((a, b) => b.puntos - a.puntos || a.distancia - b.distancia)
    .slice(0, n).map(r => r.x);
}

// Reemplaza lo que hay entre <!-- nombre:inicio --> y <!-- nombre:fin --> (marcas que están en el HTML)
function entreMarcas(html, nombre, contenido, archivo, avisos) {
  const re = new RegExp(`(<!--\\s*${nombre}:inicio\\s*-->)[\\s\\S]*?(<!--\\s*${nombre}:fin\\s*-->)`);
  if (!re.test(html)) { avisos.push(`${archivo} no tiene las marcas <!-- ${nombre}:inicio --> y <!-- ${nombre}:fin -->: no se actualizó esa parte.`); return html; }
  return html.replace(re, (m, a, b) => a + contenido + b);
}

// Solo se aceptan enlaces http(s), mailto:, tel: o rutas del propio sitio (nada de "javascript:")
const enlaceSeguro = u => { const s = String(u || '').trim(); return !s || /^(https?:|mailto:|tel:)/i.test(s) || !/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : ''; };
// Ruta pública que escribe el panel ("/img/destacado/foto.jpg") -> ruta del sitio ("img/destacado/foto.jpg")
const rutaSitio = r => String(r || '').trim().replace(/^\/+/, '');

// Sección "Proyecto destacado": mismo marcado que "Nosotros" (foto a la izquierda, texto con botón y un panel a la derecha)
function htmlProyecto(p) {
  const existeArchivo = r => fs.existsSync(path.join(DOCS, r));
  const parrafos = p.texto.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).map(t => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('\n        ');
  const enlace = enlaceSeguro(p.boton_enlace);
  const nueva = p.boton_nueva_pestana && /^https?:/i.test(enlace) ? ' target="_blank" rel="noopener noreferrer"' : '';

  // Foto: si existen las versiones livianas (-sm / -lg) se usan; si no, la original
  const foto = rutaSitio(p.imagen);
  let img = '';
  if (foto) {
    const sm = foto.replace(/\.(jpe?g|png|webp)$/i, '-sm.webp'), lg = foto.replace(/\.(jpe?g|png|webp)$/i, '-lg.webp');
    const etiqueta = `<img src="${esc(foto)}" alt="${esc(p.imagen_alt || p.titulo)}" loading="lazy" decoding="async">`;
    img = (existeArchivo(sm) && existeArchivo(lg))
      ? `<picture>\n          <source type="image/webp" srcset="${esc(sm)} 640w, ${esc(lg)} 1600w" sizes="100vw">\n          ${etiqueta}\n        </picture>`
      : etiqueta;
    // La foto también lleva al enlace, pero no se repite como parada del teclado ni del lector de pantalla
    if (enlace) img = `<a href="${esc(enlace)}"${nueva} tabindex="-1" aria-hidden="true">\n          ${img}\n        </a>`;
  }

  const logos = p.logos.map(l => {
    const tag = `<img src="${esc(rutaSitio(l.imagen))}" alt="${esc(l.nombre)}" loading="lazy" decoding="async">`;
    const url = enlaceSeguro(l.enlace);
    return `<li>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(l.nombre)}">${tag}</a>` : tag}</li>`;
  });

  return `
    <section class="nosotros nosotros--proyecto${logos.length ? '' : ' nosotros--sin-panel'}" id="proyecto-destacado"${p.titulo ? ' aria-labelledby="proyecto-titulo"' : ''}>
      <div class="nosotros-img">
        ${img}
      </div>

      <div class="nosotros-texto reveal">
        ${p.rotulo ? `<p class="rotulo">${esc(p.rotulo)}</p>` : ''}
        ${p.titulo ? `<h2 id="proyecto-titulo">${esc(p.titulo)}</h2>` : ''}
        ${parrafos}
        ${enlace && p.boton_texto ? `<a href="${esc(enlace)}" class="btn btn--borde"${nueva} data-evento="Proyecto destacado: ${esc(p.titulo)}">${esc(p.boton_texto)} <svg class="icon">
            <use href="#i-flecha" />
          </svg></a>` : ''}
      </div>
${logos.length ? `
      <div class="datos datos--logos reveal">
        <p class="rotulo">Lo desarrollan</p>
        <ul class="logos-lista">
          ${logos.join('\n          ')}
        </ul>
      </div>
` : ''}    </section>
    `;
}

// Orden y visibilidad de las secciones del inicio. Cada sección está rodeada en index.html por
// <!-- SECCION-nombre:inicio --> ... <!-- SECCION-nombre:fin -->, todas dentro de <!-- SECCIONES:inicio/fin -->.
// config = [{ seccion, mostrar }] (content/inicio/secciones.json): el orden de la lista es el orden en la página.
// Una sección con mostrar:false queda en el HTML pero oculta (atributo hidden), así no se pierde.
function ordenarSecciones(html, config, archivo, avisos) {
  const regionRe = /(<!--\s*SECCIONES:inicio\s*-->)([\s\S]*?)(<!--\s*SECCIONES:fin\s*-->)/;
  const region = html.match(regionRe);
  if (!region) { avisos.push(`${archivo} no tiene las marcas <!-- SECCIONES:inicio --> y <!-- SECCIONES:fin -->: no se ordenaron las secciones.`); return html; }

  const bloques = new Map();
  const bloqueRe = /<!--\s*SECCION-([a-z0-9]+):inicio\s*-->[\s\S]*?<!--\s*SECCION-\1:fin\s*-->/g;
  let m; while ((m = bloqueRe.exec(region[2]))) bloques.set(m[1], m[0]);

  const orden = [], mostrar = new Map();
  config.forEach(s => {
    if (!bloques.has(s.seccion)) { avisos.push(`secciones.json menciona "${s.seccion}", que no existe en el inicio. Se ignora.`); return; }
    if (orden.includes(s.seccion)) return;                    // repetida: vale la primera
    orden.push(s.seccion); mostrar.set(s.seccion, s.mostrar);
  });
  [...bloques.keys()].filter(k => !orden.includes(k)).forEach(k => { orden.push(k); mostrar.set(k, true); });   // las que falten, al final

  const marcar = (bloque, oculta) => bloque.replace(/<section\b([^>]*)>/, (_, attrs) =>
    `<section${attrs.replace(/\s+hidden(?:="[^"]*")?(?=\s|$)/g, '')}${oculta ? ' hidden' : ''}>`);
  const contenido = orden.map(k => marcar(bloques.get(k), !mostrar.get(k))).join('\n\n    ');
  return html.replace(regionRe, (_, a, __, z) => `${a}\n    ${contenido}\n\n    ${z}`);
}

// Foto para compartir: la versión de 1200 x 630 (img/og/..., la crea optimizar-imagenes.js) si existe; si no, la original
const fotoParaCompartir = ruta => {
  const og = 'img/og/' + ruta.replace(/^img\//, '').replace(/\.(jpe?g|png|webp)$/i, '.jpg');
  return /^img\/(obras|novedades)\//.test(ruta) && fs.existsSync(path.join(DOCS, og)) ? og : ruta;
};

/* ---------- Genera una página a partir de la plantilla ---------- */
function crearPagina(plantilla, p) {
  const url = `${SITE}/${p.archivo}`;
  const cabeza = `
    <meta name="description" content="${esc(p.descripcion)}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="${p.og}">
    <meta property="og:site_name" content="${EMPRESA}">
    <meta property="og:locale" content="es_AR">
    <meta property="og:title" content="${esc(p.titulo)}">
    <meta property="og:description" content="${esc(p.descripcion)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${esc(urlAbs(p.imagen))}">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">${JSON.stringify(p.jsonld).replace(/</g, '\\u003c')}</script>
  `;
  return plantilla
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(p.titulo)} | ${EMPRESA}</title>`)
    .replace(/\s*<meta name="description"[^>]*>/g, '')
    .replace(/\s*<link rel="canonical"[^>]*>/g, '')
    .replace('</head>', () => cabeza + '</head>')
    .replace(/<body([^>]*)>/, (m, attrs) => `<body${attrs} data-id="${esc(p.id)}">`)
    // Contenido mínimo para buscadores y para quien no tenga JS; el script lo reemplaza al cargar
    .replace(/<main id="detalle">[\s\S]*?<\/main>/, () => `<main id="detalle">${p.respaldo}</main>`);
}

const migas = items => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, ruta], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}/${ruta}` }))
});

/* ---------- Proceso ---------- */
const OBRAS = cargarObras();          // solo las publicadas, ordenadas
const NOVEDADES = cargarNovedades();  // solo las publicadas
const avisos = [];

// Datos para las fichas y el mapa: ubicación de cada obra y obras relacionadas (ver arriba)
const UBICACIONES = resolverCoordenadas(OBRAS, { avisos });
OBRAS.forEach(o => {
  const u = UBICACIONES[o.id];
  if (u) {
    o.coords = u.coords; if (u.aprox) o.aprox = true;
    // Ubicaciones extra ya resueltas: el mapa de obras.html dibuja un pin por cada una (la ficha usa solo "mapa")
    if (u.extras) o.puntos_extra = u.extras.map(e => ({ coords: e.coords, ...(e.aprox ? { aprox: true } : {}), ...(e.nombre ? { nombre: e.nombre } : {}) }));
  }
  delete o.ubicaciones_extra;   // el sitio solo necesita los puntos ya resueltos
  o.relacionadas = relacionadas(o, OBRAS).map(r => r.id);
});

// Archivos de datos que lee el sitio (generados: no editar a mano)
const generado = (dir) => `/* ARCHIVO GENERADO por build.js a partir de content/${dir}/ - NO EDITAR A MANO (se pisa en cada corrida).\n   Para cambiar datos usá el panel de Pages CMS. */\n`;
fs.writeFileSync(path.join(DOCS, 'js/obras-data.js'), generado('obras') + 'const OBRAS = ' + JSON.stringify(OBRAS, null, 2) + ';\n');
fs.writeFileSync(path.join(DOCS, 'js/novedades-data.js'), generado('novedades') + 'const NOVEDADES = ' + JSON.stringify(NOVEDADES, null, 2) + ';\n');

// Cifras y línea de tiempo: la misma fuente (content/empresa/) alimenta "Nosotros" y el inicio
const CIFRAS = cargarCifras();
const HITOS = cargarTrayectoria();
const ICONOS_INICIO = ['calendario', 'escudo', 'edificio', 'casa'];   // íconos de las cifras que se muestran en el inicio, en orden
const aniosCifra = CIFRAS.find(c => /a[ñn]os/i.test(c.etiqueta));      // "Más de 20 años" en textos y descripciones

// "Nosotros": se reescriben los <li> con el mismo marcado de siempre
if (CIFRAS.length && fs.existsSync(path.join(DOCS, 'estudio.html'))) {
  const li = CIFRAS.map(c => `        <li class="reveal"><b>+<span class="num" data-valor="${c.valor}">${c.valor}</span></b><span>${esc(c.etiqueta)}</span></li>`).join('\n');
  let html = leer('estudio.html')
    .replace(/<!-- ESTUDIO EN CIFRAS[^>]*-->/, '<!-- ESTUDIO EN CIFRAS (generado por build.js desde content/empresa/cifras.json: se edita desde el panel) -->')
    .replace(/(<ul class="cifras-lista">\n)[\s\S]*?(\n      <\/ul>)/, (m, a, b) => a + li + b);
  if (aniosCifra) html = html.replace(/([Mm]ás de )\d+( años)/g, `$1${aniosCifra.valor}$2`);
  fs.writeFileSync(path.join(DOCS, 'estudio.html'), html);
}

// Inicio: cifras marcadas "Mostrar en el inicio", texto "Más de N años" y línea de tiempo
if (fs.existsSync(path.join(DOCS, 'index.html'))) {
  let html = leer('index.html');
  const enInicio = CIFRAS.filter(c => c.inicio);
  if (enInicio.length) {
    const li = enInicio.map((c, i) => `\n        <li><svg class="icon icon--lg"><use href="#i-${ICONOS_INICIO[i] || 'escudo'}"/></svg><span><strong>+${c.valor.toLocaleString('es-AR')}</strong> ${esc(c.etiqueta)}</span></li>`).join('') + '\n        ';
    html = entreMarcas(html, 'CIFRAS-INICIO', li, 'index.html', avisos);
  }
  if (aniosCifra) html = html.replace(/([Mm]ás de )\d+( años)/g, `$1${aniosCifra.valor}$2`);
  if (HITOS.length) {
    const li = HITOS.map(h => `\n        <li><b>${h.anio}</b><span>${esc(h.texto)}</span></li>`).join('') + '\n      ';
    html = entreMarcas(html, 'HITOS', li, 'index.html', avisos);
    html = entreMarcas(html, 'RANGO', `${HITOS[0].anio} – ${HITOS[HITOS.length - 1].anio}`, 'index.html', avisos);
    html = entreMarcas(html, 'FUNDACION', String(HITOS[0].anio), 'index.html', avisos);
  }
  // Proyecto destacado y orden de las secciones (panel: "Inicio · Proyecto destacado" e "Inicio · Orden de las secciones")
  const PROYECTO = cargarProyectoDestacado();
  if (PROYECTO) {
    html = entreMarcas(html, 'PROYECTO', htmlProyecto(PROYECTO), 'index.html', avisos);
    [PROYECTO.imagen, ...PROYECTO.logos.map(l => l.imagen)].filter(Boolean).map(rutaSitio)
      .filter(r => !fs.existsSync(path.join(DOCS, r))).forEach(r => avisos.push(`El proyecto destacado usa una imagen que no existe: ${r}`));
  }
  const SECCIONES = cargarSeccionesInicio();
  if (SECCIONES) html = ordenarSecciones(html, SECCIONES, 'index.html', avisos);
  fs.writeFileSync(path.join(DOCS, 'index.html'), html);
}

/* ---------- Textos de las páginas Estudio y Contacto ----------
   Salen de content/paginas/estudio.json y contacto.json (panel: "Página · Estudio" y "Página · Contacto").
   Se reescribe lo que hay entre las marcas <!-- HERO:inicio --> ... <!-- HERO:fin --> (y DESCRIPCION, TARJETAS,
   FORM-TITULO, FORM-IMG, FORM-TEXTO, FORM-BOTON) de docs/estudio.html y docs/contacto.html: no las borres.
   Debe correr ANTES del bloque de SEO: de acá salen el <title> y la descripción que se usan al compartir. */
const ETIQUETAS_OK = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'a', 'ul', 'ol', 'li']);
// Del texto con formato del panel solo se dejan etiquetas simples (párrafos, negrita, listas, enlaces seguros)
function htmlSeguro(t) {
  return String(t == null ? '' : t)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*(script|style|iframe|object|embed)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (m, cierre, tag, attrs) => {
      tag = tag.toLowerCase();
      if (!ETIQUETAS_OK.has(tag)) return '';
      if (cierre) return `</${tag}>`;
      if (tag === 'br') return '<br>';
      if (tag === 'a') {
        const h = (attrs.match(/href\s*=\s*"([^"]*)"/i) || attrs.match(/href\s*=\s*'([^']*)'/i) || [])[1];
        const u = enlaceSeguro(h ? h.replace(/&amp;/g, '&') : '');
        return u ? `<a href="${esc(u)}"${/^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : ''}>` : '<a>';
      }
      return `<${tag}>`;
    }).trim();
}
const cuerpoHtml = v => { const s = htmlSeguro(v); return !s ? '' : /<p[\s>]/i.test(s) ? s : `<p>${s}</p>`; };
const txt = v => esc(String(v == null ? '' : v).replace(/\s+/g, ' ').trim());
const sinAnios = html => aniosCifra ? html.replace(/([Mm]ás de )\d+( años)/g, `$1${aniosCifra.valor}$2`) : html;
// Foto de una página: ruta dentro de docs/ (el panel la guarda como "/img/paginas/foto.jpg"). Si no existe, se usa la de siempre.
function fotoPagina(v, porDefecto, archivo) {
  const r = String(v || '').trim().replace(/^\/+/, '');
  if (!r) return porDefecto;
  if (!/^[\w\-./ ]+$/.test(r) || r.includes('..') || !fs.existsSync(path.join(DOCS, r))) {
    avisos.push(`${archivo}: la imagen "${v}" no existe o tiene un nombre no válido; se usa la de siempre.`);
    return porDefecto;
  }
  return encodeURI(r);
}
const ICONO_PIN = '<svg class="icon">\n                <use href="#i-pin" />\n              </svg>';
const ICONO_TEL = '<svg class="icon">\n                <use href="#i-telefono" />\n              </svg>';
const ICONO_MAIL = '<svg class="icon" aria-hidden="true"><use href="#i-mail"/></svg>';
const FLECHA = '<svg class="icon">\n              <use href="#i-flecha" />\n            </svg>';
// "(0341) 421-8391" -> "+543414218391" (si ya empieza con +, se respeta)
function telefonoEnlace(t) {
  const s = String(t || '').trim(), d = s.replace(/\D/g, '');
  if (!d) return '';
  return s.startsWith('+') ? '+' + d : '+54' + d.replace(/^0+/, '');
}
function heroPagina(h, migas, fotoDefecto, tituloDefecto, archivo) {
  h = h || {};
  return `<section class="page-hero page-hero--img">
      <div class="hero-fondo" style="background-image:url('${fotoPagina(h.imagen, fotoDefecto, archivo)}')"></div>
      <div class="contenedor">
        <p class="migas"><a href="index.html">Inicio</a> / ${migas}</p>
        <h1>${txt(h.titulo) || tituloDefecto}</h1>${txt(h.bajada) ? `\n        <p>${txt(h.bajada)}</p>` : ''}
      </div>
    </section>`;
}
function aplicarPagina(archivo, json, bloques) {
  if (!json || !fs.existsSync(path.join(DOCS, archivo))) return;
  let html = leer(archivo);
  const titulo = String(json.seo_titulo || '').trim(), desc = String(json.seo_descripcion || '').replace(/\s+/g, ' ').trim();
  if (titulo) html = html.replace(/(<title>)[\s\S]*?(<\/title>)/, (m, a, b) => a + esc(titulo) + b);
  if (desc) html = html.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, (m, a, b) => a + esc(desc) + b);
  Object.entries(bloques).forEach(([nombre, contenido]) => { html = entreMarcas(html, nombre, sinAnios(contenido), archivo, avisos); });
  fs.writeFileSync(path.join(DOCS, archivo), html);
}

const PAG_ESTUDIO = cargarPagina('estudio'), PAG_CONTACTO = cargarPagina('contacto');

if (PAG_ESTUDIO) {
  const d = PAG_ESTUDIO.descripcion || {};
  const tarjetas = (PAG_ESTUDIO.tarjetas || []).filter(t => t && (txt(t.titulo) || cuerpoHtml(t.texto))).map(t => `      <article class="obra-card tarjeta reveal">
        <div class="tarjeta-img" style="background-image:url('${fotoPagina(t.imagen, 'img/paginas/estudio-trabajo.jpg', 'estudio.html')}')">
          <h2>${txt(t.titulo)}</h2>
        </div>
        <div class="tarjeta-cuerpo">
          ${cuerpoHtml(t.texto)}
        </div>
      </article>`);
  aplicarPagina('estudio.html', PAG_ESTUDIO, {
    'HERO': '\n    ' + heroPagina(PAG_ESTUDIO.hero, 'Estudio', 'img/paginas/estudio.jpg', 'Estudio', 'estudio.html') + '\n    ',
    'DESCRIPCION': `\n    <section class="contenedor descripcion reveal">
      <div class="descripcion-card">
        <div class="descripcion-cab">
          <h2>${txt(d.titulo)}</h2>${txt(d.subtitulo) ? `\n          <p>${txt(d.subtitulo)}</p>` : ''}
        </div>
        <div class="descripcion-cuerpo">
          ${cuerpoHtml(d.texto)}
        </div>
      </div>
    </section>\n    `,
    'TARJETAS': '\n\n' + tarjetas.join('\n\n') + '\n\n'
  });
}

if (PAG_CONTACTO) {
  const p = PAG_CONTACTO.tarjeta_proyecto || {}, c = PAG_CONTACTO.tarjeta_datos || {}, f = PAG_CONTACTO.formulario || {};
  const tel = telefonoEnlace(c.telefono);
  const direccion = txt(c.direccion), localidad = txt(c.localidad);
  const mapa = 'https://www.google.com/maps?q=' + encodeURIComponent([c.direccion, String(c.localidad || '').replace(/\s+-\s+/g, ', ')].filter(Boolean).join(', ')).replace(/%20/g, '+').replace(/%2C/g, ',');
  const items = [];
  if (direccion || localidad) items.push(`            <li>
              ${ICONO_PIN}
              <a href="${esc(mapa)}" target="_blank"
                rel="noopener">${direccion}${localidad ? `<br>${localidad}` : ''}</a>
            </li>`);
  if (tel) items.push(`            <li>
              ${ICONO_TEL}
              <a href="tel:${esc(tel)}">${txt(c.telefono)}</a>
            </li>`);
  items.push(`            <li>
              ${ICONO_MAIL}
              <a id="email-contacto" href="contacto.html">Escribinos por email</a>
            </li>`);
  // Los datos de la empresa que lee Google (config/sitio.json) siguen a lo que se muestra acá
  if (CONFIG.empresa) { if (tel) CONFIG.empresa.telefono = tel; if (c.direccion) CONFIG.empresa.calle = String(c.direccion).trim(); }
  aplicarPagina('contacto.html', PAG_CONTACTO, {
    'HERO': '\n    ' + heroPagina(PAG_CONTACTO.hero, 'Contacto', 'img/paginas/contacto.jpg', 'Contacto', 'contacto.html') + '\n    ',
    'TARJETAS': `

      <article class="obra-card tarjeta reveal">
        <div class="tarjeta-img" style="background-image:url('${fotoPagina(p.imagen, 'img/paginas/obras.jpg', 'contacto.html')}')">
          <h2>${txt(p.titulo)}</h2>
        </div>
        <div class="tarjeta-cuerpo">
          <p>${txt(p.destacado) ? `\n            <strong>${txt(p.destacado)}</strong><br>` : ''}
            ${txt(p.texto)}
          </p>${txt(p.boton) ? `\n          <a href="#escribinos" class="btn btn--borde" data-motivo="consulta">${txt(p.boton)} ${FLECHA}</a>` : ''}
        </div>
      </article>

      <article class="obra-card tarjeta reveal">
        <div class="tarjeta-img" style="background-image:url('${fotoPagina(c.imagen, 'img/paginas/estudio.jpg', 'contacto.html')}')">
          <h2>${txt(c.titulo)}</h2>
        </div>
        <div class="tarjeta-cuerpo">
          <ul class="contacto-lista">
${items.join('\n')}
          </ul>
        </div>
      </article>

    `,
    'FORM-TITULO': `<h2 class="titulo">${txt(f.titulo)}</h2>`,
    'FORM-IMG': `<div class="form-img" style="background-image:url('${fotoPagina(f.imagen, 'img/paginas/prensa.jpg', 'contacto.html')}')" role="img"
          aria-label="Detalle de una obra del Estudio Berman"></div>`,
    'FORM-TEXTO': `<h3>${txt(f.subtitulo)}</h3>${txt(f.texto) ? `\n          <p>${txt(f.texto)}</p>` : ''}`,
    'FORM-BOTON': `<button type="submit" class="btn btn--teal">${txt(f.boton) || 'Enviar mensaje'}</button>`
  });
}

/* ---------- SEO de las páginas fijas ----------
   Canonical, Open Graph (vista previa al compartir) y datos de la empresa para buscadores.
   Se toman del title y la description de cada página, y de config/sitio.json.
   Las marcas <!-- SEO:inicio --> y <!-- SEO:fin --> están en el <head> de cada página. */
PAGINAS_FIJAS.forEach(archivo => {
  if (!fs.existsSync(path.join(DOCS, archivo))) return;
  let html = leer(archivo);
  const titulo = ((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || EMPRESA).trim();
  const descripcion = ((html.match(/<meta\s+name="description"\s+content="([^"]*)"/) || [])[1] || '').replace(/\s+/g, ' ').trim();
  const url = archivo === 'index.html' ? `${SITE}/` : `${SITE}/${archivo}`;
  const imagen = urlAbs((CONFIG.empresa && CONFIG.empresa.imagen_compartir) || IMAGEN_POR_DEFECTO);

  html = html.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, (m, a, b) => a + url + b);   // misma dirección que el sitemap

  const e = CONFIG.empresa;
  let datosEmpresa = '';
  if (e && (archivo === 'index.html' || archivo === 'contacto.html')) {
    const datos = {
      '@context': 'https://schema.org', '@type': e.tipo_schema || 'LocalBusiness', name: e.nombre || EMPRESA,
      url: `${SITE}/`, logo: urlAbs('img/logo.png'), image: imagen, telephone: e.telefono,
      address: { '@type': 'PostalAddress', streetAddress: e.calle, addressLocality: e.ciudad, addressRegion: e.provincia, addressCountry: e.pais },
      ...(e.horario ? { openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: e.horario.dias, opens: e.horario.desde, closes: e.horario.hasta } } : {}),
      ...((e.redes || []).length ? { sameAs: e.redes } : {})
    };
    Object.keys(datos).forEach(k => datos[k] === undefined && delete datos[k]);
    datosEmpresa = `\n  <script type="application/ld+json">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>`;
  }

  const meta = `
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(EMPRESA)}">
  <meta property="og:locale" content="es_AR">
  <meta property="og:title" content="${titulo}">
  <meta property="og:description" content="${descripcion}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${imagen}">
  <meta name="twitter:card" content="summary_large_image">${datosEmpresa}
  `;
  html = entreMarcas(html, 'SEO', meta, archivo, avisos);
  fs.writeFileSync(path.join(DOCS, archivo), html);
});

/* ---------- Pie de página (ciudad y redes) desde config/sitio.json ----------
   Se rellena lo que hay entre <!-- PIE-DATOS:inicio --> y <!-- PIE-DATOS:fin -->.
   Incluye 404.html, obra.html y novedad.html: las dos últimas son plantillas, así que
   este bloque tiene que correr ANTES de leerlas más abajo (para que las obra-*.html y
   novedad-*.html salgan con el pie ya armado). */
const PAGINAS_CON_PIE = [...PAGINAS_FIJAS, '404.html', 'obra.html', 'novedad.html'];
const ICONO_RED = [['linkedin.com', 'i-linkedin', 'LinkedIn'], ['instagram.com', 'i-instagram', 'Instagram']];
function htmlPie() {
  const e = CONFIG.empresa || {};
  const lugar = [e.ciudad, e.provincia, e.pais_nombre].filter(Boolean).join(' · ');
  const partes = [];
  if (lugar) partes.push(`<span><svg class="icon"><use href="#i-pin" /></svg> ${esc(lugar)}</span>`);
  (e.redes || []).forEach(u => {
    const url = enlaceSeguro(u);
    if (!url) return;
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch { /* sin host válido */ }
    const red = ICONO_RED.find(r => host === r[0] || host.endsWith('.' + r[0]));
    if (!red) { avisos.push(`La red "${u}" de config/sitio.json no tiene ícono en el pie (solo LinkedIn e Instagram): no se muestra.`); return; }
    partes.push(`<a href="${esc(url)}" aria-label="${red[2]} de Estudio Berman" target="_blank" rel="noopener"><svg class="icon"><use href="#${red[1]}" /></svg></a>`);
  });
  return '\n        ' + partes.join('\n        ') + '\n      ';
}
PAGINAS_CON_PIE.forEach(archivo => {
  if (!fs.existsSync(path.join(DOCS, archivo))) return;
  fs.writeFileSync(path.join(DOCS, archivo), entreMarcas(leer(archivo), 'PIE-DATOS', htmlPie(), archivo, avisos));
});

/* ---------- Datos del sitio para el navegador (js/sitio-data.js) ----------
   Salen de config/sitio.json: el WhatsApp (si está vacío NO se muestra el botón) y el mail de contacto de la página Contacto. */
{
  const e = CONFIG.empresa || {};
  let whatsapp = String(e.whatsapp || '').replace(/[\s+()\-.]/g, '');
  if (whatsapp && !/^[1-9]\d{9,14}$/.test(whatsapp)) {
    avisos.push(`El WhatsApp de config/sitio.json ("${e.whatsapp}") no es válido: va con código de país y sin 0 ni 15 (Argentina, celular: 549 + código de área + número, ej. 5493415551234). El botón no se muestra.`);
    whatsapp = '';
  } else if (/^54(?!9)/.test(whatsapp)) {
    avisos.push(`El WhatsApp de config/sitio.json ("${e.whatsapp}") empieza con 54 pero sin el 9: en Argentina los celulares van como 549 + código de área + número.`);
  }
  const datosSitio = { whatsapp, whatsappMensaje: String(e.whatsapp_mensaje || ''), correo: String(e.correo || '') };
  fs.writeFileSync(path.join(DOCS, 'js/sitio-data.js'),
    '// GENERADO por build.js a partir de config/sitio.json. No editar a mano.\nwindow.SITIO = ' + JSON.stringify(datosSitio) + ';\n');
}

// Controles de calidad: se informan como avisos en la pestaña Actions de GitHub
const existe = r => fs.existsSync(path.join(DOCS, r));
OBRAS.forEach(o => {
  const fotos = [...(o.fotos || []), o.miniatura, o.portada].filter(Boolean);
  if (!fotos.length) avisos.push(`La obra "${o.id}" está publicada pero no tiene fotos.`);
  if (fotos.some(f => /^provisorio\//.test(f))) avisos.push(`La obra "${o.id}" está publicada con la foto provisoria.`);
  fotos.filter(f => !existe('img/obras/' + f)).forEach(f => avisos.push(`La obra "${o.id}" usa una foto que no existe: img/obras/${f}`));
});
NOVEDADES.forEach(n => {
  if (!n.portada) avisos.push(`La novedad "${n.id}" no tiene imagen principal.`);
  [n.portada, ...(n.fotos || [])].filter(f => f && !existe('img/novedades/' + f)).forEach(f => avisos.push(`La novedad "${n.id}" usa una foto que no existe: img/novedades/${f}`));
});

// Borra lo generado antes, para que no queden páginas de obras que ya no existen
fs.readdirSync(DOCS).filter(f => /^(obra|novedad)-.+\.html$/.test(f)).forEach(f => fs.unlinkSync(path.join(DOCS, f)));

const urls = PAGINAS_FIJAS.filter(f => fs.existsSync(path.join(DOCS, f))).map(f => ({ loc: f === 'index.html' ? '' : f }));
let nObras = 0, nNovedades = 0;

// ----- Obras -----
if (fs.existsSync(path.join(DOCS, 'obra.html'))) {
  const plantilla = leer('obra.html');
  const vistos = new Set();
  OBRAS.forEach(o => {
    if (!idValido(o.id || '') || vistos.has(o.id)) { avisos.push(`Obra con id inválido o repetido: "${o.id}"`); return; }
    vistos.add(o.id);

    const base = 'img/obras/' + (o.carpeta ? o.carpeta + '/' : '');
    const foto = o.portada ? 'img/obras/' + o.portada : (o.fotos && o.fotos[0]) ? base + o.fotos[0] : IMAGEN_POR_DEFECTO;
    const resumen = o.resumen ? limpiar(o.resumen)
      : (o.descripcion && o.descripcion[0]) ? limpiar(o.descripcion[0])
        : `${o.categoria}${o.ubicacion ? ' en ' + o.ubicacion : ''}. Obra de ${EMPRESA}.`;
    const descripcion = recortar(`${o.nombre}: ${resumen}`);
    const archivo = `obra-${o.id}.html`;

    const respaldo = `<section class="contenedor ficha"><h1>${o.nombre}</h1>`
      + (o.ubicacion ? `<p>${o.ubicacion}</p>` : '')
      + (o.descripcion || []).map(t => `<p>${t}</p>`).join('')
      + (o.relacionadas.length ? `<h2>Otras obras</h2><ul>${o.relacionadas.map(id => OBRAS.find(x => x.id === id)).map(r => `<li><a href="obra-${r.id}.html">${r.nombre}</a></li>`).join('')}</ul>` : '')
      + `<p><a href="obras.html">Volver a Obras</a></p></section>`;

    fs.writeFileSync(path.join(DOCS, archivo), crearPagina(plantilla, {
      id: o.id, archivo, titulo: o.nombre, descripcion, imagen: fotoParaCompartir(foto), og: 'article', respaldo,
      jsonld: migas([['Inicio', ''], ['Obras', 'obras.html'], [o.nombre, archivo]])
    }));
    urls.push({ loc: archivo });
    nObras++;
  });
} else avisos.push('No encontré docs/obra.html: no se generaron páginas de obras.');

// ----- Novedades -----
if (fs.existsSync(path.join(DOCS, 'novedad.html'))) {
  const plantilla = leer('novedad.html');
  const vistos = new Set();
  NOVEDADES.forEach(n => {
    if (!idValido(n.id || '') || vistos.has(n.id)) { avisos.push(`Novedad con id inválido o repetido: "${n.id}"`); return; }
    vistos.add(n.id);

    const foto = n.portada ? 'img/novedades/' + n.portada : IMAGEN_POR_DEFECTO;
    const resumen = n.resumen ? limpiar(n.resumen) : limpiar((n.texto && n.texto[0]) || n.titulo);
    const descripcion = recortar(resumen);
    const archivo = `novedad-${n.id}.html`;

    const respaldo = `<section class="contenedor ficha nota"><h1>${n.titulo}</h1>`
      + `<p><time datetime="${n.fecha}">${fechaLarga(n.fecha)}</time></p>`
      + (n.texto || []).map(t => `<p>${t}</p>`).join('')
      + `<p><a href="novedades.html">Volver a Prensa</a></p></section>`;

    fs.writeFileSync(path.join(DOCS, archivo), crearPagina(plantilla, {
      id: n.id, archivo, titulo: n.titulo, descripcion, imagen: fotoParaCompartir(foto), og: 'article', respaldo,
      jsonld: {
        '@context': 'https://schema.org', '@type': 'NewsArticle',
        headline: n.titulo, datePublished: n.fecha, image: [urlAbs(fotoParaCompartir(foto))], description: descripcion,
        author: { '@type': 'Organization', name: EMPRESA }, publisher: { '@type': 'Organization', name: EMPRESA },
        mainEntityOfPage: `${SITE}/${archivo}`
      }
    }));
    urls.push({ loc: archivo, lastmod: n.fecha });
    nNovedades++;
  });
} else avisos.push('No encontré docs/novedad.html: no se generaron páginas de novedades.');

// ----- sitemap.xml y robots.txt -----
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}/${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DOCS, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(DOCS, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Listo: ${nObras} obras, ${nNovedades} novedades, ${urls.length} direcciones en sitemap.xml`);
console.log(`Sitio: ${SITE}`);
avisos.forEach(a => console.log(`::warning::${a}`));   // formato de GitHub Actions: aparece como aviso amarillo en la corrida