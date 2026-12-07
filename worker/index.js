/* =========================================================
   Worker del sitio (Cloudflare)
   - Sitio estático: lo sirve Cloudflare directo desde docs/ (binding ASSETS).
   - POST /api/contacto        → guarda el mensaje (D1) y el adjunto (R2).
   - /admin y /admin/api/*     → panel para ver los mensajes. SOLO con Cloudflare Access.
   ========================================================= */
import { paginaAdmin } from './admin.js';

const MOTIVOS = ['consulta', 'proveedor', 'trabajo', 'otro'];
const MAX_ARCHIVO = 5 * 1024 * 1024;           // 5 MB
const MAX_PEDIDO = MAX_ARCHIVO + 256 * 1024;   // archivo + campos de texto
const LIMITE_ENVIOS = 5;                       // por IP...
const VENTANA_MS = 10 * 60 * 1000;             // ...cada 10 minutos

// Tipos de adjunto permitidos: extensión → tipo y cómo empieza el archivo (para no confiar solo en el nombre)
const ADJUNTOS = {
  pdf:  { tipo: 'application/pdf', firma: [[0x25, 0x50, 0x44, 0x46]] },
  png:  { tipo: 'image/png', firma: [[0x89, 0x50, 0x4e, 0x47]] },
  jpg:  { tipo: 'image/jpeg', firma: [[0xff, 0xd8, 0xff]] },
  jpeg: { tipo: 'image/jpeg', firma: [[0xff, 0xd8, 0xff]] },
  doc:  { tipo: 'application/msword', firma: [[0xd0, 0xcf, 0x11, 0xe0]] },
  docx: { tipo: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', firma: [[0x50, 0x4b, 0x03, 0x04]] },
  odt:  { tipo: 'application/vnd.oasis.opendocument.text', firma: [[0x50, 0x4b, 0x03, 0x04]] }
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/contacto') return await contacto(request, env, url);
      if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return await admin(request, env, url);
    } catch (err) {
      console.error('Error:', err && err.stack || err);
      return json({ ok: false, error: 'Error interno.' }, 500);
    }
    return env.ASSETS.fetch(request);
  }
};

/* ---------- utilidades ---------- */

function json(datos, estado = 200, extra = {}) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }
  });
}

const limpiar = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function huella(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}

function mismoOrigen(request, url) {
  const origen = request.headers.get('Origin');
  if (!origen) return true;                    // navegadores siempre lo mandan en POST; sin él, no es un navegador
  try { return new URL(origen).host === url.host; } catch { return false; }
}

/* ---------- Formulario de contacto ---------- */

