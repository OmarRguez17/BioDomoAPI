// Autor: Omar Emmanuel Rodriguez Barboza
// Pruebas de integración: recorren el CRUD completo contra una base de datos PostgreSQL real.
// Ejecutar con:  npm test   (usa DATABASE_URL del archivo .env)
process.env.API_KEY = 'clave_de_pruebas';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

const CLAVE = { 'x-api-key': 'clave_de_pruebas' };
const nombreUnico = `Prueba ${Date.now()}`;

before(async () => {
  await db.migrar();
});

after(async () => {
  await db.query("DELETE FROM plantas WHERE nombre LIKE 'Prueba %'");
  await db.pool.end();
});

describe('Sistema', () => {
  test('GET / devuelve el índice de endpoints', async () => {
    const res = await request(app).get('/').expect(200).expect('Content-Type', /json/);
    assert.equal(res.body.nombre, 'BioDomo API');
    assert.ok(res.body.endpoints.plantas.length > 0);
  });

  test('GET /api/salud confirma la conexión a la base de datos', async () => {
    const res = await request(app).get('/api/salud').expect(200);
    assert.equal(res.body.baseDeDatos, 'conectada');
  });

  test('una ruta inexistente responde 404 en JSON', async () => {
    const res = await request(app).get('/api/no-existe').expect(404);
    assert.equal(res.body.error.codigo, 'RUTA_NO_ENCONTRADA');
  });

  test('un JSON mal formado responde 400', async () => {
    const res = await request(app).post('/api/plantas').set(CLAVE)
      .set('Content-Type', 'application/json').send('{"nombre": ').expect(400);
    assert.equal(res.body.error.codigo, 'JSON_INVALIDO');
  });
});

describe('Plantas: CRUD completo', () => {
  let id;

  test('POST sin x-api-key responde 401', async () => {
    await request(app).post('/api/plantas').send({ nombre: nombreUnico, especie: 'x' }).expect(401);
  });

  test('POST con datos inválidos responde 400 con detalles', async () => {
    const res = await request(app).post('/api/plantas').set(CLAVE)
      .send({ nombre: '', humedadMin: 150 }).expect(400);
    assert.equal(res.body.error.codigo, 'DATOS_INVALIDOS');
    assert.ok(res.body.error.detalles.length >= 2);
  });

  test('POST crea la planta: 201 + Location', async () => {
    const res = await request(app).post('/api/plantas').set(CLAVE)
      .send({ nombre: nombreUnico, especie: 'Mentha spicata', humedadMin: 40, humedadMax: 75 })
      .expect(201);
    id = res.body.id;
    assert.equal(res.headers.location, `/api/plantas/${id}`);
    assert.equal(res.body.activa, true);
    assert.match(res.body.fechaSiembra, /^\d{4}-\d{2}-\d{2}$/);
  });

  test('POST con nombre repetido responde 409', async () => {
    await request(app).post('/api/plantas').set(CLAVE)
      .send({ nombre: nombreUnico, especie: 'otra' }).expect(409);
  });

  test('GET /:id devuelve la planta', async () => {
    const res = await request(app).get(`/api/plantas/${id}`).expect(200);
    assert.equal(res.body.nombre, nombreUnico);
  });

  test('GET lista con búsqueda y paginación', async () => {
    const res = await request(app).get('/api/plantas').query({ buscar: 'mentha', limite: 5 }).expect(200);
    assert.ok(res.body.datos.some((p) => p.id === id));
    assert.equal(res.body.paginacion.limite, 5);
  });

  test('PUT reemplaza la planta completa', async () => {
    const res = await request(app).put(`/api/plantas/${id}`).set(CLAVE)
      .send({ nombre: nombreUnico, especie: 'Mentha piperita', fechaSiembra: '2026-11-01', humedadMin: 45, humedadMax: 80 })
      .expect(200);
    assert.equal(res.body.especie, 'Mentha piperita');
    assert.equal(res.body.fechaSiembra, '2026-11-01');
    assert.equal(res.body.notas, null);
  });

  test('PATCH cambia solo un campo', async () => {
    const res = await request(app).patch(`/api/plantas/${id}`).set(CLAVE).send({ activa: false }).expect(200);
    assert.equal(res.body.activa, false);
    assert.equal(res.body.especie, 'Mentha piperita');
  });

  test('PATCH con humedadMin mayor que humedadMax responde 400', async () => {
    await request(app).patch(`/api/plantas/${id}`).set(CLAVE).send({ humedadMin: 95 }).expect(400);
  });

  test('GET /:id/riego indica si necesita agua', async () => {
    const res = await request(app).get(`/api/plantas/${id}/riego`).expect(200);
    assert.ok(['regar', 'ok', 'exceso', 'sin_datos'].includes(res.body.estado));
  });

  test('DELETE responde 204 y después la planta ya no existe (404)', async () => {
    await request(app).delete(`/api/plantas/${id}`).set(CLAVE).expect(204);
    await request(app).get(`/api/plantas/${id}`).expect(404);
    await request(app).delete(`/api/plantas/${id}`).set(CLAVE).expect(404);
  });

  test('un id que no es número responde 400', async () => {
    await request(app).get('/api/plantas/abc').expect(400);
  });
});

