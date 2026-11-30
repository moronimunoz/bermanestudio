# Pendientes del sitio del Estudio Berman

Documento de traspaso. Lo que **no** está resuelto y depende del Estudio o de terceros.

## 1. Fotos y obras (lo más importante)
- Se cargaron **117 obras**: 102 del sitio actual del Estudio y 15 de la carpeta de Planarco.
- **Publicadas: 38** (las que tienen fotos). Las otras **79 quedan en borrador** (ocultas). Se publican tildando "Publicada en el sitio"
  cuando tengan fotos. La lista de lo que le falta a cada una: `BORRADORES-PENDIENTES.md`.
- **64 obras no tienen ninguna foto.** Entre ellas están las 23 estaciones Shell, Acindar y DOW (toda la categoría **Industrial**).
  Por eso "Industrial" no aparece todavía en los filtros ni en la portada.
- Las fotos que hay son **chicas** (la mayoría mide menos de 1000 px de ancho). Para la portada y las fichas se ven mejor con
  originales de 1600 px o más: conviene pedirlas.
- Las 15 obras de **Planarco** (45 fotos) están como borrador: **falta la autorización de Planarco** y confirmar cuáles puede
  presentar el Estudio como propias.

## 2. Datos a confirmar con el Estudio
- Dirección: el sitio actual dice Av. Wheelwright **1711**, piso 1; la obra Las Palmas figura en el **1771**. Confirmar.
- La cifra "**116 obras**" no coincide con las 102 fichas disponibles (se dejó la cifra del sitio actual).
- Discrepancias entre el sitio y el PDF de Planarco en algunas obras (por ejemplo Parque Brown, 7.000 vs 8.500 m²). Donde no
  coinciden no se muestra la superficie hasta confirmarla. Detalle en `revision-obras-berman.csv` (fuera del repositorio).
- "Edificio Parque Alvear": la ficha dice 6 pisos y 24 departamentos; la nota de Impulso Negocios dice 7 pisos y 21 unidades.
- "Camping Funes AIB": la descripción del sitio no coincide con su nombre (parece repetir otra ficha). Dos fichas Shell (ID 99 y 100) son idénticas.
- Las descripciones de 25 obras traen "Monto contractual U$S...": **no se muestran**. Ninguna está publicada.
- Año: salió del PDF de Planarco (29 de las 38 publicadas lo tienen). Superficie: 22 de 38.
- Categorías (Residencial, Comercial, Institucional, Industrial): las asignó una persona por el nombre de cada obra. Revisar.
- Nota de prensa: se publica **una** nota (Impulso Negocios, 2012). Las otras dos que figuraban en el sitio actual eran texto de relleno.
  Confirmar que el Estudio puede republicar la nota.

## 3. Cuentas y servicios (no hay ninguno cargado)
- Formulario de contacto, antispam y analítica: ver `PUBLICAR-EN-DOMINIO.md`.
- WhatsApp: el botón flotante está apagado (no hay número). Ver `GUIA-WHATSAPP.md`.
- Redes sociales: el Estudio no tiene enlaces propios cargados (el sitio actual apunta a las portadas genéricas de cada red).

## 4. Dominio y hosting
- Dominio y hosting en DonWeb: falta definir el acceso (FTP/SFTP) y adaptar el paso final del workflow. Ver `PUBLICAR-EN-DOMINIO.md`.

## 5. Calidad y revisión pendiente
- Faltan los textos alternativos de las fotos principales (campo "Descripción de la foto" del panel).
- Revisar con el Estudio el texto del sitio (se usaron los textos de su sitio actual).
- Medir con PageSpeed (pagespeed.web.dev) una vez publicado.
- Las ubicaciones de las obras en el mapa se calculan al publicar (necesita internet): 10 de las obras publicadas no tienen ciudad cargada y no
  aparecen en el mapa de obras.
