-- Tabla de mensajes del formulario de contacto (Cloudflare D1)
CREATE TABLE IF NOT EXISTS mensajes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  creado          TEXT    NOT NULL,             -- fecha ISO (UTC)
  motivo          TEXT    NOT NULL,             -- consulta | proveedor | trabajo | otro
  nombre          TEXT    NOT NULL,
  email           TEXT    NOT NULL,
  empresa         TEXT,
  rubro           TEXT,
  cuit            TEXT,
  telefono        TEXT,
  area            TEXT,
  cv              TEXT,
  mensaje         TEXT    NOT NULL,
  archivo_key     TEXT,                         -- clave del adjunto en R2
  archivo_nombre  TEXT,
  archivo_tipo    TEXT,
  archivo_tam     INTEGER,
  leido           INTEGER NOT NULL DEFAULT 0,   -- 0 = nuevo, 1 = leído
  ip_hash         TEXT                          -- huella de la IP (solo para limitar envíos repetidos)
);
CREATE INDEX IF NOT EXISTS idx_mensajes_creado ON mensajes (creado DESC);
CREATE INDEX IF NOT EXISTS idx_mensajes_ip     ON mensajes (ip_hash, creado);
