// Autor: Omar Emmanuel Rodriguez Barboza
// Protege las rutas de escritura: exige el encabezado x-api-key igual a API_KEY.
// La comparación usa timingSafeEqual para no filtrar la clave por tiempos de respuesta.
const crypto = require('crypto');
const config = require('../config');
const { ErrorHttp } = require('../utils/errores');

function claveCorrecta(recibida) {
  const a = Buffer.from(String(recibida || ''));
  const b = Buffer.from(config.apiKey);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requiereClave(req, res, next) {
  if (!config.apiKey) {
    return next(new ErrorHttp(503, 'SIN_CONFIGURAR', 'El servidor no tiene API_KEY configurada'));
  }
  if (!claveCorrecta(req.get('x-api-key'))) {
    return next(new ErrorHttp(401, 'NO_AUTORIZADO', 'Falta el encabezado x-api-key o es incorrecto'));
  }
  next();
}

module.exports = { requiereClave };
