/* =========================================================
   ESTUDIO BERMAN - JavaScript
   ========================================================= */

// ---------- 1. Menú hamburguesa en móviles ----------
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('nav');

if (toggle && nav) {
  // Abre o cierra el menú y deja el botón en sintonía (☰ cerrado, ✕ abierto)
  const estadoMenu = (abierto) => {
    nav.classList.toggle('abierto', abierto);
    toggle.setAttribute('aria-expanded', abierto);
    toggle.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    toggle.textContent = abierto ? '✕' : '☰';
  };

  toggle.addEventListener('click', () => estadoMenu(!nav.classList.contains('abierto')));

  // Cerrar el menú al tocar un link
  nav.querySelectorAll('a').forEach(link =>
    link.addEventListener('click', () => estadoMenu(false))
  );

  // Cerrar con la tecla Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('abierto')) estadoMenu(false);
  });
}

// ---------- 2. Sombra del header al bajar ----------
const header = document.getElementById('header');
if (header) {
  const sombra = () => header.classList.toggle('con-sombra', window.scrollY > 10);
  window.addEventListener('scroll', sombra, { passive: true });
  sombra();
}

// ---------- 4. Animación de aparición al hacer scroll (la de antes) ----------
const observer = new IntersectionObserver((entradas) => {
  entradas.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  });
}, { threshold: 0.15 });

document.querySelectorAll('.reveal').forEach(el => {
  el.classList.add('oculto');
  observer.observe(el);
});

// ---------- 5. Resaltar en el menú la sección que se está viendo ----------
const linksMenu = document.querySelectorAll('.nav a[href^="#"]');
const secciones = [...linksMenu]
  .map(l => document.querySelector(l.getAttribute('href')))
  .filter(Boolean);

