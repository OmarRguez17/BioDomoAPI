// Autor: Omar Emmanuel Rodriguez Barboza
// Lee la configuración desde variables de entorno (.env en local, panel de Render en producción).
require('dotenv').config({ quiet: true });

module.exports = {
  puerto: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  // Clave para operaciones de escritura (POST, PUT, PATCH, DELETE). Se envía en el encabezado x-api-key.
  apiKey: process.env.API_KEY || '',
  // DB_SSL=true cuando la base de datos externa exige SSL (p. ej. la URL externa de Render).
  dbSsl: process.env.DB_SSL === 'true',
  // SEED=true carga datos de ejemplo la primera vez (solo si las tablas están vacías).
  seed: process.env.SEED === 'true',
  // Segundos sin lecturas para considerar el Bio-Domo "fuera de línea".
  segundosEnLinea: 40,
};
