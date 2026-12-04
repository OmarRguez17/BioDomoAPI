// Autor: Omar Emmanuel Rodriguez Barboza
// Lee ?pagina=&limite= de la URL y arma el bloque "paginacion" de las respuestas.
const { datosInvalidos } = require('./errores');

function leerPaginacion(query, { limitePorDefecto = 20, limiteMaximo = 100 } = {}) {
  const pagina = query.pagina === undefined ? 1 : Number(query.pagina);
  const limite = query.limite === undefined ? limitePorDefecto : Number(query.limite);
  const errores = [];
  if (!Number.isInteger(pagina) || pagina < 1) errores.push('pagina debe ser un entero mayor o igual a 1');
  if (!Number.isInteger(limite) || limite < 1 || limite > limiteMaximo) {
    errores.push(`limite debe ser un entero entre 1 y ${limiteMaximo}`);
  }
  if (errores.length) throw datosInvalidos(errores);
  return { pagina, limite, desplazamiento: (pagina - 1) * limite };
}

const armarPaginacion = ({ pagina, limite }, total) => ({
  pagina,
  limite,
  total,
  paginas: Math.ceil(total / limite),
});

/** Convierte "true"/"false" de la URL a booleano; undefined si no viene. */
function leerBooleano(valor, nombre) {
  if (valor === undefined) return undefined;
  if (valor === 'true') return true;
  if (valor === 'false') return false;
  throw datosInvalidos([`${nombre} debe ser true o false`]);
}

module.exports = { leerPaginacion, armarPaginacion, leerBooleano };