async function contacto(request, env, url) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Método no permitido.' }, 405, { Allow: 'POST' });
  if (!mismoOrigen(request, url)) return json({ ok: false, error: 'Origen no permitido.' }, 403);
  if (Number(request.headers.get('Content-Length') || 0) > MAX_PEDIDO) {
    return json({ ok: false, error: 'El archivo supera los 5 MB.' }, 413);
  }

  let form;
  try { form = await request.formData(); } catch { return json({ ok: false, error: 'Datos inválidos.' }, 400); }

  // Campo trampa: solo lo completan los robots. Se responde "ok" para no darles pistas.
  if (form.get('_gotcha')) return json({ ok: true });

  const motivo = MOTIVOS.includes(form.get('motivo')) ? form.get('motivo') : 'consulta';
  const d = {
    nombre: limpiar(form.get('nombre'), 120),
    email: limpiar(form.get('email'), 200),
    empresa: limpiar(form.get('empresa'), 200),
    rubro: limpiar(form.get('rubro'), 200),
    cuit: limpiar(form.get('cuit'), 20),
    telefono: limpiar(form.get('telefono'), 40),
    area: limpiar(form.get('area'), 200),
    cv: limpiar(form.get('cv'), 500),
    mensaje: limpiar(form.get('mensaje'), 5000)
  };

  if (!d.nombre) return json({ ok: false, error: 'Falta el nombre.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return json({ ok: false, error: 'El email no es válido.' }, 400);
  if (d.mensaje.length < 10) return json({ ok: false, error: 'El mensaje es muy corto.' }, 400);
  if (d.cuit && d.cuit.replace(/\D/g, '').length !== 11) return json({ ok: false, error: 'El CUIT tiene que tener 11 números.' }, 400);
  if (d.cv && !/^https?:\/\//i.test(d.cv)) return json({ ok: false, error: 'El link al CV tiene que empezar con http:// o https://.' }, 400);
  // Los campos que no corresponden al motivo elegido no se guardan
  if (motivo !== 'proveedor') { d.empresa = ''; d.rubro = ''; d.cuit = ''; }
  if (motivo !== 'trabajo') { d.area = ''; d.cv = ''; }
  if (motivo !== 'proveedor' && motivo !== 'trabajo') d.telefono = '';

  // Límite de envíos por IP (se guarda una huella, no la IP)
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const ipHash = await huella(ip + '|cumorah');
  const desde = new Date(Date.now() - VENTANA_MS).toISOString();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM mensajes WHERE ip_hash = ? AND creado > ?').bind(ipHash, desde).first();
  if (n >= LIMITE_ENVIOS) return json({ ok: false, error: 'Enviaste varios mensajes seguidos. Probá de nuevo en unos minutos.' }, 429);

  // Adjunto (opcional)
  let adj = null;
  const archivo = form.get('archivo');
  if (archivo && typeof archivo === 'object' && archivo.size > 0) {
    if (!env.ARCHIVOS) return json({ ok: false, error: 'Los adjuntos no están disponibles por ahora.' }, 503);
    if (archivo.size > MAX_ARCHIVO) return json({ ok: false, error: 'El archivo supera los 5 MB.' }, 413);
    const nombre = limpiar(archivo.name, 150).replace(/[\r\n"\\/]/g, '_') || 'archivo';
    const ext = (nombre.split('.').pop() || '').toLowerCase();
    const regla = ADJUNTOS[ext];
    if (!regla) return json({ ok: false, error: 'Formato no permitido. Subí un PDF, Word (doc/docx/odt) o una imagen JPG/PNG.' }, 400);
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    if (!regla.firma.some(f => f.every((b, i) => bytes[i] === b))) {
      return json({ ok: false, error: 'El archivo no parece ser del formato indicado.' }, 400);
    }
    const key = `adjuntos/${crypto.randomUUID()}.${ext}`;
    await env.ARCHIVOS.put(key, bytes, { httpMetadata: { contentType: regla.tipo } });
    adj = { key, nombre, tipo: regla.tipo, tam: archivo.size };
  }

  try {
    await env.DB.prepare(
      `INSERT INTO mensajes (creado, motivo, nombre, email, empresa, rubro, cuit, telefono, area, cv, mensaje,
                             archivo_key, archivo_nombre, archivo_tipo, archivo_tam, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      new Date().toISOString(), motivo, d.nombre, d.email, d.empresa || null, d.rubro || null, d.cuit || null,
      d.telefono || null, d.area || null, d.cv || null, d.mensaje,
      adj && adj.key, adj && adj.nombre, adj && adj.tipo, adj && adj.tam, ipHash
    ).run();
  } catch (err) {
    if (adj) await env.ARCHIVOS.delete(adj.key).catch(() => {});
    throw err;
  }
  return json({ ok: true });
}

/* ---------- Panel de administración ---------- */

async function admin(request, env, url) {
  const acceso = await verificarAcceso(request, env);
  const usuario = acceso.usuario;
  if (!usuario) {
    return new Response('Acceso no autorizado. Este panel solo se abre con Cloudflare Access.\n\nMotivo: ' + (acceso.motivo || 'desconocido'), {
      status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  const ruta = url.pathname.replace(/\/+$/, '') || '/admin';

  if (ruta === '/admin') {
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    return new Response(paginaAdmin(nonce, usuario), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy':
          `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; ` +
          `img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
      }
    });
  }

  // Cambios (marcar leído, borrar): solo desde el propio panel
  if (request.method !== 'GET' && !mismoOrigen(request, url)) return json({ ok: false, error: 'Origen no permitido.' }, 403);

  if (ruta === '/admin/api/mensajes' && request.method === 'GET') {
    const { sql, args } = filtros(url);
    const { results } = await env.DB.prepare(
      `SELECT id, creado, motivo, nombre, email, empresa, rubro, cuit, telefono, area, cv, mensaje,
              archivo_nombre, archivo_tipo, archivo_tam, (archivo_key IS NOT NULL) AS tiene_archivo, leido
       FROM mensajes ${sql} ORDER BY creado DESC LIMIT 1000`
    ).bind(...args).all();
    const { sinLeer } = await env.DB.prepare('SELECT COUNT(*) AS sinLeer FROM mensajes WHERE leido = 0').first();
    return json({ ok: true, mensajes: results, sinLeer });
  }

  if (ruta === '/admin/api/exportar.csv' && request.method === 'GET') {
    const { sql, args } = filtros(url);
    const { results } = await env.DB.prepare(
      `SELECT creado, motivo, nombre, email, telefono, empresa, rubro, cuit, area, cv, mensaje, archivo_nombre, leido
       FROM mensajes ${sql} ORDER BY creado DESC`
    ).bind(...args).all();
    const cols = ['creado', 'motivo', 'nombre', 'email', 'telefono', 'empresa', 'rubro', 'cuit', 'area', 'cv', 'mensaje', 'archivo_nombre', 'leido'];
    const cab = ['Fecha (UTC)', 'Motivo', 'Nombre', 'Email', 'Teléfono', 'Empresa', 'Rubro', 'CUIT', 'Puesto o área', 'Link al CV', 'Mensaje', 'Archivo adjunto', 'Leído'];
    const filas = results.map(r => cols.map(c => csv(c === 'leido' ? (r[c] ? 'Sí' : 'No') : r[c])).join(','));
    const cuerpo = '\uFEFF' + [cab.map(csv).join(','), ...filas].join('\r\n');   // BOM: Excel lee bien las tildes
    const hoy = new Date().toISOString().slice(0, 10);
    return new Response(cuerpo, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="mensajes-${hoy}.csv"`,
        'Cache-Control': 'no-store'
      }
    });
  }

  const m = ruta.match(/^\/admin\/api\/(mensajes|archivo)\/(\d+)(?:\/(leido))?$/);
  if (m) {
    const id = Number(m[2]);

    if (m[1] === 'archivo' && request.method === 'GET') {
      const fila = await env.DB.prepare('SELECT archivo_key, archivo_nombre, archivo_tipo FROM mensajes WHERE id = ?').bind(id).first();
      if (!fila || !fila.archivo_key || !env.ARCHIVOS) return json({ ok: false, error: 'No existe.' }, 404);
      const obj = await env.ARCHIVOS.get(fila.archivo_key);
      if (!obj) return json({ ok: false, error: 'No existe.' }, 404);
      return new Response(obj.body, {
        headers: {
          'Content-Type': fila.archivo_tipo || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${(fila.archivo_nombre || 'archivo').replace(/[^\w.\- ]/g, '_')}"`,
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'Cache-Control': 'no-store'
        }
      });
    }

    if (m[1] === 'mensajes' && m[3] === 'leido' && request.method === 'POST') {
      let cuerpo = {};
      try { cuerpo = await request.json(); } catch { /* sin cuerpo */ }
      await env.DB.prepare('UPDATE mensajes SET leido = ? WHERE id = ?').bind(cuerpo.leido === false ? 0 : 1, id).run();
      return json({ ok: true });
    }

    if (m[1] === 'mensajes' && !m[3] && request.method === 'DELETE') {
      const fila = await env.DB.prepare('SELECT archivo_key FROM mensajes WHERE id = ?').bind(id).first();
      if (fila && fila.archivo_key && env.ARCHIVOS) await env.ARCHIVOS.delete(fila.archivo_key);
      await env.DB.prepare('DELETE FROM mensajes WHERE id = ?').bind(id).run();
      return json({ ok: true });
    }
  }

  return json({ ok: false, error: 'No encontrado.' }, 404);
}

