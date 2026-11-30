# Content-Security-Policy (CSP): por qué hoy no se aplica

**Decisión: no aplicar todavía.** Un CSP es una lista que le dice al navegador de dónde puede cargar scripts, imágenes,
videos y marcos. Se evaluó para este sitio y por ahora el riesgo de romperlo es mayor que lo que protege. Esta nota deja
registrado por qué y qué política quedaría lista para probar. Nada de esto está aplicado en el sitio.

## Por qué no

1. **No hay forma segura de probarlo en GitHub Pages.** GitHub Pages no permite configurar encabezados del servidor; solo
   queda un `<meta>` en cada página. Ese `<meta>` no soporta el modo "solo avisar" (*Report-Only*): o se aplica de verdad o
   no se aplica. Un valor mal puesto bloquea el formulario, el antispam o las estadísticas **sin mostrar ningún error visible**.
2. **Protege poco en este sitio.** Hay scripts escritos directamente dentro de la página que obligarían a permitir
   `'unsafe-inline'`, que es justo lo que le quita la mayor parte de su protección:
   - `docs/404.html` tiene 4 scripts internos (incluido `document.write`).
   - "Mis Favoritos" (`docs/js/favoritos-fondo.js`) arma la animación de fondo dentro de un marco (`iframe`) con un script
     creado en el momento; ese marco hereda la política de la página.
   - Hay estilos escritos dentro de las páginas y el mapa (Leaflet) también los crea al dibujarse.
3. **Un dato sin confirmar.** No está verificado a qué dirección exacta le manda los datos Umami en su versión nube: en las
   fuentes consultadas aparecen nombres distintos. Si la lista queda mal, la estadística deja de funcionar sin avisar.
4. **Cada cambio de proveedor obliga a tocar el CSP** (Umami, Plausible, GA4, Formspree, Turnstile, YouTube, mapas).
5. **Hay que poner el `<meta>` en las 52 páginas generadas** (cambiando `build.js`) y en las páginas fijas, y no se puede
   verificar en un navegador real desde acá.

## Qué sí protege hoy sin CSP
- El formulario tiene campo trampa (`_gotcha`) y Turnstile (falta activar la verificación en Formspree: ver
  `A-CONFIRMAR-POR-EL-DUENO.md`).
- El sitio es estático: no hay base de datos ni cuentas de usuarios.
- Fotos subidas al panel pierden los datos de ubicación y de la cámara.

## Política que quedaría lista para probar (NO aplicada, NO probada en navegador real)

```
default-src 'self';
script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://cloud.umami.is;
style-src 'self' 'unsafe-inline';
img-src 'self' data: https://tile.openstreetmap.org;
media-src 'self';
font-src 'self';
connect-src 'self' https://formspree.io https://challenges.cloudflare.com [DIRECCION DE ENVIO DE UMAMI: No confirmado];
frame-src https://challenges.cloudflare.com https://www.youtube.com https://www.google.com;
object-src 'none';
base-uri 'self';
form-action 'self'
```

Notas: `https://www.google.com` sale de la lista cuando el mapa de cada ficha pase de Google Maps a OpenStreetMap (ítem pendiente
de la Fase 2). Turnstile pide permitir su dirección en scripts y marcos según la documentación de Cloudflare. Para Turnstile y
Formspree, el sitio también necesita poder hacer envíos a ellos. Los enlaces a WhatsApp, Instagram, LinkedIn, etc. no se ven
afectados (son enlaces, no cargas).

## Cuándo conviene retomarlo
- Si el dominio pasa por **Cloudflare** (No confirmado que vaya a ser así), se pueden poner encabezados reales y probar en modo
  "solo avisar" antes de aplicar. Ahí sí vale la pena.
- Si se eliminan los scripts internos de `404.html` y se cambia cómo carga el fondo de Favoritos, se podría sacar
  `'unsafe-inline'` de los scripts y el CSP pasaría a proteger de verdad.