describe('Lecturas de sensores', () => {
  let id;

  test('POST guarda una lectura (201)', async () => {
    const res = await request(app).post('/api/lecturas').set(CLAVE)
      .send({ humedadSuelo: 12, sueloRaw: 940, temperatura: 26.4, humedadAire: 58.5, bomba: 0, luz: 1 })
      .expect(201);
    id = res.body.id;
    assert.equal(res.body.temperatura, 26.4);
    assert.equal(res.body.bomba, false);
    assert.equal(res.body.luz, true);
  });

  test('GET /ultima devuelve la lectura más reciente', async () => {
    const res = await request(app).get('/api/lecturas/ultima').expect(200);
    assert.equal(res.body.id, id);
  });

  test('GET lista filtrada por horas', async () => {
    const res = await request(app).get('/api/lecturas').query({ horas: 1 }).expect(200);
    assert.ok(res.body.datos.some((l) => l.id === id));
  });

  test('GET /estadisticas calcula mínimos, máximos y promedios', async () => {
    const res = await request(app).get('/api/lecturas/estadisticas').query({ horas: 24 }).expect(200);
    assert.ok(res.body.totalLecturas >= 1);
    assert.ok(res.body.temperatura.max >= res.body.temperatura.min);
  });

  test('POST con humedad fuera de rango responde 400', async () => {
    await request(app).post('/api/lecturas').set(CLAVE)
      .send({ humedadSuelo: 140, temperatura: 20, humedadAire: 50 }).expect(400);
  });

  test('PATCH corrige un valor y DELETE la elimina', async () => {
    const res = await request(app).patch(`/api/lecturas/${id}`).set(CLAVE).send({ temperatura: 25 }).expect(200);
    assert.equal(res.body.temperatura, 25);
    await request(app).delete(`/api/lecturas/${id}`).set(CLAVE).expect(204);
  });
});

describe('Comandos (bomba y luz)', () => {
  let id;

  test('POST crea un comando pendiente', async () => {
    const res = await request(app).post('/api/comandos').set(CLAVE)
      .send({ actuador: 'bomba', estado: true, origen: 'app' }).expect(201);
    id = res.body.id;
    assert.equal(res.body.enviado, false);
    assert.equal(res.body.enviadoEn, null);
  });

  test('aparece en /pendientes', async () => {
    const res = await request(app).get('/api/comandos/pendientes').expect(200);
    assert.ok(res.body.datos.some((c) => c.id === id));
  });

  test('PATCH /:id/enviado lo marca como entregado', async () => {
    const res = await request(app).patch(`/api/comandos/${id}/enviado`).set(CLAVE).expect(200);
    assert.equal(res.body.enviado, true);
    assert.ok(res.body.enviadoEn);
    const pend = await request(app).get('/api/comandos/pendientes').expect(200);
    assert.ok(!pend.body.datos.some((c) => c.id === id));
  });

  test('actuador desconocido responde 400', async () => {
    await request(app).post('/api/comandos').set(CLAVE).send({ actuador: 'ventilador', estado: true }).expect(400);
  });

  test('PUT reemplaza el comando y DELETE lo borra', async () => {
    const res = await request(app).put(`/api/comandos/${id}`).set(CLAVE)
      .send({ actuador: 'luz', estado: false }).expect(200);
    assert.equal(res.body.actuador, 'luz');
    assert.equal(res.body.enviado, false);
    await request(app).delete(`/api/comandos/${id}`).set(CLAVE).expect(204);
    await request(app).get(`/api/comandos/${id}`).expect(404);
  });
});
