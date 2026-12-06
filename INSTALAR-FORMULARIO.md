# Formulario de contacto + panel de mensajes (Cloudflare)

Qué hay y dónde está:

| Pieza | Archivo |
|---|---|
| Backend (recibe el formulario y sirve el panel) | `worker/index.js` |
| Página del panel `/admin` | `worker/admin.js` |
| Tabla de mensajes (D1) | `schema.sql` |
| Configuración de Cloudflare | `wrangler.jsonc` |
| Formulario del sitio | `docs/contacto.html` + `docs/js/formulario.js` |

Los mensajes se guardan en **D1** (base de datos), los adjuntos en **R2** (archivos). El panel `/admin` solo abre con **Cloudflare Access**:
entrás con tu mail, te llega un código y listo. Todo dentro del plan gratis.

---

## PARTE 1 · Probarlo en tu PC (Windows)

1. Abrí **PowerShell** y verificá Node: `node -v` (tiene que mostrar v18 o más; si dice que no existe, instalalo desde nodejs.org, versión LTS).
2. Entrá a la carpeta del proyecto: `cd C:\ruta\a\bermanestudio`
3. Instalá: `npm install`
4. Copiá el archivo de pruebas: `copy .dev.vars.example .dev.vars`
5. Creá la base local: `npm run db:local`
6. Arrancá: `npm run dev` (la primera vez descarga Wrangler, tarda un poco).
7. Abrí **http://localhost:8787/contacto** y mandá un mensaje (probá con "Quiero trabajar en el estudio" y un PDF adjunto).
8. Abrí **http://localhost:8787/admin**: ahí ves el mensaje, lo marcás, filtrás, exportás, etc.

Notas: el aviso `Unable to fetch the Request.cf object` es normal. Lo que mandes en local queda en una base local (carpeta `.wrangler`), no en Cloudflare.
`.dev.vars` desactiva la verificación de Access **solo en tu PC**; nunca lo subas (ya está en `.gitignore`).

---

## PARTE 2 · Ponerlo en Cloudflare (berman.cumorah.ar)

### Paso 1 · Crear el Worker `berman` y conectar el repo
1. Cloudflare > **Workers & Pages > Create application > Import a repository** y elegí el repo de Berman, rama `main`.
2. El nombre del proyecto tiene que ser exactamente `berman` (el mismo de `wrangler.jsonc`).
3. *Build command*: dejalo vacío (el sitio ya viene generado). *Deploy command*: `npx wrangler deploy`.
4. Si el primer deploy falla porque todavía no existe la base D1, es normal: hacé el paso 2 y volvé a desplegar.

### Paso 2 · Crear la base D1
1. **Storage & databases > D1 SQL database > Create database**, nombre exacto: `berman-mensajes`.
2. Copiá el **Database ID** y pegalo en `wrangler.jsonc` en lugar de `REEMPLAZAR-POR-EL-ID-DE-D1`.
3. Abrí la base > pestaña **Console**, pegá el contenido de `schema.sql` y ejecutalo.

### Paso 3 · Crear el bucket R2 (adjuntos)
**R2 Object Storage > Create bucket**, nombre exacto: `berman-adjuntos`.
R2 puede pedir una tarjeta para activarse; el plan gratis incluye 10 GB y no se cobra mientras no lo superes.
Por ahora el bloque `r2_buckets` está comentado en `wrangler.jsonc`: el formulario anda, pero avisa que los adjuntos no están disponibles. Para activarlos: creá el bucket y recién después sacá los `//` de ese bloque.

### Paso 4 · Subir los cambios
Copiá estos archivos a tu clon del repo, hacé commit y push a `main`. Cloudflare publica solo.

### Paso 5 · Proteger `/admin` con Access
1. Entrá a **https://one.dash.cloudflare.com** (Zero Trust). La primera vez te pide crear el equipo y elegir el plan **Free** (puede pedir tarjeta; no cobra).
2. **Access controls > Applications > Add an application > Self-hosted**.
3. Destinos (*Public hostname*): `berman.cumorah.ar` con ruta `admin`, y otro con ruta `admin/*`.
4. **Policy**: acción *Allow*, regla *Emails* con tu mail y el del cliente. Método de login: *One-time PIN*.
5. Guardá. Abrí la aplicación y copiá el **Application Audience (AUD) tag**.
6. Tu **dominio de equipo** está en *Settings > Custom pages* (algo como `miequipo.cloudflareaccess.com`).
7. Pegá los dos valores en `wrangler.jsonc`, en `ACCESS_TEAM_DOMAIN` (sin `https://`) y `ACCESS_AUD`, y subí el cambio.

Aunque Access fallara, `/admin` igual responde 403 si el pedido no trae una credencial válida de Access (el Worker la verifica).

### Paso 6 · Probar
- `https://berman.cumorah.ar/contacto` → enviá un mensaje.
- `https://berman.cumorah.ar/admin` → pide mail, llega el código, entrás y ves el mensaje.

---

## Para más adelante
- **Pasar al dominio del cliente:** cambiar `routes` en `wrangler.jsonc` y `url` en `config/sitio.json`, y agregar el dominio en la aplicación de Access.
- **Aviso por mail al cliente** con cada mensaje nuevo (queda para después).
- **Antispam extra (Turnstile):** hoy hay campo trampa y límite de 5 envíos por IP cada 10 minutos. Si llega spam, se suma Turnstile.
- **GitHub Pages:** el flujo "Generar páginas" sigue publicando allí, pero esa copia **no tiene formulario** (no hay Worker). La versión buena es la de Cloudflare.
