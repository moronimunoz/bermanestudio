# Manual del administrador - Sitio del Estudio Berman

Para quien carga y cambia el contenido del sitio. No hace falta saber de programación. Todo se hace desde el **panel**:
https://app.pagescms.org (se entra con el usuario de GitHub). Ahí abrí el proyecto **el repositorio del sitio**.

> **Importante, para no asustarse:** cuando tocás **Guardar** en el panel, el cambio queda guardado al instante, pero el sitio
> recién lo muestra unos **5 a 6 minutos después**. Es normal. Para ver lo nuevo, actualizá la página con **Ctrl+F5** (en el
> celular, cerrá y volvé a abrir la página).

## 1. Qué podés cambiar desde el panel

En el menú del panel vas a ver estas secciones:

| Sección del panel | Para qué sirve |
|---|---|
| **Obras** | Cargar, cambiar u ocultar obras. |
| **Prensa** | Cargar, cambiar u ocultar notas de prensa. |
| **Cifras de la empresa** | Los números de la página Estudio (años de trayectoria, obras realizadas, m² construidos). |
| **Línea de tiempo (inicio)** | La línea de tiempo de la portada. |
| **Inicio · Orden de las secciones** | En qué orden se ven las secciones de la portada. |
| **Inicio · Proyecto destacado** | El proyecto grande que se muestra en la portada. |
| **Contacto (WhatsApp y mail)** | El número de WhatsApp (enciende el botón verde) y el mail que se muestra. |
| **Fotos de obras / de novedades / del proyecto destacado / Videos** | Las fotos que ya se subieron. |

**Lo que NO se cambia desde el panel** (hay que pedírselo a quien mantiene el sitio): teléfono, dirección y horario de la página
Contacto, los textos de la página Estudio y las fotos del slider de la portada.

## 2. Cargar una obra nueva

