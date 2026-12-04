// Autor: Omar Emmanuel Rodriguez Barboza
// Modelo Planta: acceso a la tabla "plantas" y serialización a JSON.
const db = require('../db');
const { armarSet } = require('./utilidades');

// Nombre en la API (camelCase) -> columna en la base de datos (snake_case)
const COLUMNAS = {
  nombre: 'nombre',
  especie: 'especie',
  ubicacion: 'ubicacion',
  fechaSiembra: 'fecha_siembra',
  humedadMin: 'humedad_min',
  humedadMax: 'humedad_max',
  activa: 'activa',
  notas: 'notas',
};

// Valores que toma un campo opcional cuando un PUT no lo envía (PUT reemplaza el recurso completo).
const POR_DEFECTO = { ubicacion: null, humedadMin: 30, humedadMax: 70, activa: true, notas: null };

/** Fila de PostgreSQL -> objeto JSON de la API. */
function serializar(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    nombre: fila.nombre,
    especie: fila.especie,
    ubicacion: fila.ubicacion,
    fechaSiembra: fila.fecha_siembra,
    humedadMin: fila.humedad_min,
    humedadMax: fila.humedad_max,
    activa: fila.activa,
    notas: fila.notas,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
  };
}

async function listar({ activa, buscar, limite, desplazamiento }) {
  const condiciones = [];
  const valores = [];
  if (activa !== undefined) {
    valores.push(activa);
    condiciones.push(`activa = $${valores.length}`);
  }
  if (buscar) {
    valores.push(`%${buscar}%`);
    condiciones.push(`(nombre ILIKE $${valores.length} OR especie ILIKE $${valores.length})`);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const total = await db.query(`SELECT COUNT(*) AS n FROM plantas ${where}`, valores);
  const { rows } = await db.query(
    `SELECT * FROM plantas ${where} ORDER BY id LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
    [...valores, limite, desplazamiento]
  );
  return { datos: rows.map(serializar), total: total.rows[0].n };
}

async function obtener(id) {
  const { rows } = await db.query('SELECT * FROM plantas WHERE id = $1', [id]);
  return serializar(rows[0]);
}

async function crear(datos) {
  const campos = Object.keys(datos);
  const { rows } = await db.query(
    `INSERT INTO plantas (${campos.map((c) => COLUMNAS[c]).join(', ')})
     VALUES (${campos.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    campos.map((c) => datos[c])
  );
  return serializar(rows[0]);
}

/** PUT: reemplaza todos los campos; los opcionales que no vienen vuelven a su valor por defecto. */
async function reemplazar(id, datos) {
  return actualizar(id, { ...POR_DEFECTO, ...datos });
}

/** PATCH: cambia solo los campos recibidos. */
async function actualizar(id, datos) {
  const { set, valores } = armarSet(datos, COLUMNAS);
  const { rows } = await db.query(
    `UPDATE plantas SET ${set}, actualizado_en = NOW() WHERE id = $${valores.length + 1} RETURNING *`,
    [...valores, id]
  );
  return serializar(rows[0]);
}

async function eliminar(id) {
  const { rowCount } = await db.query('DELETE FROM plantas WHERE id = $1', [id]);
  return rowCount > 0;
}

module.exports = { listar, obtener, crear, reemplazar, actualizar, eliminar, serializar };
