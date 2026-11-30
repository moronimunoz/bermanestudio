# Publicar el sitio con el dominio propio

Todo lo que depende de la dirección (canonical, sitemap, robots, vista previa al compartir, datos para Google) sale de **un solo
campo**: `url` en `config/sitio.json`. Mientras no esté cargado, el sitio se ve en la dirección de GitHub Pages del repositorio.

> **Hosting:** el sitio está pensado para publicarse con GitHub Pages (opción A). Si el Estudio lo va a alojar en **DonWeb**
> (opción B), falta definir con DonWeb el tipo de acceso (FTP/SFTP) y adaptar el paso final del workflow. **No confirmado**: hoy no
> se sabe qué incluye ese plan. Ver `PENDIENTES-BERMAN.md`.

## Opción A: GitHub Pages + dominio propio

1. En GitHub: *Settings > Pages*. Verificar que *Source* sea **GitHub Actions**.
2. En *Custom domain* escribir el dominio (por ejemplo `bermanestudio.com.ar`) y **Save**.
3. En quien administre el DNS del dominio, cargar los registros que indica GitHub (cuatro registros `A` para el dominio principal y
   un `CNAME` de `www` a `TU-USUARIO.github.io`). Los valores vigentes están en la documentación de GitHub Pages.
4. Cuando GitHub verifique el dominio, tildar *Enforce HTTPS*.
5. Cargar la dirección en el sitio (siguiente punto).

## Cambiar la dirección en el sitio (el interruptor)

La dirección no se edita desde el panel. Se hace en la web de GitHub:

1. Abrir `config/sitio.json` y tocar el lápiz (*Edit this file*).
2. Completar `"url"` dentro del archivo, sin barra final y sin `www`:

```json
  "url": "https://bermanestudio.com.ar",
```

3. **Commit changes.** Se dispara solo "Generar páginas" (unos 5 a 6 minutos) y rehace las páginas de obras, el sitemap y el robots.

## Cuentas del Estudio (hoy no hay ninguna cargada)

El formulario de Contacto, el antispam y la analítica están **sin cuentas**: así ningún mensaje ni visita va a terceros por error.

- [ ] **Formulario (Formspree o similar):** crear una cuenta del Estudio, crear un formulario y pegar su dirección en
      `docs/contacto.html`, en `data-endpoint="..."`. Mientras esté vacío, el botón abre el programa de correo con el mensaje.
- [ ] **Antispam (Cloudflare Turnstile):** crear la cuenta, agregar el dominio y volver a poner el widget en `docs/contacto.html`.
- [ ] **Analítica (Umami u otra):** completar `docs/js/analitica.js` (`proveedor`, `id` y `dominios`).
- [ ] Verificar que el mail de destino del formulario sea el correcto.

## Revisión después de publicar

- [ ] El dominio abre con candado y `www` redirige.
- [ ] El `canonical` de inicio y de una obra dice el dominio nuevo.
- [ ] `/sitemap.xml` y `/robots.txt` listan el dominio, sin `github.io`.
- [ ] Mandar un mensaje de prueba por el formulario.
