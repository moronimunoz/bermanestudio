# Cómo funciona el sitio del Estudio Berman (con panel Pages CMS)

**Contenido** (se edita desde el panel, https://app.pagescms.org):
- `content/obras/*.json` · `content/novedades/*.json` · `content/empresa/cifras.json` · `content/inicio/*.json` (orden de secciones y proyecto destacado) · `content/paginas/estudio.json` y `contacto.json` (textos y fotos de las páginas Estudio y Contacto)
- Las fotos y videos que se suben van a `docs/img/obras/`, `docs/img/novedades/`, `docs/img/paginas/` (fotos de Estudio y Contacto) y `docs/video/`.

**Publicación:** guardar en el panel (obras, novedades, fotos), o subir un cambio de código, páginas, fotos, videos o PDF,
**publica solo**: el flujo "Generar páginas" espera 4 minutos antes de armar el sitio (lo que se guarde mientras tanto sale en la misma
publicación; lo que llegue después sale en una segunda corrida). También se puede correr a mano, sin espera (pestaña *Actions* >
*Generar páginas* > *Run workflow*). El flujo optimiza las fotos,
ubica las obras nuevas en el mapa, corre `build.js` (regenera las páginas de cada obra/novedad, `docs/js/obras-data.js`,
`docs/js/novedades-data.js`, las cifras de `docs/estudio.html`, el sitemap y el robots) y GitHub Pages lo publica.
Desde el guardado tarda unos 5 a 6 minutos (4 de espera y 1 a 2 de armado y publicación; en el navegador, Ctrl+F5 para ver lo último).

**No editar a mano:** `docs/js/obras-data.js`, `docs/js/novedades-data.js`, `docs/js/sitio-data.js`, las páginas `obra-*.html` / `novedad-*.html`
y las carpetas `docs/img/og/` (se pisan en cada corrida). Los datos de antes de la migración ya no están en el proyecto: se recuperan del historial de Git (`git checkout bba5af8 -- legacy`).

**Dirección del sitio y datos de la empresa (`config/sitio.json`):** de ahí salen la dirección pública (canonical de todas
las páginas, sitemap, robots, vista previa al compartir) y los datos de la empresa que se publican para buscadores
(nombre, teléfono, dirección, horario, redes). Mientras `url` esté vacía se usa la de GitHub Pages del repositorio.
**Para conectar el dominio propio:** ver `PUBLICAR-EN-DOMINIO.md` (paso a paso). En resumen: completar `url`
(ej. `https://bermanestudio.com.ar`, sin barra final), cargar el dominio en *Settings > Pages* y apuntar el DNS. No hace falta
crear `docs/CNAME`: con publicación por Actions, GitHub lo ignora. Un solo cambio de `url` actualiza todas las páginas.
Las páginas fijas (inicio, obras, prensa, estudio, contacto) toman su `<title>` y `description` del propio HTML;
`build.js` completa el bloque entre `<!-- SEO:inicio -->` y `<!-- SEO:fin -->` (no editarlo a mano).

**WhatsApp y mail de contacto:** también salen de `config/sitio.json` (`empresa.whatsapp`, `empresa.whatsapp_mensaje` y `empresa.correo`);
`build.js` los copia a `docs/js/sitio-data.js` y `docs/js/main.js` los usa. **Sin número en `whatsapp`, el botón flotante no aparece.**
Para encenderlo cuando haya un número oficial: `GUIA-WHATSAPP.md`. El mail de la página Contacto está comentado en `contacto.html`
y solo se muestra si se lo descomenta y se completa `correo`. Las cuentas de Formspree, Turnstile y Umami (hoy personales) se pasan
a la empresa con `CUENTAS-DE-LA-EMPRESA.md`.

**Buscador de obras (`obras.html`):** busca mientras se escribe, sin distinguir mayúsculas ni tildes, en nombre, ubicación, dirección,
comitente y categoría; con varias palabras deben aparecer todas. Se combina con los filtros (el mapa, el contador y las etiquetas lo siguen)
y la dirección guarda la búsqueda y los filtros (`obras.html?q=hospital&categoria=salud`) para poder compartir el resultado. El texto
de cada obra para buscar lo arma `docs/js/obras-lista.js` (`data-busqueda`) y la lógica está en `docs/js/main.js` (sección "Filtros").

**Borradores:** una obra o novedad con "Publicada en el sitio" desmarcado queda guardada pero no se ve en la página. Para ver qué le falta a cada obra en borrador: `node scripts/listar-borradores.js` (o con `--guardar`, que escribe `BORRADORES-PENDIENTES.md`; la lista se vuelve a generar a mano).

## Funciones agregadas (mapa, analítica, cifras, 404, tipografía)

**Mapa de obras.** En `obras.html` el botón *Mapa* muestra las obras sobre OpenStreetMap (Leaflet, guardado en `docs/vendor/leaflet/`; no necesita clave). Se ubica cada obra así: coordenadas escritas en *Dirección para el mapa* → código de Google (`X98V+JHG ...`) → dirección (se busca en OpenStreetMap una sola vez y queda en `scripts/geocache.json`) → centro de la ciudad de *Ubicación* (se marca como "aproximada"). Para afinar una obra, completá bien *Dirección para el mapa* en el panel. Lo hacen `scripts/ubicaciones.js` y `scripts/geocodificar.js`; si OpenStreetMap no responde, se publica igual.

**Obras relacionadas y anterior/siguiente.** Las calcula `build.js` (misma categoría, ciudad y tipo) y las dibuja `docs/js/obra.js`.

**Video de portada y peso del sitio.** El video del inicio se carga por JS cuando la página terminó de cargar (`docs/js/main.js`):
en pantallas de hasta 760 px usa `docs/video/portada-movil.mp4` (~1,5 MB) y en las demás `docs/video/portada.mp4` (~4,7 MB). Con
"ahorro de datos", conexión 2G/3G o "reducir movimiento" no se descarga y se ve la foto de portada. **Si se cambia el video, hay que
reemplazar los dos.** Para generar la versión de celulares: `ffmpeg -i portada.mp4 -vf scale=854:-2 -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -an -movflags +faststart portada-movil.mp4`.
Los videos de obras y novedades se cargan solo al apretar *play* (`preload="metadata"`). Para que un mismo video no quede guardado dos veces,
las obras y novedades pueden apuntar al mismo archivo de `docs/video/`.
**Archivos sin uso:** `node scripts/limpiar-medios.js` muestra qué fotos y videos de `docs/img/obras`, `docs/img/novedades` y `docs/video`
no usa ninguna obra ni novedad (no borra nada); con `--aplicar` los borra (queda en el historial de Git); con `--sin-videos` deja los videos y toca solo fotos. Revisar la lista antes: un video
sin uso puede ser uno que falta vincular a su obra.

**Ordenar las fotos de obras por carpeta:** el panel guarda las fotos nuevas sueltas en `docs/img/obras/`, con nombre al azar, y con el tiempo se desordenan. Para ordenarlas, una carpeta por obra, está el flujo *Ordenar fotos de obras* (pestaña *Actions* > *Ordenar fotos de obras* > *Run workflow*; usa `organizar-fotos.js`).
**Probalo siempre primero con "aplicar" SIN tildar**: solo muestra en el registro lo que movería y no cambia nada. Con "aplicar" tildado mueve las fotos, corrige las rutas en `content/obras/*.json`, regenera el sitio y guarda todo (queda en el historial de Git).

**Analítica.** Está **apagada** hasta que el Estudio tenga su cuenta propia (Umami, Plausible o GA4): se configura en `docs/js/analitica.js` (`CONFIG.proveedor`, `CONFIG.dominios` y el ID de la cuenta). No mide en pruebas locales ni con "No rastrear" activado.

**Cifras y línea de tiempo del inicio.** Salen del panel: *Cifras de la empresa* (casilla "Mostrar en el inicio") y *Línea de tiempo (inicio)*. `build.js` reescribe lo que está entre las marcas `<!-- ...:inicio -->` y `<!-- ...:fin -->` de `docs/index.html`: no las borres.

**Secciones del inicio (orden, Novedades destacadas y Proyecto destacado).** Desde el panel hay dos entradas nuevas:
- *Inicio · Orden de las secciones*: se arrastran las secciones (Obras destacadas, Estudio, Prensa destacada y Proyecto destacado) para cambiar en qué posición aparecen en el inicio. Con la casilla *Mostrar en el inicio* desmarcada la sección se oculta sin borrarse. La franja oscura de trayectoria siempre queda al final.
- *Inicio · Proyecto destacado*: rótulo, título, texto, foto de la izquierda, botón (texto, enlace y si abre en pestaña nueva) y hasta 4 logos para el panel de la derecha (se ven uno debajo del otro; sin logos el panel no se muestra). Tiene el mismo diseño que *Estudio*. Las fotos y logos que se suban van a `docs/img/destacado/` y se optimizan solos como el resto.
- *Novedades destacadas*: salen las 4 novedades más nuevas. Para elegir cuáles, completá *Posición en la portada* (1, 2, 3, 4) en las novedades que quieras: si hay alguna con número, la portada muestra solo esas, en ese orden.

`build.js` arma esto en `docs/index.html` entre las marcas `<!-- SECCIONES:inicio -->`, `<!-- SECCION-...:inicio -->` y `<!-- PROYECTO:inicio -->`: no las borres. Como el resto de los cambios del panel, se ve en el sitio cuando se publica (Actions > *Generar páginas* > *Run workflow*).

**Mis Favoritos (inicio) y su fondo animado.** Arriba de las demás secciones del inicio hay una sección "Mis Favoritos" que muestra hasta 4 obras que la persona marcó con el corazón (se guardan en su navegador, no en el servidor). Si no marcó ninguna, la sección no se ve. La dibuja `docs/js/favoritos-inicio.js`; no depende del panel ni de `build.js`.
- **Cambiar el fondo animado:** guardá el `.js` de la animación como `docs/js/fondo/favoritos.js` (reemplaza al que está) y subilo. No hay que tocar nada más: se carga sin modificarlo dentro de un marco a la medida de la sección (`docs/js/favoritos-fondo.js`), así que sirve tanto una animación de pantalla completa (ej. Milky Way) como una pensada para una sección (ej. `docs/js/fondo/fuego.js`), y nunca puede aparecer en otra parte de la página.
- Para volver a una anterior (ej. el fuego), copiá ese archivo encima de `favoritos.js`.
- El texto de la sección es blanco: está pensado para fondos oscuros. Si una animación tiene fondo claro, ajustá `--favoritos-texto` y `--favoritos-fondo` al principio del bloque "Mis Favoritos" de `docs/css/inicio.css`.
- La animación solo se descarga cuando hay favoritos y se pausa cuando la sección no está en pantalla.

**Página 404.** `docs/404.html` calcula sola la raíz del sitio, así que sirve en github.io y en bermanestudio.com.ar.

**Tipografía.** Poppins se sirve desde `docs/fonts/` (ya no se pide a Google Fonts).

**Texto alternativo de fotos.** En cada obra se puede escribir *Descripción de la foto principal*; si está vacío se arma con el nombre y la ciudad.

## Ficha de cada obra (obra.html / js/obra.js)

- **Encabezado:** categoría (y "En ejecución" / "Próximo proyecto" si la obra no está terminada), nombre, dirección con ícono de ubicación y el *Resumen corto* de la obra. La dirección sale de *Dirección a mostrar* (si no trae la ciudad, se agrega la de *Ubicación*). El corazón y el botón de compartir quedan abajo a la derecha del encabezado.
- **Descripción y Datos técnicos** (columna izquierda): *Datos técnicos* se muestra en dos columnas, sin íconos propios. Primero van las líneas de *Otros datos* (ahí se cargan pisos, departamentos, etc., con su emoji: `🏢 18 pisos`), después Año, Superficie, Plazo y Comitente si existen. Si en *Otros datos* se escribe una línea que empieza con Año, Superficie, Plazo o Comitente, no se repite la automática.
- **Galería** (columna derecha, `crearGaleria` en `js/visor.js`, modo `ficha`): se adapta sola a la cantidad de fotos y respeta su orden. 1 foto: ocupa todo el espacio. 2: mitad y mitad. 3: una grande y dos apiladas a la derecha. 4 o más: una grande y tres apiladas; la tercera de la derecha es la 4.ª foto con una capa azul que dice `+N` (N = fotos totales − 3). Todas las fotos se abren en el visor. El diseño está en `docs/css/obra.css` (`.galeria--ficha-1` a `-4`). Las novedades siguen con su galería de siempre.
- **Ubicación** (franja horizontal): mapa de OpenStreetMap con el marcador de la obra, dirección, enlace *Cómo llegar* y *Ver en Google Maps* (Google Maps es solo un enlace externo, no se incrusta) e ilustración decorativa `docs/img/ilustracion-edificio.webp` (se puede reemplazar por otro dibujo con el mismo nombre). El marcador sale de *Dirección para el mapa* (ver más arriba).

## Fotos
- Subí fotos **.jpg, .jpeg o .png** desde el panel. El selector del panel solo muestra esas.
- Cada foto nueva se **achica solita** a 2400 px como máximo, se endereza si el celular la guardó girada y se le
  **borra la ubicación GPS y los datos de la cámara** (el repositorio es público). Las fotos viejas no se tocan.
- Por cada foto se crean automáticamente las versiones livianas `-sm.webp` (640 px) y `-lg.webp` (1600 px), y para las
  portadas la imagen de vista previa al compartir (`docs/img/og/...`, 1200 x 630). Hasta que terminan (1 a 3 minutos),
  el sitio muestra la foto original.
- Si se elimina una foto, sus versiones livianas se borran solas.
- Si una foto está dañada, la corrida de Actions muestra un aviso amarillo con el nombre del archivo.
- Rehacer todas las versiones livianas a mano: `npm install` y `node optimizar-imagenes.js --forzar`.

## Seguridad, recuperación y respaldos
- El repositorio es **público**: todo lo que está en él (incluidos borradores y `content/`) se puede leer. No guardar acá nada privado.
- Todo cambio queda en el historial de GitHub (pestaña *Commits*): nada se pierde. Para recuperar un archivo o una foto borrada,
  abrir `https://raw.githubusercontent.com/TU-USUARIO/TU-REPOSITORIO/<código-del-commit>/<ruta-del-archivo>` con el código de un commit anterior.
- Copia fuera de GitHub: *Code > Download ZIP* en la página principal del repositorio, guardada cada tanto en el Drive de la empresa.
- Detalle completo en el "Manual del administrador": `MANUAL-ADMINISTRADOR.md`.

## Formulario de contacto y panel de mensajes (Cloudflare)
El formulario ya no usa Formspree: envía a `/api/contacto`, un Worker (`worker/index.js`) que guarda los mensajes en D1 y los adjuntos en R2.
El cliente los ve en `/admin` (protegido con Cloudflare Access): ver, marcar leído, filtrar por motivo, borrar y exportar a CSV.
Instalación y pruebas locales: `INSTALAR-FORMULARIO.md`.

## Textos de las páginas Estudio y Contacto
Se editan desde el panel en **Página · Estudio** y **Página · Contacto** (títulos, frases, presentación, tarjetas, dirección, teléfono, textos del formulario,
fotos y el título/descripción que ve Google). `build.js` los vuelca en `docs/estudio.html` y `docs/contacto.html` entre las marcas
`<!-- HERO:inicio -->`, `DESCRIPCION`, `TARJETAS`, `FORM-TITULO`, `FORM-IMG`, `FORM-TEXTO` y `FORM-BOTON`: **no borrar esas marcas** y no editar a mano lo que hay entre ellas.
El texto con formato solo conserva párrafos, negrita, cursiva, listas y enlaces (`https`, `mailto`, `tel`); lo demás se descarta. "Más de N años" se actualiza solo con la cifra de años.
La dirección de la página Estudio es `/estudio` (la vieja `/nosotros` redirige: `docs/_redirects`). Los archivos internos `css/nosotros.css`, `js/nosotros.js` y `img/nosotros.jpg` conservan su nombre.
