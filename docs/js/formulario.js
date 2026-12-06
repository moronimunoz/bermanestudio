/* =========================================================
   FORMULARIO DE CONTACTO (se usa solo en contacto.html)
   - Motivo del mensaje: consulta, proveedor, trabajo u otro.
   - Según el motivo se muestran campos extra (empresa, rubro, CUIT, puesto, CV...).
   - Envío: al Worker de Cloudflare (data-endpoint="/api/contacto", ver INSTALAR-FORMULARIO.md) o, si está vacío,
     abriendo el programa de correo del visitante.
   ========================================================= */
(function () {
  const form = document.getElementById('form-contacto');
  const msg = document.getElementById('form-msg');
  if (!form || !msg) return;

  /* ---------- CONFIGURACIÓN: lo único que hay que tocar ---------- */

  // A qué correo llega cada tipo de mensaje cuando NO se usa Formspree (el plan B que abre el programa de correo).
  // Se dejan vacíos a propósito: no hay que guardar mails personales en el código. Si se usa este plan B,
  // completá cada uno con el mail de la empresa (ej: 'info@bermanestudio.com.ar'). Con Formspree activo no se usan.
  const CORREOS = {
    consulta: 'info@bermanestudio.com.ar',
    proveedor: 'info@bermanestudio.com.ar',
    trabajo: 'info@bermanestudio.com.ar',
    otro: 'info@bermanestudio.com.ar'
  };

  // Textos de cada motivo: prefijo del asunto, pregunta y ayuda del campo de mensaje.
  const MOTIVOS = {
    consulta: { prefijo: 'Consulta', pregunta: '¿En qué podemos ayudarte?', ayuda: 'Escribí tu consulta' },
    proveedor: { prefijo: 'Proveedor', pregunta: 'Contanos qué ofrecés', ayuda: 'Describí tus productos o servicios y tu experiencia en obra' },
    trabajo: { prefijo: 'Postulación', pregunta: 'Contanos sobre vos', ayuda: 'Tu experiencia, estudios y disponibilidad' },
    otro: { prefijo: 'Contacto', pregunta: '¿En qué podemos ayudarte?', ayuda: 'Escribí tu mensaje' }
  };

  // Campos que se agregan al cuerpo del mail (en este orden), con su nombre legible.
  const ETIQUETAS = {
    nombre: 'Nombre', email: 'Email', empresa: 'Empresa', rubro: 'Rubro', cuit: 'CUIT',
    telefono: 'Teléfono', area: 'Puesto o área de interés', cv: 'Link al CV'
  };

  /* ---------- Motivo: muestra u oculta los campos extra ---------- */

  const selector = form.elements.motivo;
  const etiquetaMensaje = form.querySelector('label[for="mensaje"]');
  const campoMensaje = form.elements.mensaje;
  const grupos = form.querySelectorAll('.campos-extra');

  const aplicarMotivo = () => {
    const m = MOTIVOS[selector.value] ? selector.value : 'consulta';
    etiquetaMensaje.textContent = MOTIVOS[m].pregunta;
    campoMensaje.placeholder = MOTIVOS[m].ayuda;
    grupos.forEach(g => {
      const ver = g.dataset.motivos.split(' ').includes(m);
      g.hidden = !ver;
      // Un campo deshabilitado no se valida ni se envía: así los ocultos no molestan
      g.querySelectorAll('input').forEach(i => { i.disabled = !ver; });
    });
  };

  selector.addEventListener('change', aplicarMotivo);

  // Vínculos que eligen el motivo (botones de las tarjetas o ?motivo=trabajo en la dirección)
  const pedido = new URLSearchParams(location.search).get('motivo');
  if (pedido && MOTIVOS[pedido]) selector.value = pedido;

  document.querySelectorAll('[data-motivo]').forEach(a =>
    a.addEventListener('click', () => {
      if (MOTIVOS[a.dataset.motivo]) { selector.value = a.dataset.motivo; aplicarMotivo(); }
    })
  );

  aplicarMotivo();

  /* ---------- Envío ---------- */

  const aviso = (texto, color) => { msg.textContent = texto; msg.style.color = color; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(form));      // los campos ocultos no entran

    if (datos._gotcha) return;                                  // campo trampa: solo lo completa un robot
    if (datos.mensaje.trim().length < 10) { aviso('El mensaje es muy corto.', 'crimson'); return; }
    if (datos.cuit && datos.cuit.replace(/\D/g, '').length !== 11) {
      aviso('El CUIT tiene que tener 11 números.', 'crimson'); return;
    }

    // Adjunto: se revisa el tamaño acá para avisar antes de subirlo (el servidor lo vuelve a revisar)
    if (datos.archivo && datos.archivo.size > 5 * 1024 * 1024) {
      aviso('El archivo supera los 5 MB. Probá con uno más liviano.', 'crimson'); return;
    }

    const motivo = MOTIVOS[datos.motivo] ? datos.motivo : 'consulta';
    const asunto = `[${MOTIVOS[motivo].prefijo}] ${datos.nombre} - desde la web`;
    const detalle = Object.keys(ETIQUETAS)
      .filter(k => datos[k] && datos[k].trim())
      .map(k => `${ETIQUETAS[k]}: ${datos[k].trim()}`)
      .join('\n');
    const cuerpo = `${datos.mensaje.trim()}\n\n${detalle}`;

    const endpoint = form.dataset.endpoint;

    // Sin Formspree: se abre el programa de correo del visitante con el mensaje armado
    if (!endpoint) {
      if (!CORREOS[motivo]) { aviso('El formulario todavía no está configurado. Por favor, llamanos por teléfono.', 'crimson'); return; }
      location.href = `mailto:${CORREOS[motivo]}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
      aviso('Se abrió tu programa de correo para enviar el mensaje.', 'green');
      return;
    }

    // Turnstile (solo si el formulario tiene el widget): hace falta que haya terminado la verificación
    const widget = form.querySelector('.cf-turnstile');
    if (widget && !datos['cf-turnstile-response']) {
      aviso('Esperá un segundo a que termine la verificación y probá de nuevo.', 'crimson');
      return;
    }

    // Con Formspree: el asunto del mail que reciben lleva el motivo entre corchetes
    const boton = form.querySelector('button[type="submit"]');
    const envio = new FormData(form);
    envio.append('_subject', asunto);

    boton.disabled = true;
    aviso('Enviando…', 'inherit');
    try {
      const r = await fetch(endpoint, { method: 'POST', body: envio, headers: { Accept: 'application/json' } });
      if (!r.ok) {
        let texto = '';
        try { texto = (await r.json()).error || ''; } catch (_) { /* sin detalle */ }
        throw new Error(texto || 'envio');
      }
      aviso('¡Gracias! Recibimos tu mensaje y te responderemos pronto.', 'green');
      if (typeof window.dyEvento === 'function') window.dyEvento('Formulario enviado', { motivo });   // js/analitica.js
      form.reset();
      aplicarMotivo();                                          // vuelve al motivo inicial y oculta los extras
    } catch (err) {
      const detalle = err.message && err.message !== 'envio' ? err.message + ' ' : '';
      aviso(detalle + 'No pudimos enviar el mensaje. Probá de nuevo en unos minutos' + (CORREOS.consulta ? ' o escribinos a ' + CORREOS.consulta : ' o llamanos por teléfono') + '.', 'crimson');
    } finally {
      boton.disabled = false;
      // El token de Turnstile sirve una sola vez: se pide uno nuevo para el próximo envío
      if (widget && window.turnstile) window.turnstile.reset(widget);
    }
  });
})();