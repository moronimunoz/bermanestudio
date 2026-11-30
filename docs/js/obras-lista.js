/* Arma las tarjetas de obras a partir de obras-data.js. Se usa en dos páginas:
   - obras.html (#lista-obras): todas las obras, más los filtros (categoría, tipo y el desplegable de estado).
   - index.html (#obras-destacadas): solo las obras que tienen "destacada" en OBRAS.
     destacada: true  -> aparece (en el orden en que está escrita en OBRAS)
     destacada: 1, 2… -> aparece y el número define el orden (1 va primera) */
(function () {
  if (typeof OBRAS === 'undefined') return;

  // Orden de las categorías en el desplegable (las que no figuren acá van al final, por orden alfabético).
  // No importa si se escriben con mayúsculas o tildes distintas: se compara sin esas diferencias.
  const ORDEN_CATEGORIAS = ['Educación', 'Salud', 'Patrimonio', 'Viviendas', 'Comunidad', 'Espacio público',
    'Infraestructura', 'Industrial', 'Comercial', 'Institucional'];

  // Texto del punto de color de la esquina, según el estado de la obra
  const ESTADOS = { inicio: 'Próximo proyecto', obra: 'En ejecución', terminado: 'Obra realizada' };

  // Evita que comillas o símbolos en un texto rompan el HTML de un atributo
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  // "Espacio público" -> "espacio-publico" (valor que usan los filtros y los vínculos ?categoria=...)
  const slug = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');

  // Texto para el buscador de obras.html: "Escuela N° 12 · Gálvez" -> "escuela n 12 galvez" (sin tildes, mayúsculas ni signos)
  const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const textoBusqueda = o => normalizar([o.nombre, o.ubicacion, o.direccion, o.comitente, o.categoria].filter(Boolean).join(' '));

  // Ciudad de la obra: "Rosario · Santa Fe" -> "Rosario"
  const plano = t => String(t || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const ciudad = o => String(o.ubicacion || '').split(/\s*·\s*/)[0].trim();

  // Texto alternativo de la foto de la tarjeta: el que se escribió en el panel (campo "Descripción de la foto")
  // o, si está vacío, uno armado con el nombre y la ciudad
  const textoAlt = o => o.alt || `Obra ${o.nombre}${o.categoria ? ' (' + o.categoria + ')' : ''}${ciudad(o) ? ', ' + ciudad(o) : ''}`;

  // "casa/01.jpg" -> "casa/01-sm.webp" (la crea optimizar-imagenes.js)
  const chica = ruta => ruta.replace(/\.(jpe?g|png|webp)$/i, '-sm.webp');

  // i = posición en la lista: las primeras se cargan enseguida, el resto a medida que se baja
  const tarjeta = (o, i) => {
    const carpeta = 'img/obras/' + (o.carpeta ? o.carpeta + '/' : '');
    const foto = carpeta + (o.miniatura || (o.fotos && o.fotos[0]) || '');
    const estado = ESTADOS[o.estado]
      ? `<span class="punto punto--${o.estado}" role="img" aria-label="${ESTADOS[o.estado]}" title="${ESTADOS[o.estado]}"></span>`
      : '';

    return `
      <article class="obra-card reveal" data-id="${esc(o.id)}" data-categoria="${slug(o.categoria)}" data-tipo="${o.tipo}" data-estado="${o.estado}" data-busqueda="${esc(textoBusqueda(o))}">
        <a href="obra-${o.id}.html">
          <div class="obra-img">
            ${estado}
            <img src="${chica(foto)}" alt="${esc(textoAlt(o))}" width="640" height="427" loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" onerror="this.onerror=null;this.src='${esc(foto)}'">
            <div class="obra-etiquetas">
              <span class="tag">${o.categoria}</span>
              ${o.tipo === 'colaboracion' ? '<span class="tag-ut" title="Unión Transitoria" aria-label="Unión Transitoria">UT</span>' : ''}
            </div>
          </div>
          <div class="obra-cuerpo">
            <span class="obra-extracto-cat">${o.categoria}</span>
            <h3>${o.nombre}</h3>
            ${(o.ubicacion || o.direccion) ? `<p class="obra-lugar"><svg class="icon"><use href="#i-pin"/></svg> ${esc(o.ubicacion || o.direccion)} <svg class="icon obra-flecha"><use href="#i-flecha"/></svg></p>` : '<p class="obra-lugar obra-lugar--vacio"><svg class="icon obra-flecha"><use href="#i-flecha"/></svg></p>'}
            <p class="obra-extracto">${esc(plano(o.resumen))}</p>
            <span class="obra-ver">Ver proyecto <svg class="icon"><use href="#i-flecha"/></svg></span>
          </div>
        </a>
        ${window.Favoritos ? window.Favoritos.boton(o.id, 'fav-btn--tarjeta') : ''}
      </article>`;
  };

  // Las fichas de obra (obra.js) usan la misma tarjeta para las obras relacionadas
  window.tarjetaObra = tarjeta;
  window.textoAltObra = textoAlt;

  // ---------- obras.html: listado completo + opciones del desplegable de categoría ----------
  const lista = document.getElementById('lista-obras');
  if (lista) {
    lista.innerHTML = OBRAS.map(tarjeta).join('');

    const selector = document.getElementById('filtro-categoria');
    if (selector) {
      const lugar = c => { const i = ORDEN_CATEGORIAS.findIndex(o => slug(o) === slug(c)); return i < 0 ? 999 : i; };
      // Una opción por categoría, aunque en los datos esté escrita con mayúsculas o tildes distintas
      const categorias = new Map();
      OBRAS.forEach(o => { if (!categorias.has(slug(o.categoria))) categorias.set(slug(o.categoria), o.categoria); });
      [...categorias.values()]
        .sort((a, b) => lugar(a) - lugar(b) || a.localeCompare(b, 'es'))
        .forEach(c => selector.insertAdjacentHTML('beforeend', `<option value="${slug(c)}">${c}</option>`));

      // "Favoritos": primera opción después de "Todas las categorías". Solo aparece si la persona marcó alguna obra
      // (o mientras está elegida, para que no desaparezca de golpe al quitar el último corazón).
      // El filtrado en sí lo hace js/main.js; sirve tanto para la lista como para el mapa.
      const opcionFavoritos = () => {
        const hay = window.Favoritos && window.Favoritos.get().length > 0;
        let op = selector.querySelector('option[value="favoritos"]');
        if (hay && !op) {
          op = new Option('Favoritos', 'favoritos');
          selector.insertBefore(op, selector.options[1] || null);
        } else if (!hay && op && selector.value !== 'favoritos') {
          op.remove();
        }
      };
      opcionFavoritos();
      document.addEventListener('favoritos-cambiaron', opcionFavoritos);   // js/favoritos.js
    }
  }

  // ---------- obras.html: desplegable de Estado ----------
  // El HTML trae las opciones como botones .filtro (data-grupo="estado"); el filtrado lo hace js/main.js.
  // Acá solo se abre/cierra la lista, se maneja el teclado y se muestra en el botón la opción elegida
  // (con su puntito de color). Se actualiza cada vez que main.js avisa que cambiaron los filtros
  // (al elegir una opción, al quitar la etiqueta, con "Borrar filtros" o si se entra con ?estado=obra).
  const desplegable = document.getElementById('desplegable-estado');
  if (desplegable) {
    const boton = desplegable.querySelector('.desplegable-boton');
    const panel = desplegable.querySelector('.desplegable-lista');
    const valor = desplegable.querySelector('.desplegable-valor');
    const opciones = [...panel.querySelectorAll('[role="option"]')];
    const elegida = () => opciones.find(o => o.classList.contains('activo')) || opciones[0];

    const abrir = () => {
      panel.hidden = false;
      desplegable.classList.add('abierto');
      boton.setAttribute('aria-expanded', 'true');
      elegida().focus();
    };
    const cerrar = (devolverFoco) => {
      if (panel.hidden) return;
      panel.hidden = true;
      desplegable.classList.remove('abierto');
      boton.setAttribute('aria-expanded', 'false');
      if (devolverFoco) boton.focus();
    };

    boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar(false)));
    boton.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (panel.hidden) abrir(); }
    });

    // Elegir una opción: main.js aplica el filtro; acá solo se cierra la lista
    panel.addEventListener('click', e => { if (e.target.closest('[role="option"]')) cerrar(true); });
    panel.addEventListener('keydown', e => {
      const i = opciones.indexOf(document.activeElement);
      const ir = n => { e.preventDefault(); opciones[(n + opciones.length) % opciones.length].focus(); };
      if (e.key === 'ArrowDown') ir(i + 1);
      else if (e.key === 'ArrowUp') ir(i - 1);
      else if (e.key === 'Home') ir(0);
      else if (e.key === 'End') ir(opciones.length - 1);
      else if (e.key === 'Escape') { e.preventDefault(); cerrar(true); }
      else if (e.key === 'Tab') cerrar(false);
    });

    // Clic (o toque) fuera del desplegable
    document.addEventListener('click', e => { if (!desplegable.contains(e.target)) cerrar(false); });

    // Muestra en el botón la opción elegida, con su punto de color si lo tiene
    const mostrarElegida = () => {
      const op = elegida();
      const punto = op.querySelector('.punto');
      valor.replaceChildren(...(punto ? [punto.cloneNode()] : []), op.querySelector('.desplegable-texto').textContent);
    };
    document.addEventListener('filtros-aplicados', mostrarElegida);   // lo dispara js/main.js
    mostrarElegida();
  }

  // ---------- index.html: obras destacadas ----------
  const destacadas = document.getElementById('obras-destacadas');
  if (destacadas) {
    const orden = d => (typeof d === 'number' ? d : 99);
    destacadas.innerHTML = OBRAS
      .filter(o => o.destacada)
      .sort((a, b) => orden(a.destacada) - orden(b.destacada))
      .map(tarjeta).join('');
  }
})();