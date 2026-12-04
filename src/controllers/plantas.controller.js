// Autor: Omar Emmanuel Rodriguez Barboza
// Controlador de /api/plantas: valida la petición, llama al modelo y elige el código HTTP.
const Planta = require('../models/planta.model');
const Lectura = require('../models/lectura.model');
const { validar, validarId } = require('../utils/validar');
const { leerPaginacion, armarPaginacion, leerBooleano } = require('../utils/paginacion');
const { noEncontrado, datosInvalidos } = require('../utils/errores');

const ESQUEMA = {
  nombre: { tipo: 'texto', requerido: true, max: 60 },
  especie: { tipo: 'texto', requerido: true, max: 80 },
  ubicacion: { tipo: 'texto', max: 40, nulo: true },
  fechaSiembra: { tipo: 'fecha' },
  humedadMin: { tipo: 'entero', min: 0, max: 100 },
  humedadMax: { tipo: 'entero', min: 0, max: 100 },
  activa: { tipo: 'booleano' },
  notas: { tipo: 'texto', max: 500, nulo: true },
};
// PUT reemplaza el recurso completo, así que también exige la fecha de siembra.
const ESQUEMA_PUT = { ...ESQUEMA, fechaSiembra: { tipo: 'fecha', requerido: true } };

function revisarRango(min, max) {
  if (min >= max) throw datosInvalidos(['humedadMin debe ser menor que humedadMax']);
}

// GET /api/plantas?activa=true&buscar=lech&pagina=1&limite=20  -> 200
async function listar(req, res) {
  const pag = leerPaginacion(req.query);
  const activa = leerBooleano(req.query.activa, 'activa');
  const buscar = typeof req.query.buscar === 'string' ? req.query.buscar.trim() : undefined;
  const { datos, total } = await Planta.listar({ ...pag, activa, buscar });
  res.json({ datos, paginacion: armarPaginacion(pag, total) });
}

// GET /api/plantas/:id  -> 200 | 404
async function obtener(req, res) {
  const id = validarId(req.params.id);
  const planta = await Planta.obtener(id);
  if (!planta) throw noEncontrado('La planta', id);
  res.json(planta);
}

// POST /api/plantas  -> 201 + encabezado Location | 400 | 409 (nombre repetido)
async function crear(req, res) {
  const datos = validar(ESQUEMA, req.body);
  revisarRango(datos.humedadMin ?? 30, datos.humedadMax ?? 70);
  const planta = await Planta.crear(datos);
  res.status(201).location(`/api/plantas/${planta.id}`).json(planta);
}

// PUT /api/plantas/:id  -> 200 | 400 | 404
async function reemplazar(req, res) {
  const id = validarId(req.params.id);
  const datos = validar(ESQUEMA_PUT, req.body);
  revisarRango(datos.humedadMin ?? 30, datos.humedadMax ?? 70);
  const planta = await Planta.reemplazar(id, datos);
  if (!planta) throw noEncontrado('La planta', id);
  res.json(planta);
}

// PATCH /api/plantas/:id  -> 200 | 400 | 404
async function actualizar(req, res) {
  const id = validarId(req.params.id);
  const datos = validar(ESQUEMA, req.body, { parcial: true });
  const actual = await Planta.obtener(id);
  if (!actual) throw noEncontrado('La planta', id);
  revisarRango(datos.humedadMin ?? actual.humedadMin, datos.humedadMax ?? actual.humedadMax);
  res.json(await Planta.actualizar(id, datos));
}

// DELETE /api/plantas/:id  -> 204 (sin cuerpo) | 404
async function eliminar(req, res) {
  const id = validarId(req.params.id);
  if (!(await Planta.eliminar(id))) throw noEncontrado('La planta', id);
  res.status(204).end();
}

// GET /api/plantas/:id/riego  -> 200 | 404
// Compara la última lectura del suelo con el rango ideal de la planta.
async function riego(req, res) {
  const id = validarId(req.params.id);
  const planta = await Planta.obtener(id);
  if (!planta) throw noEncontrado('La planta', id);
  const lectura = await Lectura.ultima();

  let estado = 'sin_datos';
  let mensaje = 'Todavía no hay lecturas del sensor de suelo';
  if (lectura) {
    if (lectura.humedadSuelo < planta.humedadMin) {
      estado = 'regar';
      mensaje = `El suelo está al ${lectura.humedadSuelo}% y ${planta.nombre} necesita al menos ${planta.humedadMin}%`;
    } else if (lectura.humedadSuelo > planta.humedadMax) {
      estado = 'exceso';
      mensaje = `El suelo está al ${lectura.humedadSuelo}%, arriba del máximo de ${planta.humedadMax}%`;
    } else {
      estado = 'ok';
      mensaje = `Humedad dentro del rango ideal (${planta.humedadMin}% a ${planta.humedadMax}%)`;
    }
  }
  res.json({
    planta: { id: planta.id, nombre: planta.nombre, humedadMin: planta.humedadMin, humedadMax: planta.humedadMax },
    humedadSuelo: lectura ? lectura.humedadSuelo : null,
    lecturaEn: lectura ? lectura.creadoEn : null,
    necesitaRiego: estado === 'regar',
    estado,
    mensaje,
  });
}

module.exports = { listar, obtener, crear, reemplazar, actualizar, eliminar, riego };
