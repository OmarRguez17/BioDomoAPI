// Autor: Omar Emmanuel Rodriguez Barboza
// Manejo centralizado de errores: siempre responde JSON con { error: { codigo, mensaje, detalles } }.
const { ErrorHttp } = require('../utils/errores');

function rutaNoEncontrada(req, res, next) {
  next(new ErrorHttp(404, 'RUTA_NO_ENCONTRADA', `No existe ${req.method} ${req.originalUrl}`));
}

// Traduce errores de PostgreSQL a códigos HTTP útiles.
function desdePostgres(err) {
  switch (err.code) {
    case '23505': return new ErrorHttp(409, 'DUPLICADO', 'Ya existe un registro con ese valor', [err.detail]);
    case '23514': return new ErrorHttp(400, 'DATOS_INVALIDOS', 'Los datos no cumplen las reglas de la base de datos', [err.constraint]);
    case '22P02':
    case '22003': return new ErrorHttp(400, 'DATOS_INVALIDOS', 'Valor con formato inválido');
    default: return null;
  }
}

// eslint-disable-next-line no-unused-vars
function manejarErrores(err, req, res, next) {
  let e = err instanceof ErrorHttp ? err : desdePostgres(err);
  if (!e && err.type === 'entity.parse.failed') {
    e = new ErrorHttp(400, 'JSON_INVALIDO', 'El cuerpo de la petición no es un JSON válido');
  }
  if (!e && err.type === 'entity.too.large') {
    e = new ErrorHttp(413, 'DEMASIADO_GRANDE', 'El cuerpo de la petición es demasiado grande');
  }
  if (!e) {
    console.error(err);
    e = new ErrorHttp(500, 'ERROR_INTERNO', 'Ocurrió un error inesperado en el servidor');
  }
  const cuerpo = { error: { codigo: e.codigo, mensaje: e.message } };
  if (e.detalles) cuerpo.error.detalles = e.detalles;
  res.status(e.status).json(cuerpo);
}

module.exports = { rutaNoEncontrada, manejarErrores };
