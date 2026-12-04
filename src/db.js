// Autor: Omar Emmanuel Rodriguez Barboza
// Conexión a PostgreSQL con un pool de conexiones y creación automática de tablas.
const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');
const config = require('./config');

// Convierte tipos de PostgreSQL a tipos de JavaScript al serializar a JSON.
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v))); // NUMERIC -> number
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10))); // BIGINT (COUNT) -> number
types.setTypeParser(1082, (v) => v); // DATE -> "AAAA-MM-DD" (sin zona horaria)

if (!config.databaseUrl) {
  throw new Error('Falta la variable de entorno DATABASE_URL');
}

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.dbSsl ? { rejectUnauthorized: false } : undefined,
  max: 5,
});

const leerSql = (archivo) => fs.readFileSync(path.join(__dirname, '..', 'db', archivo), 'utf8');

/** Crea las tablas si no existen (idempotente). */
async function migrar() {
  await pool.query(leerSql('schema.sql'));
}

/** Carga datos de ejemplo solo si la tabla de plantas está vacía. */
async function sembrar() {
  const { rows } = await pool.query('SELECT COUNT(*) AS n FROM plantas');
  if (rows[0].n > 0) return false;
  await pool.query(leerSql('seed.sql'));
  return true;
}

module.exports = {
  pool,
  query: (texto, params) => pool.query(texto, params),
  migrar,
  sembrar,
};
