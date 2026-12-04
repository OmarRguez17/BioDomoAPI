// Autor: Omar Emmanuel Rodriguez Barboza
// Controlador de /api/comandos: la app o el dashboard crean órdenes y la Raspberry Pi las recoge.
const Comando = require('../models/comando.model');
const { validar, validarId } = require('../utils/validar');
const { leerPaginacion, armarPaginacion, leerBooleano } = require('../utils/paginacion');
const { noEncontrado, datosInvalidos } = require('../utils/errores');

const ACTUADORES = ['bomba', 'luz'];
const ESQUEMA = {
  actuador: { tipo: 'opcion', requerido: true, valores: ACTUADORES },
  estado: { tipo: 'booleano', requerido: true },
  origen: { tipo: 'opcion', valores: ['app', 'dashboard', 'api', 'automatico'] },
  enviado: { tipo: 'booleano' },
};

// GET /api/comandos?enviado=false&actuador=bomba&pagina=1&limite=20  -> 200
async function listar(req, res) {
  const pag = leerPaginacion(req.query);
  const enviado = leerBooleano(req.query.enviado, 'enviado');
  const { actuador } = req.query;
  if (actuador !== undefined && !ACTUADORES.includes(actuador)) {
    throw datosInvalidos([`actuador debe ser uno de: ${ACTUADORES.join(', ')}`]);
  }
  const { datos, total } = await Comando.listar({ ...pag, enviado, actuador });
  res.json({ datos, paginacion: armarPaginacion(pag, total) });
}

// GET /api/comandos/pendientes  -> 200 (no entregados y con menos de 60 s de antigüedad)
async function pendientes(req, res) {
  const datos = await Comando.pendientes();
  res.json({ datos, vigenciaSegundos: Comando.VIGENCIA_SEGUNDOS });
}

// GET /api/comandos/:id  -> 200 | 404
async function obtener(req, res) {
  const id = validarId(req.params.id);
  const comando = await Comando.obtener(id);
  if (!comando) throw noEncontrado('El comando', id);
  res.json(comando);
}

// POST /api/comandos  -> 201 + Location | 400
async function crear(req, res) {
  const comando = await Comando.crear(validar(ESQUEMA, req.body));
  res.status(201).location(`/api/comandos/${comando.id}`).json(comando);
}

// PUT /api/comandos/:id  -> 200 | 400 | 404
async function reemplazar(req, res) {
  const id = validarId(req.params.id);
  const comando = await Comando.reemplazar(id, validar(ESQUEMA, req.body));
  if (!comando) throw noEncontrado('El comando', id);
  res.json(comando);
}

// PATCH /api/comandos/:id  -> 200 | 400 | 404
async function actualizar(req, res) {
  const id = validarId(req.params.id);
  const comando = await Comando.actualizar(id, validar(ESQUEMA, req.body, { parcial: true }));
  if (!comando) throw noEncontrado('El comando', id);
  res.json(comando);
}

// PATCH /api/comandos/:id/enviado  -> 200 | 404 (la Raspberry Pi confirma que lo entregó al Arduino)
async function marcarEnviado(req, res) {
  const id = validarId(req.params.id);
  const comando = await Comando.actualizar(id, { enviado: true });
  if (!comando) throw noEncontrado('El comando', id);
  res.json(comando);
}

// DELETE /api/comandos/:id  -> 204 | 404
async function eliminar(req, res) {
  const id = validarId(req.params.id);
  if (!(await Comando.eliminar(id))) throw noEncontrado('El comando', id);
  res.status(204).end();
}

module.exports = { listar, pendientes, obtener, crear, reemplazar, actualizar, marcarEnviado, eliminar };
