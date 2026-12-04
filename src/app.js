// Autor: Omar Emmanuel Rodriguez Barboza
// Arma la aplicación Express: seguridad, JSON, rutas y manejo de errores.
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const sistema = require('./controllers/sistema.controller');
const { rutaNoEncontrada, manejarErrores } = require('./middlewares/errores');

const app = express();
app.set('trust proxy', 1); // Render pone un proxy delante: así se lee la IP real del cliente
app.set('json spaces', 2);

app.use(helmet()); // encabezados de seguridad
app.use(cors()); // permite consumir la API desde la app Android y el dashboard web
app.use(express.json({ limit: '50kb' })); // lee cuerpos JSON
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/', sistema.indice);
app.get('/api', sistema.indice);
app.get('/api/salud', sistema.salud);
app.get('/api/estado', sistema.estado);
app.use('/api/plantas', require('./routes/plantas.routes'));
app.use('/api/lecturas', require('./routes/lecturas.routes'));
app.use('/api/comandos', require('./routes/comandos.routes'));

app.use(rutaNoEncontrada);
app.use(manejarErrores);

module.exports = app;
