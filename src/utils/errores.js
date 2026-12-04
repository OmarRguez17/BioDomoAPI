// Autor: Omar Emmanuel Rodriguez Barboza
// Error con código HTTP. El middleware de errores lo convierte en una respuesta JSON.
class ErrorHttp extends Error {
  constructor(status, codigo, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

const noEncontrado = (recurso, id) =>
  new ErrorHttp(404, 'NO_ENCONTRADO', `${recurso} con id ${id} no existe`);

const datosInvalidos = (detalles) =>
  new ErrorHttp(400, 'DATOS_INVALIDOS', 'La petición tiene datos inválidos', detalles);

module.exports = { ErrorHttp, noEncontrado, datosInvalidos };
