-- Autor: Omar Emmanuel Rodriguez Barboza
-- Esquema de la base de datos del Bio-Domo (PostgreSQL). Se ejecuta al arrancar la API.

CREATE TABLE IF NOT EXISTS plantas (
  id              SERIAL PRIMARY KEY,
  nombre          VARCHAR(60)  NOT NULL UNIQUE,
  especie         VARCHAR(80)  NOT NULL,
  ubicacion       VARCHAR(40),
  fecha_siembra   DATE         NOT NULL DEFAULT CURRENT_DATE,
  humedad_min     SMALLINT     NOT NULL DEFAULT 30 CHECK (humedad_min BETWEEN 0 AND 100),
  humedad_max     SMALLINT     NOT NULL DEFAULT 70 CHECK (humedad_max BETWEEN 0 AND 100),
  activa          BOOLEAN      NOT NULL DEFAULT TRUE,
  notas           TEXT,
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  actualizado_en  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT humedad_rango CHECK (humedad_min < humedad_max)
);

-- Cada lectura que envía el Arduino a través de la Raspberry Pi.
CREATE TABLE IF NOT EXISTS lecturas (
  id              SERIAL PRIMARY KEY,
  humedad_suelo   SMALLINT     NOT NULL CHECK (humedad_suelo BETWEEN 0 AND 100),
  suelo_raw       SMALLINT     CHECK (suelo_raw BETWEEN 0 AND 1023),
  temperatura     NUMERIC(4,1) NOT NULL CHECK (temperatura BETWEEN -40 AND 85),
  humedad_aire    NUMERIC(4,1) NOT NULL CHECK (humedad_aire BETWEEN 0 AND 100),
  bomba           BOOLEAN      NOT NULL DEFAULT FALSE,
  luz             BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lecturas_creado_en_idx ON lecturas (creado_en DESC);

-- Órdenes de encender/apagar la bomba o la luz (desde la app o el dashboard).
CREATE TABLE IF NOT EXISTS comandos (
  id              SERIAL PRIMARY KEY,
  actuador        VARCHAR(10)  NOT NULL CHECK (actuador IN ('bomba', 'luz')),
  estado          BOOLEAN      NOT NULL,
  origen          VARCHAR(20)  NOT NULL DEFAULT 'app',
  enviado         BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  enviado_en      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS comandos_pendientes_idx ON comandos (enviado, creado_en);
