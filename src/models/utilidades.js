// Autor: Omar Emmanuel Rodriguez Barboza
// Arma un UPDATE solo con los campos recibidos: { nombre: 'x' } -> "nombre = $1".
function armarSet(datos, columnas) {
  const partes = [];
  const valores = [];
  for (const [campo, valor] of Object.entries(datos)) {
    valores.push(valor);
    partes.push(`${columnas[campo]} = $${valores.length}`);
  }
  return { set: partes.join(', '), valores };
}

module.exports = { armarSet };
