// Autor: Omar Emmanuel Rodriguez Barboza
// Modelo Comando: órdenes para encender/apagar la bomba o la luz.
// La Raspberry Pi consulta los pendientes y marca cada uno como enviado.
const db = require('../db');
const { armarSet } = require('./utilidades');

const COLUMNAS = { actuador: 'actuador', estado: 'estado', origen: 'origen', enviado: 'enviado' };
const POR_DEFECTO = { origen: 'app', enviado: false };
// Un comando más viejo que esto ya no se entrega (evita encender la bomba con una orden atrasada).
const VIGENCIA_SEGUNDOS = 60;

function serializar(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    actuador: fila.actuador,
    estado: fila.estado,
    origen: fila.origen,
    enviado: fila.enviado,
    creadoEn: fila.creado_en,
    enviadoEn: fila.enviado_en,
  };
}

async function listar({ enviado, actuador, limite, desplazamiento }) {
  const condiciones = [];
  const valores = [];
  if (enviado !== undefined) {
    valores.push(enviado);
    condiciones.push(`enviado = $${valores.length}`);
  }
  if (actuador) {
    valores.push(actuador);
    condiciones.push(`actuador = $${valores.length}`);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const total = await db.query(`SELECT COUNT(*) AS n FROM comandos ${where}`, valores);
  const { rows } = await db.query(
    `SELECT * FROM comandos ${where} ORDER BY id DESC LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
    [...valores, limite, desplazamiento]
  );
  return { datos: rows.map(serializar), total: total.rows[0].n };
}

async function pendientes() {
  const { rows } = await db.query(
    `SELECT * FROM comandos
      WHERE enviado = FALSE AND creado_en > NOW() - make_interval(secs => $1)
      ORDER BY id`,
    [VIGENCIA_SEGUNDOS]
  );
  return rows.map(serializar);
}

async function obtener(id) {
  const { rows } = await db.query('SELECT * FROM comandos WHERE id = $1', [id]);
  return serializar(rows[0]);
}

async function crear(datos) {
  const campos = Object.keys(datos);
  const { rows } = await db.query(
    `INSERT INTO comandos (${campos.map((c) => COLUMNAS[c]).join(', ')})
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
  // enviado_en guarda cuándo se entregó: se llena al marcarlo enviado y se borra al desmarcarlo.
  let marca = '';
  if (datos.enviado === true) marca = ', enviado_en = COALESCE(enviado_en, NOW())';
  if (datos.enviado === false) marca = ', enviado_en = NULL';
  const { rows } = await db.query(
    `UPDATE comandos SET ${set}${marca} WHERE id = $${valores.length + 1} RETURNING *`,
    [...valores, id]
  );
  return serializar(rows[0]);
}

async function eliminar(id) {
  const { rowCount } = await db.query('DELETE FROM comandos WHERE id = $1', [id]);
  return rowCount > 0;
}

async function contarPendientes() {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS n FROM comandos
      WHERE enviado = FALSE AND creado_en > NOW() - make_interval(secs => $1)`,
    [VIGENCIA_SEGUNDOS]
  );
  return rows[0].n;
}

module.exports = {
  listar, pendientes, obtener, crear, reemplazar, actualizar, eliminar, contarPendientes, serializar,
  VIGENCIA_SEGUNDOS,
};