// Arma el WHERE según los filtros de la dirección: ?motivo=, ?estado=nuevos|leidos, ?q=
function filtros(url) {
  const donde = [], args = [];
  const motivo = url.searchParams.get('motivo');
  if (MOTIVOS.includes(motivo)) { donde.push('motivo = ?'); args.push(motivo); }
  const estado = url.searchParams.get('estado');
  if (estado === 'nuevos') donde.push('leido = 0');
  if (estado === 'leidos') donde.push('leido = 1');
  const q = limpiar(url.searchParams.get('q') || '', 100);
  if (q) {
    const like = '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%';
    donde.push(`(nombre LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR mensaje LIKE ? ESCAPE '\\' OR empresa LIKE ? ESCAPE '\\')`);
    args.push(like, like, like, like);
  }
  return { sql: donde.length ? 'WHERE ' + donde.join(' AND ') : '', args };
}

// Celda de CSV; si empieza con = + - @ se le antepone ' para que Excel no la ejecute como fórmula
function csv(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

/* ---------- Verificación de Cloudflare Access ---------- */

// Claves públicas de Access por dirección de equipo (se piden una vez por hora)
const cacheClaves = {};

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function clavesDe(dominio) {
  const c = cacheClaves[dominio];
  if (c && Date.now() < c.hasta) return c.claves;
  const r = await fetch(`https://${dominio}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`No se pudieron pedir las claves a ${dominio} (error ${r.status}).`);
  const claves = (await r.json()).keys || [];
  cacheClaves[dominio] = { claves, hasta: Date.now() + 3600e3 };
  return claves;
}

// Devuelve { usuario } si el pedido viene de Access con una credencial válida; si no, { motivo } con la causa.
async function verificarAcceso(request, env) {
  // Solo para probar en tu PC (archivo .dev.vars, que no se sube al repositorio)
  if (env.DEV_BYPASS_ACCESS === '1') return { usuario: 'prueba-local' };

  // ACCESS_TEAM_DOMAIN puede llevar una o varias direcciones separadas por coma (sin https://, aunque se tolera)
  const permitidos = String(env.ACCESS_TEAM_DOMAIN || '').split(',')
    .map(s => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '')).filter(Boolean);
  if (!permitidos.length || !env.ACCESS_AUD) return { motivo: 'Falta completar ACCESS_TEAM_DOMAIN o ACCESS_AUD en wrangler.jsonc.' };

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return { motivo: 'El pedido no trae la credencial de Access: no pasó por el login (probá en una ventana de incógnito) o la aplicación de Access no cubre esta ruta.' };
  const partes = token.split('.');
  if (partes.length !== 3) return { motivo: 'La credencial de Access tiene un formato inválido.' };

  try {
    const dec = new TextDecoder();
    const cabecera = JSON.parse(dec.decode(b64url(partes[0])));
    const datos = JSON.parse(dec.decode(b64url(partes[1])));
    if (cabecera.alg !== 'RS256') return { motivo: 'La credencial de Access usa un algoritmo no admitido.' };

    let emisor = '';
    try { emisor = new URL(datos.iss).host.toLowerCase(); } catch { /* sin emisor válido */ }
    if (!permitidos.includes(emisor)) {
      return { motivo: `La credencial viene de "${emisor || 'desconocido'}", pero ACCESS_TEAM_DOMAIN es "${permitidos.join(', ')}". Corregí ese valor en wrangler.jsonc.` };
    }

    const jwk = (await clavesDe(emisor)).find(k => k.kid === cabecera.kid);
    if (!jwk) return { motivo: 'La clave que firmó la credencial no coincide con las de Access.' };
    const clave = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valida = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', clave, b64url(partes[2]), new TextEncoder().encode(partes[0] + '.' + partes[1]));
    if (!valida) return { motivo: 'La firma de la credencial no es válida.' };

    const aud = Array.isArray(datos.aud) ? datos.aud : [datos.aud];
    if (!aud.includes(String(env.ACCESS_AUD).trim())) return { motivo: 'El AUD de la credencial no coincide con ACCESS_AUD de wrangler.jsonc. Copialo de nuevo desde Access > la aplicación > Additional settings > AUD tag.' };
    if (!datos.exp || datos.exp < Math.floor(Date.now() / 1000)) return { motivo: 'La credencial de Access venció: volvé a iniciar sesión.' };
    return { usuario: datos.email || datos.common_name || 'usuario' };
  } catch (err) {
    console.error('Access:', err);
    return { motivo: 'No se pudo comprobar la credencial de Access (' + (err && err.message || 'error') + ').' };
  }
}
