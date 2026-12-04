// Autor: Omar Emmanuel Rodriguez Barboza
// Punto de entrada: crea las tablas, carga datos de ejemplo (opcional) y levanta el servidor.
const app = require('./app');
const config = require('./config');
const db = require('./db');

async function iniciar() {
  await db.migrar();
  if (config.seed && (await db.sembrar())) console.log('Datos de ejemplo cargados');
  if (!config.apiKey) console.warn('AVISO: API_KEY no está definida; las rutas de escritura responderán 503');

  const servidor = app.listen(config.puerto, '0.0.0.0', () => {
    console.log(`BioDomo API escuchando en el puerto ${config.puerto}`);
  });

  // Cierre ordenado (Render envía SIGTERM al redeplegar).
  const cerrar = () => servidor.close(() => db.pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', cerrar);
  process.on('SIGINT', cerrar);
}

iniciar().catch((err) => {
  console.error('No se pudo iniciar la API:', err);
  process.exit(1);
});
