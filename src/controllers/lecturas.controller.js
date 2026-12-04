// Autor: Omar Emmanuel Rodriguez Barboza
// Controlador de /api/lecturas: telemetría que envía el Bio-Domo (Arduino -> Raspberry Pi -> API).
const Lectura = require('../models/lectura.model');
const { validar, validarId } = require('../utils/validar');
const { leerPaginacion, armarPaginacion } = require('../utils/paginacion');
const { noEncontrado, datosInvalidos, ErrorHttp } = require('../utils/errores');

const ESQUEMA = {
  humedadSuelo: { tipo: 'entero', requerido: true, min: 0, max: 100 },
  sueloRaw: { tipo: 'entero', min: 0, max: 1023, nulo: true },
  temperatura: { tipo: 'decimal', requerido: true, min: -40, max: 85 },
  humedadAire: { tipo: 'decimal', requerido: true, min: 0, max: 100 },
  bomba: { tipo: 'booleano' },
  luz: { tipo: 'booleano' },
};

/** ?horas= opcional, entre 1 y 720 (30 días). */
function leerHoras(valor, porDefecto) {
  if (valor === undefined) return porDefecto;
  const horas = Number(valor);
  if (!Number.isInteger(horas) || horas < 1 || horas > 720) {
    throw datosInvalidos(['horas debe ser un entero entre 1 y 720']);
  }
  return horas;
}

// GET /api/lecturas?horas=6&pagina=1&limite=50  -> 200 (más recientes primero)
async function listar(req, res) {
  const pag = leerPaginacion(req.query, { limitePorDefecto: 50, limiteMaximo: 500 });
  const horas = leerHoras(req.query.horas, undefined);
  const { datos, total } = await Lectura.listar({ ...pag, horas });
  res.json({ datos, paginacion: armarPaginacion(pag, total) });
}

// GET /api/lecturas/ultima  -> 200 | 404 si todavía no hay lecturas
async function ultima(req, res) {
  const lectura = await Lectura.ultima();
  if (!lectura) throw new ErrorHttp(404, 'SIN_LECTURAS', 'Todavía no hay lecturas registradas');
  res.json(lectura);
}

// GET /api/lecturas/estadisticas?horas=24  -> 200
async function estadisticas(req, res) {
  res.json(await Lectura.estadisticas(leerHoras(req.query.horas, 24)));
}

// GET /api/lecturas/:id  -> 200 | 404
async function obtener(req, res) {
  const id = validarId(req.params.id);
  const lectura = await Lectura.obtener(id);
  if (!lectura) throw noEncontrado('La lectura', id);
  res.json(lectura);
}

// POST /api/lecturas  -> 201 + Location | 400
async function crear(req, res) {
  const lectura = await Lectura.crear(validar(ESQUEMA, req.body));
  res.status(201).location(`/api/lecturas/${lectura.id}`).json(lectura);
}

// PUT /api/lecturas/:id  -> 200 | 400 | 404 (corregir una lectura errónea)
async function reemplazar(req, res) {
  const id = validarId(req.params.id);
  const lectura = await Lectura.reemplazar(id, validar(ESQUEMA, req.body));
  if (!lectura) throw noEncontrado('La lectura', id);
  res.json(lectura);
}

// PATCH /api/lecturas/:id  -> 200 | 400 | 404
async function actualizar(req, res) {
  const id = validarId(req.params.id);
  const lectura = await Lectura.actualizar(id, validar(ESQUEMA, req.body, { parcial: true }));
  if (!lectura) throw noEncontrado('La lectura', id);
  res.json(lectura);
}

// DELETE /api/lecturas/:id  -> 204 | 404
async function eliminar(req, res) {
  const id = validarId(req.params.id);
  if (!(await Lectura.eliminar(id))) throw noEncontrado('La lectura', id);
  res.status(204).end();
}

module.exports = { listar, ultima, estadisticas, obtener, crear, reemplazar, actualizar, eliminar };