1. En el menú, entrá a **Obras** y tocá el botón para agregar una obra nueva.
2. Completá los datos. Los que tienen que estar sí o sí son **Nombre**, **Categoría** (Residencial, Comercial, Institucional o Industrial) y **Estado** (Próximo proyecto, En ejecución u Obra realizada). El resto es opcional, pero
   cuanto más completo, mejor se ve la ficha.
   - **Ubicación:** con este formato, con el punto medio: `Rosario · Santa Fe`. Con eso la obra aparece en el mapa de Obras.
   - **Dirección para el mapa** (opcional): si querés que el punto del mapa sea exacto, escribí calle, número, ciudad y provincia
     (ejemplo: `Av. Pellegrini 1234, Rosario, Santa Fe`).
   - **Dirección a mostrar:** es solo el texto que se lee debajo del mapa. No mueve el punto.
   - **Descripción:** el texto de la obra. Normalmente alcanza con un solo bloque.
   - **Descripción de la foto principal** (opcional): una frase que diga qué se ve en la foto (ejemplo: "Fachada restaurada del edificio
     con andamios retirados"). Ayuda a Google y a las personas que usan lector de pantalla.
3. **Fotos:** en **Galería de fotos** subí las fotos. La **primera** es la principal. Ver el punto 4 para las reglas.
4. **Publicada en el sitio:** si todavía no tenés las fotos o los datos, **desmarcalo**. La obra queda guardada pero no se ve (borrador).
   Cuando esté lista, lo marcás y guardás.
5. Tocá **Guardar**. En unos 5 a 6 minutos aparece en el sitio.

**Orden en el listado:** número más bajo = aparece primero. **Posición en la portada:** dejalo vacío si no es destacada; 1 = primera
obra de la portada, 2 = segunda, y así.

**Obras en varios lugares** (por ejemplo, plazas en distintos barrios): en **Ubicaciones extra** agregás cada lugar. Aparecen como pines
extra en el mapa de la página Obras y abren la misma obra.

## 3. Cargar una nota de prensa

1. Entrá a **Prensa** y agregá una nueva.
2. Completá **Título**, **Categoría**, **Fecha** y **Imagen principal** (son obligatorios).
3. **Bajada (resumen corto):** una o dos líneas. Es lo que se ve en Google.
4. **Texto de la nota:** el cuerpo. Normalmente alcanza con un solo bloque.
5. Si querés, sumá **Fotos adicionales** y **Videos**.
6. **Publicada en el sitio:** desmarcalo si todavía no está lista para salir.
7. **Guardar.**

La portada puede mostrar las 4 notas más nuevas (hoy esa sección está oculta porque hay una sola nota; se activa en *Inicio · Orden de las secciones*). Si completás **Posición en la portada** en alguna, la portada muestra solo las que
tengan número (1 a 4).

## 4. Fotos: reglas que evitan errores

- Formato **.jpg** (o .png).
- **Máximo 2 MB por foto.** Si pesa más, el panel da error: achicala antes en https://squoosh.app (es gratis y se usa desde el navegador).
- No hace falta cambiarles el nombre: el panel les pone uno propio para que dos fotos nunca se pisen.
- El sitio prepara solo las versiones livianas. Con muchas fotos, la publicación puede tardar más de 6 minutos.
- Para cambiar la foto de la tarjeta del listado o la de fondo de la ficha, usá los campos opcionales **Foto de la tarjeta del listado** y
  **Foto de fondo de la ficha**. Si los dejás vacíos, se usa la primera foto de la galería.

## 5. Videos

**Los videos no se pueden subir desde el panel** (pesan demasiado). Para un video nuevo:

1. Subilo a YouTube.
2. Copiá solo el **código** del video: es lo que viene después de `v=` en la dirección (en `youtube.com/watch?v=Hg_EGB0ZTkc`, el código
   es `Hg_EGB0ZTkc`).
3. En la obra o nota, en **Videos**, pegá ese código en **Código de YouTube**. Dejá vacío el campo "Archivo de video".
4. Si el video es vertical (tipo Reels), tildá **Es vertical**.

## 6. Cómo se publica y qué esperar

- **Normal:** guardás en el panel y el sitio se actualiza solo en unos 5 a 6 minutos (el sistema espera 4 minutos por si seguís
  guardando cosas, y después arma y publica).
- **Si querés publicar ya, sin esperar:** entrá a GitHub, pestaña **Actions** > **Generar páginas** > **Run workflow** > **Run workflow**.
- **Para ver cómo va:** en esa misma pestaña **Actions** aparece cada publicación. **Verde** = salió bien. **Rojo** = hubo un problema:
  no toques nada más y avisale a quien mantiene el sitio, pasándole el nombre de lo último que guardaste.
- Cada cambio queda registrado con fecha y autor. Eso sirve para recuperar cosas (ver el punto 8).

## 7. Cambiar el WhatsApp y el mail de contacto

1. Panel > **Contacto (WhatsApp y mail)**.
2. **Número de WhatsApp:** celular de Argentina, con este formato: `549` + código de área sin el 0 + número sin el 15. Ejemplo:
   `5493415551234`. Si queda vacío o con otro formato, el botón verde de WhatsApp **no aparece** (no es un error). Más detalle en `GUIA-WHATSAPP.md`.
3. **Correo electrónico:** es el mail que se muestra en la página Contacto. Si lo dejás vacío, el sitio no muestra ningún mail.
4. **Guardar.** Esto también publica solo.

## 8. Si borraste algo o te equivocaste

Nada se pierde del todo: GitHub guarda el historial de cada cambio. Para recuperar una obra, una nota o una foto borrada:
avisale a quien mantiene el sitio con **el nombre** y **más o menos el día** en que existía. Se puede volver atrás y se revisa antes
de publicar.

Para evitar sustos: **no borres** una obra que solo querés ocultar. Desmarcá **Publicada en el sitio** y queda guardada.

## 9. Cosas que conviene saber

- **Borradores:** hoy hay obras guardadas sin publicar (la mayoría sin fotos reales). La lista de lo que le falta a cada una está en
  `BORRADORES-PENDIENTES.md`.
- **La cifra "Obras realizadas"** (sección **Cifras de la empresa**) se escribe a mano y **no se actualiza sola** con las obras cargadas.
- **Dirección del sitio (dominio):** no se toca desde el panel. Ver `PUBLICAR-EN-DOMINIO.md`.
- **No confirmado:** los nombres exactos de los botones del panel (Pages CMS puede mostrarlos en inglés, por ejemplo para agregar o borrar).
  Si alguno no coincide con lo que dice este manual, avisá.

## 10. Quién puede qué

- La configuración del panel (qué campos tiene cada sección) la puede cambiar **solo el administrador**, que es el usuario de GitHub
  dueño del proyecto.
- Las personas invitadas por mail no pueden cambiar esa configuración. *No confirmado:* exactamente qué otras cosas pueden hacer; si
  vas a invitar a alguien, probalo primero con un cambio chico.
