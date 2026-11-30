/* Dibuja la página de una obra a partir de obras-data.js
   Se usa así: obra.html?id=casa-m */
(function () {
  const main = document.getElementById('detalle');
  // En las páginas generadas por build.js el id viene en <body data-id>; en obra.html?id=... viene de la dirección
  const id = document.body.dataset.id || new URLSearchParams(location.search).get('id');
  const o = OBRAS.find(x => x.id === id);

  if (!o) {
    main.innerHTML = `<section class="contenedor ficha"><h1>Obra no encontrada</h1>
      <p><a href="obras.html" class="link-flecha">Volver a Obras <svg class="icon"><use href="#i-flecha"/></svg></a></p></section>`;
    return;
  }

  document.title = `${o.nombre} | Estudio Berman`;

  // Las páginas generadas por build.js ya traen su canonical; solo se agrega si falta (obra.html?id=...)
  if (!document.querySelector('link[rel="canonical"]')) {
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = new URL('obra-' + o.id + '.html', location.href).href;   // la página generada, sin dominio fijo
    document.head.appendChild(canonical);
  }

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    const limpiar = t => t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const resumen = o.resumen
      ? limpiar(o.resumen)
      : (o.descripcion && o.descripcion[0])
        ? limpiar(o.descripcion[0])
        : `${o.categoria}${o.ubicacion ? ' en ' + o.ubicacion : ''}. Obra del Estudio Berman`;
    metaDesc.setAttribute('content', `${o.nombre}: ${resumen}`.slice(0, 155));
  }

  // ---------- Utilidades de texto ----------
  const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const texto = t => String(t || '').replace(/<[^>]*>/g, '').trim();
  const sinPunto = t => texto(t).replace(/[\s.]+$/, '');
  // "Septiembre, 2023 - Finalizado." -> "Septiembre, 2023" (lo de "Finalizado" ya lo dice el estado)
  const limpiarPlazo = t => sinPunto(t).replace(/\s*[-–—]\s*finalizad[oa]$/i, '').replace(/\s*[-–—]\s*$/, '');

  // ---------- Estado ----------
  // Solo se avisa (etiqueta junto a la categoría) cuando la obra todavía no está terminada.
  const etiquetaEstado = { inicio: 'Próximo proyecto', obra: 'En ejecución' }[o.estado];
  const chipEstado = etiquetaEstado ? `<span class="chip chip--estado chip--estado-${o.estado}">${etiquetaEstado}</span>` : '';

  // ---------- Ubicación: "Ciudad · Provincia" -> dos líneas ----------
  const [ubiPrincipal, ...ubiResto] = texto(o.ubicacion).split(/\s*·\s*/);
  const ubicacion = { valor: ubiPrincipal, sub: ubiResto.join(' · ') };

  // ---------- Datos técnicos ----------
  // Se muestran en dos columnas, sin íconos propios: cada dato es una línea de texto.
  // Orden: primero las líneas de "Otros datos" del panel (ahí se cargan pisos, departamentos, etc. con su emoji),
  // y después Año, Superficie, Plazo y Comitente, si la obra los tiene.
  // El sitio entrega Año, Superficie y Plazo dentro de la lista "datos" ("Superficie: 4.000 m²");
  // acá se sacan de la lista para ordenarlos y no repetirlos.
  const buscar = nombre => {
    const re = new RegExp('^\\s*' + nombre + '\\s*:\\s*', 'i');
    const hallado = (o.datos || []).find(d => re.test(texto(d)));
    return hallado ? texto(hallado).replace(re, '') : '';
  };
  const restoDatos = (o.datos || []).filter(d => !/^\s*(superficie|plazo|a[ñn]o)\s*:/i.test(texto(d)));
  const comitente = sinPunto(o.comitente);
  const superficie = sinPunto(o.superficie || buscar('superficie'));
  const plazo = limpiarPlazo(o.plazo || buscar('plazo'));
  const anio = sinPunto(o.anio || buscar('año'));

  // Si alguien ya escribió esa línea a mano en "Otros datos" (por ejemplo "📅 Año: 2010"), no se repite la automática
  const sinSimbolos = t => texto(t).replace(/^[^\p{L}\p{N}]+/u, '');
  const yaCargado = nombre => restoDatos.some(d => new RegExp('^' + nombre + '\\s*:', 'i').test(sinSimbolos(d)));
  const datosTec = restoDatos.map(d => `<li>${d}</li>`);
  if (anio && !yaCargado('a[ñn]o')) datosTec.push(`<li>Año: ${esc(anio)}</li>`);
  if (superficie && !yaCargado('superficie')) datosTec.push(`<li>Superficie: ${esc(superficie)}</li>`);
  if (plazo && !yaCargado('plazo')) datosTec.push(`<li>Plazo: ${esc(plazo)}</li>`);
  if (comitente && !yaCargado('comitente')) datosTec.push(`<li class="obra-datos-ancho">Comitente: ${esc(comitente)}</li>`);

  // ---------- Columna de texto ----------
  // La descripción viene del panel como HTML; los saltos de línea (<br>) se vuelven párrafos separados
  const parrafos = (o.descripcion || [])
    .map(p => p.replace(/^\s*<p[^>]*>|<\/p>\s*$/gi, '').replace(/(?:<br\s*\/?>\s*)+/gi, '</p><p>'))
    .filter(p => texto(p))
    .map(p => `<p>${p}</p>`).join('');

  // Campo opcional "espacios" (lista de textos): se muestra como etiquetas. Si la obra no lo tiene, no aparece.
  const espacios = Array.isArray(o.espacios) && o.espacios.length
    ? `<h3>Espacios equipados</h3><ul class="obra-etiquetas">${o.espacios.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : '';

  const lista = datosTec.length ? `<h3>Datos técnicos</h3><ul class="obra-datos">${datosTec.join('')}</ul>` : '';

  const textoHtml = (parrafos ? `<h2>Descripción</h2>${parrafos}` : '') + espacios + lista;

  // ---------- Galería ----------
  // crearGaleria (js/visor.js) elige el diseño según la cantidad de fotos: 1, 2, 3 o 4 y más (con el "+N" azul)
  const base = 'img/obras/' + (o.carpeta ? o.carpeta + '/' : '');
  const altBase = o.nombre + (ubicacion.valor ? ', ' + ubicacion.valor : '');   // "Casa M, Rosario" + ", foto 3 de 12"
  const fotos = crearGaleria(o.fotos, base, altBase, 'ficha');

  // ---------- Dirección y mapa ----------
  // Mapa: usa las coordenadas que calcula build.js (o.coords) y, si la obra está en varios lugares, puntos_extra.
  // Se dibuja con Leaflet + OpenStreetMap, igual que el mapa de obras.html (no usa Google Maps embebido).
  const coordValida = c => Array.isArray(c) && c.length === 2 && isFinite(c[0]) && isFinite(c[1]);
  const puntosMapa = [];
  if (coordValida(o.coords)) puntosMapa.push({ coords: o.coords, aprox: !!o.aprox, lugar: '' });
  (o.puntos_extra || []).forEach(p => { if (coordValida(p.coords)) puntosMapa.push({ coords: p.coords, aprox: !!p.aprox, lugar: p.nombre || '' }); });
  const textoMapa = o.mapa || o.ubicacion || '';
  const avisoAprox = puntosMapa.length && puntosMapa.every(p => p.aprox) ? '<p class="mapa-aprox">Ubicación aproximada</p>' : '';
  const esCodigoPlus = /^[A-Z0-9]{4,}\+[A-Z0-9]{2,}/.test(o.mapa || '');   // "X98V+JHG ..." no es una dirección legible
  const sonCoordenadas = /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(o.mapa || '');

  // "Av. Wheelwright 1771" + ciudad. En el encabezado va con la ciudad ("Av. Wheelwright 1771, Rosario");
  // en el bloque de ubicación, con ciudad y provincia ("Av. Wheelwright 1771, Rosario, Santa Fe").
  // Si la dirección ya trae la ciudad escrita no se repite.
  const normal = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const calle = (o.direccion && o.direccion.trim()) || ((o.mapa && !esCodigoPlus && !sonCoordenadas) ? o.mapa.trim() : '');
  const lugarCompleto = [ubiPrincipal, ...ubiResto].filter(Boolean).join(', ');       // "Rosario, Santa Fe"
  const traeCiudad = !!calle && (!ubiPrincipal || normal(calle).includes(normal(ubiPrincipal)));
  const direccionHero = calle ? (traeCiudad ? calle : [calle, ubiPrincipal].filter(Boolean).join(', ')) : lugarCompleto;
  const direccionUbicacion = calle ? (traeCiudad ? calle : [calle, lugarCompleto].filter(Boolean).join(', ')) : lugarCompleto;

  // Google Maps solo como enlace externo (no se incrusta): "Ver en Google Maps" y "Cómo llegar"
  const consultaGoogle = (sonCoordenadas || esCodigoPlus) ? o.mapa : (direccionUbicacion || textoMapa);
  const enlaceGoogle = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(consultaGoogle);
  const enlaceLlegar = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(consultaGoogle);

  const tipoArq = { residencial: 'residencial', comercial: 'comercial', institucional: 'institucional', industrial: 'industrial' }[normal(o.categoria || '')];
  const leyendaArte = `Un ícono de la arquitectura${tipoArq ? ' ' + tipoArq : ''}${ubiPrincipal ? ' en ' + ubiPrincipal : ''}.`;
  const FLECHA = '<svg class="icon" aria-hidden="true"><use href="#i-flecha"/></svg>';
  const EXTERNO = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

  const bloqueUbicacion = textoMapa ? `<section class="obra-ubicacion${puntosMapa.length ? '' : ' obra-ubicacion--sin-mapa'}" aria-labelledby="ubicacion-titulo">
      ${puntosMapa.length ? `<div class="obra-ubicacion-mapa"><div class="mapa-ficha" id="mapa-ficha" role="region" aria-label="Mapa: ${esc(o.nombre)}"></div><a class="obra-ubicacion-google" href="${esc(enlaceGoogle)}" target="_blank" rel="noopener noreferrer">Ver en Google Maps ${EXTERNO}</a></div>` : ''}
      <div class="obra-ubicacion-info">
        <h2 id="ubicacion-titulo">Ubicación</h2>
        ${direccionUbicacion ? `<p class="mapa-direccion">${esc(direccionUbicacion)}</p>` : ''}
        ${avisoAprox}
        <a class="obra-ubicacion-llegar" href="${esc(enlaceLlegar)}" target="_blank" rel="noopener noreferrer">Cómo llegar ${FLECHA}</a>
      </div>
      <div class="obra-ubicacion-arte" aria-hidden="true">
        <p>${esc(leyendaArte)}</p>
        <img src="img/ilustracion-edificio.webp" alt="" width="840" height="572" loading="lazy" decoding="async">
      </div>
    </section>` : '';

  const videos = crearVideos(o.video, o.nombre, 'img/obras/');
  const tituloVideo = [].concat(o.video || []).length > 1 ? 'Videos' : 'Video';
  // ---------- Obras relacionadas (las calcula build.js) y navegación anterior / siguiente ----------
  const parecidas = (o.relacionadas || []).map(rid => OBRAS.find(x => x.id === rid)).filter(Boolean);
  const relacionadas = parecidas.length && window.tarjetaObra
    ? `<section class="obra-bloque obra-relacionadas"><h2>Descubrí más proyectos</h2><div class="grid">${parecidas.map(r => window.tarjetaObra(r, 99)).join('')}</div></section>`
    : '';

  // El orden es el del listado de obras.html; después de la última se vuelve a la primera
  const lugar = OBRAS.findIndex(x => x.id === o.id);
  const vecina = paso => OBRAS[(lugar + paso + OBRAS.length) % OBRAS.length];
  const enlaceVecina = (r, rel, rotulo) => {
    const texto = `<span class="obra-nav-texto"><small>${rotulo}</small><b>${esc(r.nombre)}</b></span>`;
    const flecha = '<svg class="icon" aria-hidden="true"><use href="#i-flecha"/></svg>';
    return `<a class="obra-nav-${rel === 'prev' ? 'prev' : 'next'}" href="obra-${esc(r.id)}.html" rel="${rel}">${rel === 'prev' ? flecha + texto : texto + flecha}</a>`;
  };
  const navegacion = OBRAS.length > 2
    ? `<nav class="obra-nav" aria-label="Seguir viendo obras">${enlaceVecina(vecina(-1), 'prev', 'Obra anterior')}<a class="obra-nav-todas" href="obras.html">Todas las obras</a>${enlaceVecina(vecina(1), 'next', 'Obra siguiente')}</nav>`
    : `<p class="ficha-volver"><a href="obras.html" class="link-flecha">Volver a todas las obras <svg class="icon"><use href="#i-flecha"/></svg></a></p>`;

  const bloque = (titulo, html, extra) => html ? `<section class="obra-bloque"><h2>${titulo}${extra ? `<span>${extra}</span>` : ''}</h2>${html}</section>` : '';

  // Banda final: invita a contactar al estudio
  const bandaContacto = `<section class="obra-contacto" aria-label="Contacto">
      <div>
        <p class="obra-contacto-rotulo">¿Tenés un proyecto en mente?</p>
        <h2>Hablemos de tu próximo proyecto.</h2>
        <p>Estamos para asesorarte y convertir tus ideas en realidad.</p>
      </div>
      <a href="contacto.html" class="btn btn--oscuro" data-evento="Consulta por obra similar">Contactar al estudio ${FLECHA}</a>
    </section>`;

  // Encabezado: dirección con ícono y resumen corto (el resumen sale del campo "Resumen" de la obra)
  const resumenHero = texto(String(o.resumen || '').replace(/<br\s*\/?>/gi, ' ')).replace(/\s+/g, ' ');
  const PIN_SOLIDO = '<svg class="obra-hero-pin" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>';

  main.innerHTML = `
    <section class="page-hero page-hero--obra">
      <div class="contenedor">
        <p class="migas migas--volver"><a href="obras.html">${FLECHA} Volver a obras</a></p>
        <div class="chips"><span class="chip">${o.categoria}</span>${o.tipo === 'colaboracion' ? '<span class="chip chip--ut" title="Unión Transitoria" aria-label="Unión Transitoria">UT</span>' : ''}${chipEstado}</div>
        <h1>${o.nombre}</h1>
        ${direccionHero ? `<p class="obra-hero-dir">${PIN_SOLIDO}<span>${esc(direccionHero)}</span></p>` : ''}
        ${resumenHero ? `<p class="obra-hero-resumen">${esc(resumenHero)}</p>` : ''}
      </div>
    </section>
    <div class="contenedor obra-pagina">
      <div class="obra-cuerpo obra-cuerpo--sin-barra${textoHtml ? '' : ' obra-cuerpo--sin-texto'}${fotos ? '' : ' obra-cuerpo--solo'}">
        ${textoHtml ? `<div class="obra-texto">${textoHtml}</div>` : ''}
        ${fotos ? `<div class="obra-galeria">${fotos}</div>` : ''}
      </div>
      ${bloque(tituloVideo, videos)}
      ${bloqueUbicacion}
      ${relacionadas}
      ${bandaContacto}
      ${navegacion}
    </div>`;

  // El orden de las elementos se definen dentro de este section de arriba
  // Foto de fondo en la franja del título (portada, o si no la primera foto de la galería)
  const hero = main.querySelector('.page-hero');
  const primera = main.querySelector('.galeria button');
  const portada = o.portada ? `img/obras/${o.portada}` : (primera && primera.dataset.orig);
  if (hero && portada) {
    hero.classList.add('page-hero--img');
    hero.insertAdjacentHTML('afterbegin', '<div class="hero-fondo"></div>');
    ponerFondo(hero.querySelector('.hero-fondo'), portada);   // js/visor.js: versión grande, o la original si falta
  }

  // ---------- Mapa de la ficha (Leaflet + OpenStreetMap, guardado en vendor/leaflet/) ----------
  // Leaflet se descarga recién cuando el mapa está por entrar en pantalla. Si falla, queda el enlace a OpenStreetMap.
  const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>';
  function iniciarMapaFicha(lienzo, puntos) {
    const cargarCss = () => new Promise((ok, falla) => {
      if (document.querySelector('link[href$="vendor/leaflet/leaflet.css"]')) return ok();
      const c = document.createElement('link');
      c.rel = 'stylesheet'; c.href = 'vendor/leaflet/leaflet.css';
      c.onload = () => ok(); c.onerror = () => falla(new Error('css'));
      document.head.appendChild(c);
    });
    const cargarJs = () => new Promise((ok, falla) => {
      if (window.L) return ok(window.L);
      const s = document.createElement('script');
      s.src = 'vendor/leaflet/leaflet.js';
      s.onload = () => ok(window.L); s.onerror = () => falla(new Error('js'));
      document.head.appendChild(s);
    });
    const dibujar = L => {
      const sinAnimacion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const mapa = L.map(lienzo, { scrollWheelZoom: false, zoomAnimation: !sinAnimacion, fadeAnimation: !sinAnimacion, markerZoomAnimation: !sinAnimacion });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      }).addTo(mapa);
      puntos.forEach(p => {
        const icono = L.divIcon({
          className: 'pin-wrap',
          html: `<span class="pin-ficha${p.aprox ? ' pin-ficha--aprox' : ''}">${PIN}</span>`,
          iconSize: [34, 34], iconAnchor: [17, 17]
        });
        const titulo = o.nombre + (p.lugar ? ' - ' + p.lugar : '');
        L.marker(p.coords, { icon: icono, title: titulo, alt: titulo, keyboard: false }).addTo(mapa);
      });
      if (puntos.length === 1) mapa.setView(puntos[0].coords, puntos[0].aprox ? 13 : 16);
      else mapa.fitBounds(L.latLngBounds(puntos.map(p => p.coords)), { padding: [30, 30], maxZoom: 16 });
      // La rueda del mouse hace zoom solo después de hacer clic en el mapa (si no, atrapa el scroll de la página)
      mapa.on('click', () => mapa.scrollWheelZoom.enable());
      lienzo.addEventListener('mouseleave', () => mapa.scrollWheelZoom.disable());
    };
    let empezo = false;
    const empezar = () => {
      if (empezo) return;
      empezo = true;
      Promise.all([cargarCss(), cargarJs()]).then(r => dibujar(r[1])).catch(() => {
        lienzo.innerHTML = '<p class="mapa-error">No se pudo cargar el mapa. Podés verlo en OpenStreetMap con el enlace de abajo.</p>';
      });
    };
    if ('IntersectionObserver' in window) {
      const vigia = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { vigia.disconnect(); empezar(); } }, { rootMargin: '300px' });
      vigia.observe(lienzo);
    } else empezar();
  }
  const lienzoMapa = main.querySelector('#mapa-ficha');
  if (lienzoMapa && puntosMapa.length) iniciarMapaFicha(lienzoMapa, puntosMapa);

  //Visor de fotos ampliadas (con flechas y puntos: js/visor.js)
  iniciarVisor(main.querySelectorAll('.galeria button'));
})();