/* Página del panel de mensajes (/admin). Se arma en el Worker; el navegador la completa con /admin/api/*.
   Todo texto de los mensajes se inserta con textContent (nunca como HTML). */

const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function paginaAdmin(nonce, usuario) {
  return String.raw`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Mensajes · Estudio Berman</title>
<style>
  :root { --azul:#0b2a4a; --teal:#0e8a8a; --gris:#f3f5f7; --borde:#d9dee3; --texto:#1c2630; --nuevo:#e8f4ff; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:var(--texto); background:var(--gris); }
  header { background:var(--azul); color:#fff; padding:14px 20px; display:flex; flex-wrap:wrap; gap:8px 16px; align-items:center; justify-content:space-between; }
  header h1 { font-size:1.1rem; margin:0; font-weight:600; }
  header small { opacity:.75; }
  main { max-width:1200px; margin:0 auto; padding:16px; }
  .barra { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:12px; }
  .barra input, .barra select { padding:8px 10px; border:1px solid var(--borde); border-radius:6px; font:inherit; background:#fff; }
  .barra input[type=search] { flex:1 1 200px; min-width:160px; }
  button, .boton { font:inherit; padding:8px 12px; border:1px solid var(--borde); background:#fff; border-radius:6px; cursor:pointer; color:var(--texto); text-decoration:none; display:inline-block; }
  button:hover, .boton:hover { border-color:var(--teal); }
  button.primario, .boton.primario { background:var(--teal); border-color:var(--teal); color:#fff; }
  button.peligro { color:#b3261e; border-color:#e6b8b4; }
  .contador { font-size:.9rem; color:#4a5866; margin-left:auto; }
  .contenido { display:grid; grid-template-columns: minmax(0,1.1fr) minmax(0,1fr); gap:16px; align-items:start; }
  .lista, .detalle { background:#fff; border:1px solid var(--borde); border-radius:8px; overflow:hidden; }
  .item { display:grid; grid-template-columns: 1fr auto; gap:2px 10px; padding:10px 14px; border-bottom:1px solid var(--borde); cursor:pointer; }
  .item:hover { background:#fafbfc; }
  .item.nuevo { background:var(--nuevo); font-weight:600; }
  .item.activo { outline:2px solid var(--teal); outline-offset:-2px; }
  .item .quien { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .item .cuando { font-size:.8rem; color:#4a5866; font-weight:400; }
  .item .previa { grid-column:1 / -1; font-size:.85rem; color:#4a5866; font-weight:400; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .etiqueta { display:inline-block; font-size:.72rem; padding:2px 8px; border-radius:99px; background:#e6ecf1; color:var(--azul); font-weight:600; margin-right:6px; }
  .etiqueta.proveedor { background:#fff1d6; } .etiqueta.trabajo { background:#e2f5e6; } .etiqueta.otro { background:#eee; }
  .vacio { padding:28px; text-align:center; color:#6b7886; }
  .detalle { padding:16px; position:sticky; top:12px; }
  .detalle h2 { margin:0 0 4px; font-size:1.15rem; }
  .detalle dl { display:grid; grid-template-columns:auto 1fr; gap:6px 12px; margin:12px 0; font-size:.92rem; }
  .detalle dt { color:#6b7886; } .detalle dd { margin:0; word-break:break-word; }
  .mensaje { white-space:pre-wrap; background:var(--gris); padding:12px; border-radius:6px; margin:12px 0; word-break:break-word; }
  .acciones { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
  .aviso { position:fixed; bottom:16px; left:50%; transform:translateX(-50%); background:var(--azul); color:#fff; padding:10px 16px; border-radius:8px; display:none; }
  @media (max-width: 820px) { .contenido { grid-template-columns:1fr; } .detalle { position:static; } }
</style>
</head>
<body>
<header>
  <h1>Mensajes del sitio · Estudio Berman</h1>
  <small>Sesión: ${esc(usuario)}</small>
</header>
<main>
  <div class="barra">
    <input type="search" id="q" placeholder="Buscar por nombre, email, empresa o texto…" aria-label="Buscar">
    <select id="motivo" aria-label="Motivo">
      <option value="">Todos los motivos</option>
      <option value="consulta">Consulta o presupuesto</option>
      <option value="proveedor">Proveedor</option>
      <option value="trabajo">Trabajo</option>
      <option value="otro">Otro</option>
    </select>
    <select id="estado" aria-label="Estado">
      <option value="">Nuevos y leídos</option>
      <option value="nuevos">Solo nuevos</option>
      <option value="leidos">Solo leídos</option>
    </select>
    <button id="actualizar" type="button">Actualizar</button>
    <a id="exportar" class="boton primario" href="/admin/api/exportar.csv">Exportar a CSV</a>
    <span class="contador" id="contador"></span>
  </div>
  <div class="contenido">
    <div class="lista" id="lista" aria-live="polite"></div>
    <aside class="detalle" id="detalle"><div class="vacio">Elegí un mensaje de la lista para leerlo.</div></aside>
  </div>
</main>
<div class="aviso" id="aviso" role="status"></div>
<script nonce="${nonce}">
(function () {
  var NOMBRES = { consulta: 'Consulta', proveedor: 'Proveedor', trabajo: 'Trabajo', otro: 'Otro' };
  var mensajes = [], elegido = null, sinLeer = 0;
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto !== undefined && texto !== null) e.textContent = texto;
    return e;
  }
  function fecha(iso) {
    try { return new Date(iso).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'short', timeStyle: 'short' }); }
    catch (e) { return iso; }
  }
  function tam(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function aviso(t) {
    var a = $('aviso'); a.textContent = t; a.style.display = 'block';
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.style.display = 'none'; }, 2500);
  }
  function filtros() {
    var p = new URLSearchParams();
    if ($('q').value.trim()) p.set('q', $('q').value.trim());
    if ($('motivo').value) p.set('motivo', $('motivo').value);
    if ($('estado').value) p.set('estado', $('estado').value);
    return p.toString();
  }
  function api(ruta, opciones) {
    opciones = opciones || {};
    opciones.credentials = 'same-origin';
    return fetch(ruta, opciones).then(function (r) {
      if (r.status === 401 || r.status === 403) { location.reload(); throw new Error('sesion'); }
      return r.json();
    });
  }

  function cargar() {
    var f = filtros();
    $('exportar').href = '/admin/api/exportar.csv' + (f ? '?' + f : '');
    return api('/admin/api/mensajes' + (f ? '?' + f : '')).then(function (d) {
      mensajes = d.mensajes || []; sinLeer = d.sinLeer || 0;
      dibujarLista(); dibujarDetalle();
    }).catch(function (e) { if (e.message !== 'sesion') aviso('No se pudieron cargar los mensajes.'); });
  }

  function dibujarLista() {
    var l = $('lista'); l.textContent = '';
    $('contador').textContent = mensajes.length + ' mensaje' + (mensajes.length === 1 ? '' : 's') + ' · ' + sinLeer + ' sin leer en total';
    document.title = (sinLeer ? '(' + sinLeer + ') ' : '') + 'Mensajes · Estudio Berman';
    if (!mensajes.length) { l.appendChild(el('div', 'vacio', 'No hay mensajes con estos filtros.')); return; }
    mensajes.forEach(function (m) {
      var it = el('div', 'item' + (m.leido ? '' : ' nuevo') + (m.id === elegido ? ' activo' : ''));
      it.tabIndex = 0; it.setAttribute('role', 'button');
      var quien = el('div', 'quien');
      quien.appendChild(el('span', 'etiqueta ' + m.motivo, NOMBRES[m.motivo] || m.motivo));
      quien.appendChild(document.createTextNode(m.nombre));
      it.appendChild(quien);
      it.appendChild(el('div', 'cuando', fecha(m.creado)));
      it.appendChild(el('div', 'previa', (m.tiene_archivo ? '📎 ' : '') + m.mensaje));
      var abrir = function () { abrirMensaje(m.id); };
      it.addEventListener('click', abrir);
      it.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
      l.appendChild(it);
    });
  }

  function fila(dl, k, v) {
    if (!v) return;
    dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v));
  }

  function dibujarDetalle() {
    var d = $('detalle'); d.textContent = '';
    var m = mensajes.filter(function (x) { return x.id === elegido; })[0];
    if (!m) { d.appendChild(el('div', 'vacio', 'Elegí un mensaje de la lista para leerlo.')); return; }

    d.appendChild(el('h2', null, m.nombre));
    var sub = el('div'); sub.appendChild(el('span', 'etiqueta ' + m.motivo, NOMBRES[m.motivo] || m.motivo));
    sub.appendChild(document.createTextNode(fecha(m.creado))); d.appendChild(sub);

    var dl = el('dl');
    var mail = el('a', null, m.email); mail.href = 'mailto:' + m.email;
    dl.appendChild(el('dt', null, 'Email')); var dd = el('dd'); dd.appendChild(mail); dl.appendChild(dd);
    fila(dl, 'Teléfono', m.telefono); fila(dl, 'Empresa', m.empresa); fila(dl, 'Rubro', m.rubro);
    fila(dl, 'CUIT', m.cuit); fila(dl, 'Puesto o área', m.area);
    if (m.cv && /^https?:\/\//i.test(m.cv)) {
      var cv = el('a', null, m.cv); cv.href = m.cv; cv.target = '_blank'; cv.rel = 'noopener noreferrer nofollow';
      dl.appendChild(el('dt', null, 'Link al CV')); var d2 = el('dd'); d2.appendChild(cv); dl.appendChild(d2);
    }
    d.appendChild(dl);
    d.appendChild(el('div', 'mensaje', m.mensaje));

    var ac = el('div', 'acciones');
    if (m.tiene_archivo) {
      var a = el('a', 'boton primario', 'Descargar ' + (m.archivo_nombre || 'archivo') + ' (' + tam(m.archivo_tam || 0) + ')');
      a.href = '/admin/api/archivo/' + m.id; ac.appendChild(a);
    }
    var bl = el('button', null, m.leido ? 'Marcar como no leído' : 'Marcar como leído'); bl.type = 'button';
    bl.addEventListener('click', function () { marcar(m.id, !m.leido); });
    var bb = el('button', 'peligro', 'Borrar'); bb.type = 'button';
    bb.addEventListener('click', function () { borrar(m.id); });
    ac.appendChild(bl); ac.appendChild(bb); d.appendChild(ac);
  }

  function abrirMensaje(id) {
    elegido = id;
    var m = mensajes.filter(function (x) { return x.id === id; })[0];
    if (m && !m.leido) marcar(id, true, true); else { dibujarLista(); dibujarDetalle(); }
    if (window.innerWidth <= 820) $('detalle').scrollIntoView({ behavior: 'smooth' });
  }

  function marcar(id, leido, silencioso) {
    api('/admin/api/mensajes/' + id + '/leido', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ leido: leido })
    }).then(function () {
      var m = mensajes.filter(function (x) { return x.id === id; })[0];
      if (m) m.leido = leido ? 1 : 0;
      dibujarLista(); dibujarDetalle();
      if (!silencioso) aviso(leido ? 'Marcado como leído' : 'Marcado como no leído');
      cargarContadorSinLeer();
    }).catch(function (e) { if (e.message !== 'sesion') aviso('No se pudo guardar el cambio.'); });
  }

  function cargarContadorSinLeer() {
    api('/admin/api/mensajes?estado=nuevos').then(function (d) { sinLeer = (d.mensajes || []).length; dibujarLista(); });
  }

  function borrar(id) {
    if (!confirm('¿Borrar este mensaje y su archivo adjunto? No se puede deshacer.')) return;
    api('/admin/api/mensajes/' + id, { method: 'DELETE' }).then(function () {
      elegido = null; aviso('Mensaje borrado'); cargar();
    }).catch(function (e) { if (e.message !== 'sesion') aviso('No se pudo borrar.'); });
  }

  var espera;
  $('q').addEventListener('input', function () { clearTimeout(espera); espera = setTimeout(cargar, 300); });
  $('motivo').addEventListener('change', cargar);
  $('estado').addEventListener('change', cargar);
  $('actualizar').addEventListener('click', cargar);
  cargar();
  setInterval(function () { if (!document.hidden) cargar(); }, 60000);
})();
</script>
</body>
</html>`;
}
