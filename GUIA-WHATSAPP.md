# Guía: activar el botón de WhatsApp

El sitio ya trae el botón de WhatsApp hecho y probado. Hoy está **apagado** porque la empresa todavía no tiene un número
oficial. Cuando lo tengan, se enciende cargando el número **desde el panel** (no hay que tocar código).

## Cómo funciona

- Aparece un botón verde flotante abajo a la derecha, en todas las páginas (inicio, obras, prensa, estudio, contacto y
  cada ficha). En el celular se ve solo el ícono; en la compu, el ícono con la palabra "WhatsApp".
- Al tocarlo se abre WhatsApp con un chat hacia el número de la empresa y un mensaje ya escrito (se puede cambiar).
- La analítica (Umami) cuenta cada toque como el evento **"WhatsApp"**, sin configurar nada más.
- Sin número cargado, el botón **no aparece** y el resto del sitio no cambia.

## Antes de empezar: el número

1. Usá un número **de la empresa**, no uno personal: cualquiera que entre al sitio va a poder escribirle.
2. Tiene que ser un **celular** con WhatsApp. Un teléfono fijo no sirve.
3. Recomendado: instalar **WhatsApp Business** (es gratis) en ese celular. Permite poner nombre de empresa, horario,
   dirección y un mensaje automático de respuesta.

## Cómo escribir el número

Va **sin espacios, sin guiones y sin signo +**, con el código de país. En Argentina, para celulares:

> **549** + código de área **sin el 0** + número **sin el 15**

| Cómo lo dicen | Cómo se escribe en la configuración |
|---|---|
| 0341 15 555-1234 (Rosario) | `5493415551234` |
| 011 15 5555-1234 (Buenos Aires) | `5491155551234` |

(El 9 después del 54 es lo que indica "celular".) Si lo escribís con espacios, guiones, paréntesis o un `+`, el sitio los
limpia solo. Pero **no** acepta el 0 del código de área ni el 15: si los dejás, el botón queda apagado y la corrida de
"Generar páginas" muestra un aviso.

## Paso a paso

1. Entrá al panel (https://app.pagescms.org) con tu usuario de GitHub y abrí el proyecto **estudio-berman**.
2. En el menú, entrá a **Contacto (WhatsApp y mail)**.
3. En **Número de WhatsApp** escribí el número (ver la tabla de arriba), por ejemplo `5493415551234`.
4. (Opcional) Cambiá el **Mensaje de saludo de WhatsApp**: es el texto que aparece escrito en el chat. Si lo dejás vacío, el chat
   se abre sin texto. Evitá las comillas dobles dentro del mensaje.
5. Tocá **Guardar**. Al guardar, el sitio se publica solo: espera 4 minutos y después arma y publica (en total, unos 5 a 6
   minutos). Podés seguirlo en GitHub, pestaña **Actions** > **Generar páginas**: tiene que terminar en verde.
6. Abrí el sitio y actualizá con **Ctrl+F5** (en el celular, cerrá y abrí la página).

> Si en algún momento el panel no está disponible, también se puede cargar editando `config/sitio.json` en la web de GitHub
> (lápiz > *Commit changes*): agregá `"whatsapp": "5493415551234",` dentro del bloque `"empresa"`. Ojo: el panel borra los campos
> vacíos al guardar, por eso hoy esa línea no figura en el archivo; no es un error.

## Cómo comprobar que quedó bien

- [ ] Se ve el botón verde abajo a la derecha, en el inicio y en una ficha de obra.
- [ ] Tocarlo abre WhatsApp con el número correcto y el mensaje escrito.
- [ ] Probalo en un celular y en la compu (WhatsApp Web).
- [ ] Mandá un mensaje de prueba **desde otro teléfono** y confirmá que llega al celular de la empresa.
- [ ] En Umami, después de tocar el botón, aparece el evento "WhatsApp".

## Si algo sale mal

| Qué pasa | Qué mirar |
|---|---|
| No aparece el botón | Que el número esté entre las comillas, que la corrida de Actions haya terminado en verde y que hayas actualizado con Ctrl+F5. |
| La corrida muestra un aviso del WhatsApp | El formato está mal (ver "Cómo escribir el número"). El botón no se muestra hasta corregirlo. |
| Abre WhatsApp pero dice que el número no existe | Casi siempre falta el 9 después del 54, o quedó el 15 en el medio. |
| Quiero apagarlo otra vez | En el panel, borrá el número (que quede vacío) y guardá. |

## Opcional: mostrar también el número en la página Contacto

El botón flotante alcanza. Si además quieren un enlace en la lista de datos de **`docs/contacto.html`**, agregá este bloque
debajo del teléfono (cambiando el número):

```html
<li>
  <svg class="icon" aria-hidden="true"><use href="#i-telefono" /></svg>
  <a href="https://wa.me/5493415551234" target="_blank" rel="noopener">Escribinos por WhatsApp</a>
</li>
```

El ícono es el del teléfono, el mismo que ya usa el sitio. La analítica también cuenta este enlace.
