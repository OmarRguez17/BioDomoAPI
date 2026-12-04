// Autor: Omar Emmanuel Rodriguez Barboza
// Modelo Lectura: datos de sensores (suelo, temperatura, humedad) y estado de bomba/luz.
const db = require('../db');
const { armarSet } = require('./utilidades');

const COLUMNAS = {
  humedadSuelo: 'humedad_suelo',
  sueloRaw: 'suelo_raw',
  temperatura: 'temperatura',
  humedadAire: 'humedad_aire',
  bomba: 'bomba',
  luz: 'luz',
};
const POR_DEFECTO = { sueloRaw: null, bomba: false, luz: false };

function serializar(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    humedadSuelo: fila.humedad_suelo,
    sueloRaw: fila.suelo_raw,
    temperatura: fila.temperatura,
    humedadAire: fila.humedad_aire,
    bomba: fila.bomba,
    luz: fila.luz,
    creadoEn: fila.creado_en,
  };
}

async function listar({ horas, limite, desplazamiento }) {
  const where = horas ? 'WHERE creado_en > NOW() - make_interval(hours => $1)' : '';
  const valores = horas ? [horas] : [];
  const total = await db.query(`SELECT COUNT(*) AS n FROM lecturas ${where}`, valores);
  const { rows } = await db.query(
    `SELECT * FROM lecturas ${where} ORDER BY creado_en DESC, id DESC
     LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
    [...valores, limite, desplazamiento]
  );
  return { datos: rows.map(serializar), total: total.rows[0].n };
}

async function obtener(id) {
  const { rows } = await db.query('SELECT * FROM lecturas WHERE id = $1', [id]);
  return serializar(rows[0]);
}

async function ultima() {
  const { rows } = await db.query('SELECT * FROM lecturas ORDER BY creado_en DESC, id DESC LIMIT 1');
  return serializar(rows[0]);
}

/** Mínimo, máximo y promedio de cada sensor en las últimas N horas. */
async function estadisticas(horas) {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS total,
            MIN(humedad_suelo) AS suelo_min, MAX(humedad_suelo) AS suelo_max, ROUND(AVG(humedad_suelo), 1) AS suelo_prom,
            MIN(temperatura) AS temp_min, MAX(temperatura) AS temp_max, ROUND(AVG(temperatura), 1) AS temp_prom,
            MIN(humedad_aire) AS aire_min, MAX(humedad_aire) AS aire_max, ROUND(AVG(humedad_aire), 1) AS aire_prom
       FROM lecturas WHERE creado_en > NOW() - make_interval(hours => $1)`,
    [horas]
  );
  const r = rows[0];
  return {
    horas,
    totalLecturas: r.total,
    humedadSuelo: { min: r.suelo_min, max: r.suelo_max, promedio: r.suelo_prom },
    temperatura: { min: r.temp_min, max: r.temp_max, promedio: r.temp_prom },
    humedadAire: { min: r.aire_min, max: r.aire_max, promedio: r.aire_prom },
  };
}

async function crear(datos) {
  const campos = Object.keys(datos);
  const { rows } = await db.query(
    `INSERT INTO lecturas (${campos.map((c) => COLUMNAS[c]).join(', ')})
     VALUES (${campos.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    campos.map((c) => datos[c])
  );
  return serializar(rows[0]);
}

async function reemplazar(id, datos) {
  return actualizar(id, { ...POR_DEFECTO, ...datos });
}

async function actualizar(id, datos) {
  const { set, valores } = armarSet(datos, COLUMNAS);
  const { rows } = await db.query(
    `UPDATE lecturas SET ${set} WHERE id = $${valores.length + 1} RETURNING *`,
    [...valores, id]
  );
  return serializar(rows[0]);
}

async function eliminar(id) {
  const { rowCount } = await db.query('DELETE FROM lecturas WHERE id = $1', [id]);
  return rowCount > 0;
}

module.exports = { listar, obtener, ultima, estadisticas, crear, reemplazar, actualizar, eliminar, serializar };
