// Autor: Omar Emmanuel Rodriguez Barboza
// Rutas generales: índice de la API, estado del Bio-Domo y verificación de salud.
const db = require('../db');
const config = require('../config');
const Lectura = require('../models/lectura.model');
const Comando = require('../models/comando.model');
const { version } = require('../../package.json');

// GET /  -> 200: índice con todos los endpoints
function indice(req, res) {
  res.json({
    nombre: 'BioDomo API',
    descripcion: 'API RESTful del Bio-Domo, invernadero IoT con sensores y actuadores',
    autor: 'Omar Emmanuel Rodriguez Barboza',
    version,
    documentacion: 'https://github.com/OmarRguez17/BioDomoAPI#readme',
    autenticacion: 'Las peticiones POST, PUT, PATCH y DELETE requieren el encabezado x-api-key',
    endpoints: {
      sistema: ['GET /api/salud', 'GET /api/estado'],
      plantas: [
        'GET /api/plantas', 'GET /api/plantas/:id', 'GET /api/plantas/:id/riego',
        'POST /api/plantas', 'PUT /api/plantas/:id', 'PATCH /api/plantas/:id', 'DELETE /api/plantas/:id',
      ],
      lecturas: [
        'GET /api/lecturas', 'GET /api/lecturas/ultima', 'GET /api/lecturas/estadisticas', 'GET /api/lecturas/:id',
        'POST /api/lecturas', 'PUT /api/lecturas/:id', 'PATCH /api/lecturas/:id', 'DELETE /api/lecturas/:id',
      ],
      comandos: [
        'GET /api/comandos', 'GET /api/comandos/pendientes', 'GET /api/comandos/:id',
        'POST /api/comandos', 'PUT /api/comandos/:id', 'PATCH /api/comandos/:id',
        'PATCH /api/comandos/:id/enviado', 'DELETE /api/comandos/:id',
      ],
    },
  });
}

// GET /api/salud  -> 200 si la base de datos responde, 503 si no
async function salud(req, res) {
  const inicio = Date.now();
  try {
    await db.query('SELECT 1');
    res.json({ estado: 'ok', baseDeDatos: 'conectada', latenciaMs: Date.now() - inicio, activoSegundos: Math.round(process.uptime()) });
  } catch {
    res.status(503).json({ estado: 'error', baseDeDatos: 'sin conexión' });
  }
}

// GET /api/estado  -> 200: resumen para la app y el dashboard
async function estado(req, res) {
  const [lectura, pendientes, plantas] = await Promise.all([
    Lectura.ultima(),
    Comando.contarPendientes(),
    db.query('SELECT COUNT(*) AS n FROM plantas WHERE activa'),
  ]);
  const segundos = lectura ? Math.round((Date.now() - new Date(lectura.creadoEn).getTime()) / 1000) : null;
  res.json({
    enLinea: segundos !== null && segundos < config.segundosEnLinea,
    segundosDesdeUltimaLectura: segundos,
    ultimaLectura: lectura,
    comandosPendientes: pendientes,
    plantasActivas: plantas.rows[0].n,
  });
}

module.exports = { indice, salud, estado };
