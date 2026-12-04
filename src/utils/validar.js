// Autor: Omar Emmanuel Rodriguez Barboza
// Validador sencillo basado en un "esquema" por campo. Devuelve los datos ya convertidos
// a su tipo (número, booleano, fecha...) o lanza un error 400 con la lista de problemas.
const { datosInvalidos } = require('./errores');

const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function validarCampo(nombre, regla, valor) {
  switch (regla.tipo) {
    case 'texto':
      if (typeof valor !== 'string' || !valor.trim()) return [null, `${nombre} debe ser un texto no vacío`];
      if (regla.max && valor.trim().length > regla.max) return [null, `${nombre} admite máximo ${regla.max} caracteres`];
      return [valor.trim()];
    case 'entero':
    case 'decimal': {
      const n = typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor;
      if (typeof n !== 'number' || !Number.isFinite(n)) return [null, `${nombre} debe ser un número`];
      if (regla.tipo === 'entero' && !Number.isInteger(n)) return [null, `${nombre} debe ser un número entero`];
      if (regla.min !== undefined && n < regla.min) return [null, `${nombre} debe ser mayor o igual a ${regla.min}`];
      if (regla.max !== undefined && n > regla.max) return [null, `${nombre} debe ser menor o igual a ${regla.max}`];
      return [n];
    }
    case 'booleano':
      if (typeof valor === 'boolean') return [valor];
      if (valor === 0 || valor === 1) return [valor === 1];
      return [null, `${nombre} debe ser true/false (o 1/0)`];
    case 'fecha':
      if (typeof valor !== 'string' || !esFecha(valor)) return [null, `${nombre} debe tener formato AAAA-MM-DD`];
      return [valor];
    case 'opcion':
      if (!regla.valores.includes(valor)) return [null, `${nombre} debe ser uno de: ${regla.valores.join(', ')}`];
      return [valor];
    default:
      throw new Error(`Tipo de regla desconocido: ${regla.tipo}`);
  }
}

/**
 * @param esquema  { campo: { tipo, requerido, nulo, min, max, valores } }
 * @param cuerpo   req.body
 * @param parcial  true en PATCH: ningún campo es obligatorio, pero debe venir al menos uno.
 */
function validar(esquema, cuerpo, { parcial = false } = {}) {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
    throw datosInvalidos(['El cuerpo debe ser un objeto JSON']);
  }
  const errores = [];
  const datos = {};

  const desconocidos = Object.keys(cuerpo).filter((k) => !(k in esquema));
  if (desconocidos.length) errores.push(`Campos no permitidos: ${desconocidos.join(', ')}`);

  for (const [campo, regla] of Object.entries(esquema)) {
    const valor = cuerpo[campo];
    if (valor === undefined) {
      if (regla.requerido && !parcial) errores.push(`${campo} es obligatorio`);
      continue;
    }
    if (valor === null) {
      if (regla.nulo) datos[campo] = null;
      else errores.push(`${campo} no puede ser null`);
      continue;
    }
    const [convertido, error] = validarCampo(campo, regla, valor);
    if (error) errores.push(error);
    else datos[campo] = convertido;
  }

  if (parcial && !errores.length && Object.keys(datos).length === 0) {
    errores.push('Envía al menos un campo para actualizar');
  }
  if (errores.length) throw datosInvalidos(errores);
  return datos;
}

/** Valida que :id sea un entero positivo. */
function validarId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw datosInvalidos(['El id debe ser un número entero positivo']);
  }
  return id;
}

module.exports = { validar, validarId };