if (secciones.length) {
  const espia = new IntersectionObserver((entradas) => {
    entradas.forEach(e => {
      if (e.isIntersecting) {
        linksMenu.forEach(l =>
          l.classList.toggle('activo', l.getAttribute('href') === '#' + e.target.id)
        );
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });

  secciones.forEach(s => espia.observe(s));
}

// ---------- 7. Año automático en el footer ----------
const anio = document.getElementById('anio');
if (anio) anio.textContent = new Date().getFullYear();

// ---------- 8. Filtros de obras y novedades ----------
// Controles que filtran: botones .filtro (data-filtro="valor") y desplegables .filtro-select.
// Cada uno lleva data-grupo="categoria" (sin grupo se usa "estado") y cada tarjeta guarda su valor
// en data-<grupo> (ej. data-categoria="salud"). Los grupos se combinan entre sí.
// También se puede entrar con un filtro ya aplicado: obras.html?categoria=salud
const botonesFiltro = document.querySelectorAll('.filtro');
const selectsFiltro = document.querySelectorAll('.filtro-select');

if (botonesFiltro.length || selectsFiltro.length) {
  const tarjetas = document.querySelectorAll('.grid .obra-card');
  const vacio = document.getElementById('sin-resultados');
  const contador = document.getElementById('contador-obras');       // opcional: "17 obras"
  const etiquetas = document.getElementById('filtros-activos');     // opcional: filtros aplicados
  const borrar = document.getElementById('borrar-filtros');          // opcional: botón "Borrar filtros"
  const grupoDe = el => el.dataset.grupo || 'estado';
  const activos = {};                                                // grupo -> valor elegido

  // Buscador de texto (solo obras.html): busca en nombre, ubicación, dirección, comitente y categoría. Cada tarjeta guarda
  // ese texto, sin tildes ni mayúsculas, en data-busqueda (lo arma js/obras-lista.js). Con varias palabras deben estar todas.
  const buscador = document.getElementById('buscador-obras');
  const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let textoBusqueda = '';      // lo escrito, para mostrarlo
  let palabras = [];           // lo escrito, normalizado y separado en palabras
  const fijarBusqueda = valor => {
    textoBusqueda = String(valor || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    palabras = normalizar(textoBusqueda).split(' ').filter(Boolean);
  };
  // Etiqueta "Búsqueda: «texto» ✕" junto a los filtros aplicados
  const etiquetaBusqueda = () => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'etiqueta-filtro';
    b.setAttribute('aria-label', 'Quitar la búsqueda: ' + textoBusqueda);
    b.append('Búsqueda: «' + textoBusqueda + '» ');
    const x = document.createElement('span');
    x.setAttribute('aria-hidden', 'true');
    x.textContent = '✕';
    b.appendChild(x);
    b.addEventListener('click', () => { buscador.value = ''; fijarBusqueda(''); aplicar(); buscador.focus(); });
    li.appendChild(b);
    return li;
  };

  // Texto (y punto de color, si lo tiene) del filtro elegido, para mostrarlo como etiqueta
  const datosDe = (g, v) => {
    const b = [...botonesFiltro].find(x => grupoDe(x) === g && x.dataset.filtro === v);
    if (b) return { texto: b.textContent.trim(), punto: b.querySelector('.punto') };
    const s = [...selectsFiltro].find(x => grupoDe(x) === g);
    const o = s && [...s.options].find(x => x.value === v);
    const punto = null;
    return { texto: o ? o.textContent.trim() : v, punto };
  };

  const aplicar = () => {
    botonesFiltro.forEach(b => {
      const activo = (activos[grupoDe(b)] || 'todos') === b.dataset.filtro;
      b.classList.toggle('activo', activo);
      // Las opciones de un desplegable (role="option") usan aria-selected; los botones sueltos, aria-pressed
      b.setAttribute(b.getAttribute('role') === 'option' ? 'aria-selected' : 'aria-pressed', activo);
    });
    selectsFiltro.forEach(s => { s.value = activos[grupoDe(s)] || 'todos'; });

    // Categoría "Favoritos" (la agrega js/obras-lista.js): solo las obras marcadas con el corazón
    const soloFavoritas = activos.categoria === 'favoritos' && window.Favoritos;
    const favoritas = soloFavoritas ? window.Favoritos.get() : [];
    if (vacio) {
      if (!vacio.dataset.textoBase) vacio.dataset.textoBase = vacio.textContent.trim().replace(/\s+/g, ' ');
      vacio.textContent = soloFavoritas && !favoritas.length
        ? 'Todavía no marcaste obras favoritas. Tocá el corazón de una obra para guardarla acá.'
        : textoBusqueda
          ? 'No encontramos obras para «' + textoBusqueda + '». Probá con otra palabra o borrá los filtros.'
          : vacio.dataset.textoBase;
    }

    let visibles = 0;
    tarjetas.forEach(t => {
      const oculta = Object.entries(activos).some(([g, v]) => {
        if (v === 'todos') return false;
        if (g === 'categoria' && v === 'favoritos') return !favoritas.includes(t.dataset.id);
        return t.dataset[g] !== v;
      }) || (palabras.length > 0 && !palabras.every(p => (t.dataset.busqueda || '').includes(p)));
      t.classList.toggle('filtrada', oculta);
      if (!oculta) visibles++;
    });
    if (vacio) vacio.hidden = visibles > 0;
    if (contador) contador.textContent = visibles === 1 ? '1 obra' : visibles + ' obras';

    const elegidos = Object.entries(activos).filter(([, v]) => v !== 'todos');
    if (borrar) borrar.hidden = !(elegidos.length || textoBusqueda);
    if (etiquetas) {
      etiquetas.replaceChildren(...(textoBusqueda ? [etiquetaBusqueda()] : []), ...elegidos.map(([g, v]) => {
        const { texto, punto } = datosDe(g, v);
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'etiqueta-filtro';
        b.setAttribute('aria-label', 'Quitar filtro: ' + texto);
        if (punto) b.appendChild(punto.cloneNode());
        b.append(texto + ' ');
        const x = document.createElement('span');
        x.setAttribute('aria-hidden', 'true');
        x.textContent = '✕';
        b.appendChild(x);
        b.addEventListener('click', () => { activos[g] = 'todos'; aplicar(); });   // quita solo este filtro
        li.appendChild(b);
        return li;
      }));
    }
    // Con buscador (obras.html), la dirección guarda la búsqueda y los filtros: así se puede compartir el resultado.
    // "Favoritos" no se guarda (es personal de cada navegador) y los demás datos de la dirección (ej. ?vista=) no se tocan.
    if (buscador) {
      const url = new URL(location.href);
      const poner = (clave, valor) => (valor ? url.searchParams.set(clave, valor) : url.searchParams.delete(clave));
      poner('q', textoBusqueda);
      ['categoria', 'tipo', 'estado'].forEach(g => {
        const v = activos[g];
        poner(g, v && v !== 'todos' && !(g === 'categoria' && v === 'favoritos') ? v : '');
      });
      if (url.href !== location.href) history.replaceState(null, '', url);
    }
    document.dispatchEvent(new CustomEvent('filtros-aplicados'));   // lo escucha js/mapa-obras.js
  };

  botonesFiltro.forEach(b => b.addEventListener('click', () => {
    activos[grupoDe(b)] = b.dataset.filtro;
    aplicar();
  }));
  selectsFiltro.forEach(s => s.addEventListener('change', () => {
    activos[grupoDe(s)] = s.value;
    aplicar();
  }));
  if (borrar) borrar.addEventListener('click', () => {
    Object.keys(activos).forEach(g => { activos[g] = 'todos'; });
    if (buscador) { buscador.value = ''; fijarBusqueda(''); }
    aplicar();
  });
  if (buscador) {
    buscador.addEventListener('input', () => { fijarBusqueda(buscador.value); aplicar(); });
    buscador.addEventListener('keydown', e => {
      if (e.key === 'Escape' && buscador.value) { buscador.value = ''; fijarBusqueda(''); aplicar(); }
    });
  }

  // Filtro que llega por la dirección (ej. obras.html?categoria=patrimonio)
  const params = new URLSearchParams(location.search);
  botonesFiltro.forEach(b => {
    if (params.get(grupoDe(b)) === b.dataset.filtro) activos[grupoDe(b)] = b.dataset.filtro;
  });
  selectsFiltro.forEach(s => {
    const v = params.get(grupoDe(s));
    if (v && [...s.options].some(o => o.value === v)) activos[grupoDe(s)] = v;
  });
  // Búsqueda que llega por la dirección (ej. obras.html?q=hospital)
  if (buscador && params.get('q')) { buscador.value = params.get('q').slice(0, 80); fijarBusqueda(buscador.value); }
  // Cambió la vista (Lista / Mapa) o se marcó o quitó un favorito: se recalcula lo que se ve
  document.addEventListener('vista-cambio', aplicar);
  document.addEventListener('favoritos-cambiaron', () => {
    if (activos.categoria === 'favoritos') aplicar();
  });
  // Vínculos viejos: obras.html?vista=favorito equivale a la categoría Favoritos
  if (params.get('vista') === 'favorito' && [...selectsFiltro].some(s => [...s.options].some(o => o.value === 'favoritos'))) {
    activos.categoria = 'favoritos';
  }
  aplicar();
}

// ---------- 9. Portada: el texto se desvanece cuando la página lo va tapando ----------
// Sirve para la portada del inicio (.hero) y para las franjas con foto de las demás páginas (.page-hero--img)
const heroSec = document.querySelector('.hero, .page-hero--img');
const heroTxt = document.querySelector('.hero-contenido, .page-hero--img > .contenedor');

// Franjas con foto: la foto es fija; acá se le da la posición y el alto exactos de la franja
if (heroSec && heroSec.classList.contains('page-hero--img')) {
  const calzarFoto = () => {
    heroSec.style.setProperty('--arriba-hero', (heroSec.getBoundingClientRect().top + window.scrollY) + 'px');
    heroSec.style.setProperty('--alto-hero', heroSec.offsetHeight + 'px');
  };
  new ResizeObserver(calzarFoto).observe(heroSec);
  calzarFoto();
}

if (heroSec && heroTxt) {
  let esperando = false;

  const desvanecer = () => {
    // "tope" = donde queda frenado el texto (lo define el CSS: top de .hero-contenido)
    const tope = parseFloat(getComputedStyle(heroTxt).top) || 0;
    // "margen" = separación entre el botón y la franja (lo define el CSS: padding-bottom de .hero)
    const margen = parseFloat(getComputedStyle(heroSec).paddingBottom) || 0;
    const finPortada = heroSec.getBoundingClientRect().bottom;   // dónde termina la portada en pantalla
    const opacidad = (finPortada - margen - tope) / (heroTxt.offsetHeight || 1);
    heroTxt.style.opacity = Math.min(1, Math.max(0, opacidad));
    esperando = false;
  };

  window.addEventListener('scroll', () => {
    if (!esperando) { esperando = true; requestAnimationFrame(desvanecer); }
  }, { passive: true });
  window.addEventListener('resize', desvanecer);
  desvanecer();
}

// Video de portada.
//  - Se carga recién cuando la página terminó de cargar (no compite con lo importante).
//  - En pantallas chicas usa una versión liviana (portada-movil.mp4, ~1,5 MB en vez de ~4,7 MB).
//  - Con "ahorro de datos", conexión 2G/3G o "reducir movimiento" no se descarga: queda la foto de portada.
//  - Se pausa cuando ya no se ve la portada (ahorra batería y datos).
const videoPortada = document.querySelector('.slides video[data-src]');
if (videoPortada) {
  const conexion = navigator.connection || {};
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conexionLenta = conexion.saveData === true || /(^|-)(2g|3g)$/.test(conexion.effectiveType || '');

  if (!sinMovimiento && !conexionLenta) {
    const cargarVideo = () => {
      const chico = window.matchMedia('(max-width: 760px)').matches;
      videoPortada.src = (chico && videoPortada.dataset.srcMovil) || videoPortada.dataset.src;
      videoPortada.load();
      videoPortada.play().catch(() => { });
    };
    if (document.readyState === 'complete') cargarVideo();
    else window.addEventListener('load', cargarVideo, { once: true });

    if (heroSec) {
      new IntersectionObserver(([e]) => {
        if (!videoPortada.src) return;                     // todavía no se cargó
        if (e.isIntersecting) videoPortada.play().catch(() => { });
        else videoPortada.pause();
      }).observe(heroSec);
    }
  }
}

// ---------- Email de contacto protegido contra spam ----------
// El mail sale de config/sitio.json ("correo"), que build.js copia a js/sitio-data.js.
// Hoy el bloque del mail está comentado en contacto.html; para mostrarlo: descomentarlo y completar "correo".
const enlaceEmail = document.getElementById('email-contacto');
const correoContacto = ((window.SITIO && window.SITIO.correo) || '').trim();

if (enlaceEmail && correoContacto) {
  enlaceEmail.href = 'mailto:' + correoContacto;
  enlaceEmail.textContent = correoContacto;
}

// ---------- Botón flotante de WhatsApp ----------
// Se muestra SOLO si config/sitio.json tiene un número en "whatsapp" (ver GUIA-WHATSAPP.md). Sin número, no aparece.
(function () {
  const sitio = window.SITIO || {};
  if (!/^[1-9]\d{9,14}$/.test(sitio.whatsapp || '') || document.querySelector('.whatsapp-flotante')) return;
  const boton = document.createElement('a');
  boton.className = 'whatsapp-flotante';
  boton.href = 'https://wa.me/' + sitio.whatsapp + (sitio.whatsappMensaje ? '?text=' + encodeURIComponent(sitio.whatsappMensaje) : '');
  boton.target = '_blank';
  boton.rel = 'noopener';
  boton.setAttribute('aria-label', 'Escribinos por WhatsApp');
  boton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-2-1-.9.7a3.5 3.5 0 0 1-1.7-1.7l.7-.9-1-2z"/></svg><span>WhatsApp</span>';
  document.body.appendChild(boton);
})();

/* ---------- Portada: pasa sola las fotos del slider (cada 6 s, con puntos para elegir) ---------- */
(function () {
  const fotos = document.querySelectorAll('.hero .slides .slide');
  const puntos = document.querySelectorAll('.hero .hero-dots button');
  if (fotos.length < 2) return;
  let actual = 0, reloj = null;
  const ir = n => {
    actual = (n + fotos.length) % fotos.length;
    fotos.forEach((f, i) => f.classList.toggle('activa', i === actual));
    puntos.forEach((p, i) => p.classList.toggle('activo', i === actual));
  };
  const arrancar = () => { clearInterval(reloj); reloj = setInterval(() => ir(actual + 1), 6000); };
  puntos.forEach((p, i) => p.addEventListener('click', () => { ir(i); arrancar(); }));
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) arrancar();
})();
