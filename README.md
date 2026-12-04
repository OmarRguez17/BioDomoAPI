# BioDomo API

API RESTful del **Bio-Domo**, un invernadero IoT con sensores (humedad del suelo, temperatura y humedad del aire) y actuadores (bomba de agua y luz). Guarda las plantas del domo, las lecturas que envía el Arduino a través de la Raspberry Pi y los comandos que mandan la app Android y el dashboard web.

**Autor:** Omar Emmanuel Rodriguez Barboza · Programación de Dispositivos Móviles · Entregable 2

| | |
|---|---|
| **Producción (Bio-Domo)** | https://biodomo.talabarteriarodriguez.com (VPS Ubuntu · Nginx + HTTPS · PM2 · MySQL) |
| **Repositorio** | https://github.com/OmarRguez17/BioDomoAPI |

> El Bio-Domo funciona en producción en un VPS propio. Esta versión de la API agrega el CRUD completo (GET, POST, PUT, PATCH, DELETE) y está lista para desplegarse en Render con el archivo `render.yaml` (ver [Despliegue](#despliegue-en-render)).

## Tecnologías

| Capa | Herramienta |
|---|---|
| Lenguaje y servidor | Node.js 22, Express 5 |
| Base de datos | PostgreSQL 16 (driver `pg` con pool de conexiones) |
| Seguridad | `helmet` (encabezados), `cors`, `express-rate-limit` (300 peticiones/min), clave `x-api-key` |
| Pruebas | `node:test` + `supertest` (27 pruebas de integración) |
| Despliegue | Render (servicio web + PostgreSQL), definido en `render.yaml` |

## Arquitectura

```
Cliente (app Android / dashboard / Raspberry Pi)
        │  HTTPS + JSON
        ▼
  routes/       → define URL y método HTTP, y qué rutas exigen x-api-key
  controllers/  → valida la petición y elige el código de estado
  models/       → consultas SQL parametrizadas y serialización a JSON
        │
        ▼
  PostgreSQL (tablas: plantas, lecturas, comandos)
```

```
src/
├─ server.js            arranque: crea tablas, datos de ejemplo y levanta el servidor
├─ app.js               middlewares, rutas y manejo de errores
├─ config.js            variables de entorno
├─ db.js                pool de PostgreSQL y migración
├─ routes/              plantas, lecturas, comandos
├─ controllers/         lógica de cada endpoint
├─ models/              SQL + serializar() de cada tabla
├─ middlewares/         autenticación y errores
└─ utils/               validación, paginación y errores HTTP
db/schema.sql           definición de tablas
db/seed.sql             datos de ejemplo
test/api.test.js        pruebas de integración
```

### Serialización

La base de datos usa `snake_case` y la API responde en `camelCase`. Cada modelo tiene una función `serializar()` que convierte la fila de PostgreSQL al JSON de la API: por ejemplo, `humedad_suelo` pasa a `humedadSuelo`, los `NUMERIC` se convierten en números, las fechas `DATE` quedan como `"AAAA-MM-DD"` y los `TIMESTAMPTZ` quedan en ISO 8601 UTC.

## Autenticación

Los ejemplos usan `http://localhost:3000`; en producción se reemplaza por la URL del servidor.

- Las peticiones **GET** son públicas.
- **POST, PUT, PATCH y DELETE** requieren el encabezado `x-api-key` con la clave configurada en la variable `API_KEY`. Si falta o es incorrecta, la API responde `401`.

```bash
curl -X POST http://localhost:3000/api/plantas \
  -H "Content-Type: application/json" \
  -H "x-api-key: TU_API_KEY" \
  -d '{"nombre":"Menta","especie":"Mentha spicata","humedadMin":40,"humedadMax":75}'
```

## Códigos de estado

| Código | Cuándo |
|---|---|
| `200 OK` | GET, PUT y PATCH correctos |
| `201 Created` | POST correcto; incluye el encabezado `Location` con la URL del nuevo recurso |
| `204 No Content` | DELETE correcto (sin cuerpo) |
| `400 Bad Request` | Datos inválidos, campos desconocidos, JSON mal formado o id no numérico |
| `401 Unauthorized` | Falta `x-api-key` o es incorrecta |
| `404 Not Found` | El recurso o la ruta no existe |
| `409 Conflict` | Ya existe una planta con ese nombre |
| `413 Payload Too Large` | Cuerpo mayor a 50 KB |
| `429 Too Many Requests` | Más de 300 peticiones por minuto |
| `500` / `503` | Error interno / base de datos no disponible |

Todos los errores tienen el mismo formato:

```json
{
  "error": {
    "codigo": "DATOS_INVALIDOS",
    "mensaje": "La petición tiene datos inválidos",
    "detalles": ["especie es obligatorio", "humedadMin debe ser menor o igual a 100"]
  }
}
```

## Paginación

Los listados aceptan `?pagina=` (desde 1) y `?limite=`, y responden así:

```json
{
  "datos": [ ... ],
  "paginacion": { "pagina": 1, "limite": 20, "total": 4, "paginas": 1 }
}
```

---

## Endpoints

### Sistema

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/` o `/api` | Índice con todos los endpoints | 200 |
| GET | `/api/salud` | Verifica que la API y la base de datos respondan | 200, 503 |
| GET | `/api/estado` | Resumen: última lectura, si el domo está en línea (lectura de menos de 40 s), comandos pendientes y plantas activas | 200 |

### Plantas — `/api/plantas`

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/api/plantas` | Lista plantas. Filtros: `?activa=true\|false`, `?buscar=texto` (nombre o especie), paginación | 200, 400 |
| GET | `/api/plantas/:id` | Obtiene una planta | 200, 400, 404 |
| GET | `/api/plantas/:id/riego` | Compara la última humedad del suelo con el rango ideal de la planta | 200, 404 |
| POST | `/api/plantas` 🔑 | Crea una planta | 201, 400, 401, 409 |
| PUT | `/api/plantas/:id` 🔑 | Reemplaza la planta completa | 200, 400, 401, 404, 409 |
| PATCH | `/api/plantas/:id` 🔑 | Modifica solo los campos enviados | 200, 400, 401, 404, 409 |
| DELETE | `/api/plantas/:id` 🔑 | Elimina la planta | 204, 401, 404 |

**Campos**

| Campo | Tipo | Reglas |
|---|---|---|
| `nombre` | texto | Obligatorio, máximo 60 caracteres, único |
| `especie` | texto | Obligatorio, máximo 80 caracteres |
| `ubicacion` | texto o null | Máximo 40 caracteres |
| `fechaSiembra` | `"AAAA-MM-DD"` | Opcional en POST (hoy por defecto), obligatorio en PUT |
| `humedadMin` | entero 0–100 | 30 por defecto; debe ser menor que `humedadMax` |
| `humedadMax` | entero 0–100 | 70 por defecto |
| `activa` | booleano | `true` por defecto |
| `notas` | texto o null | Máximo 500 caracteres |

Respuesta de ejemplo (`GET /api/plantas/2`):

```json
{
  "id": 2,
  "nombre": "Albahaca",
  "especie": "Ocimum basilicum",
  "ubicacion": "Charola A",
  "fechaSiembra": "2026-11-04",
  "humedadMin": 35,
  "humedadMax": 70,
  "activa": true,
  "notas": "Podar las flores",
  "creadoEn": "2026-12-04T16:32:48.150Z",
  "actualizadoEn": "2026-12-04T16:32:48.150Z"
}
```

`GET /api/plantas/1/riego`:

```json
{
  "planta": { "id": 1, "nombre": "Lechuga 1", "humedadMin": 40, "humedadMax": 80 },
  "humedadSuelo": 12,
  "lecturaEn": "2026-12-04T17:05:10.000Z",
  "necesitaRiego": true,
  "estado": "regar",
  "mensaje": "El suelo está al 12% y Lechuga 1 necesita al menos 40%"
}
```

`estado` puede ser `regar`, `ok`, `exceso` o `sin_datos`.

### Lecturas de sensores — `/api/lecturas`

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/api/lecturas` | Lista lecturas, de la más reciente a la más vieja. Filtro `?horas=1..720`; paginación con límite de hasta 500 | 200, 400 |
| GET | `/api/lecturas/ultima` | Lectura más reciente | 200, 404 |
| GET | `/api/lecturas/estadisticas` | Mínimo, máximo y promedio de cada sensor (`?horas=24` por defecto) | 200, 400 |
| GET | `/api/lecturas/:id` | Obtiene una lectura | 200, 400, 404 |
| POST | `/api/lecturas` 🔑 | Registra una lectura (la usa la Raspberry Pi) | 201, 400, 401 |
| PUT | `/api/lecturas/:id` 🔑 | Reemplaza una lectura | 200, 400, 401, 404 |
| PATCH | `/api/lecturas/:id` 🔑 | Corrige campos de una lectura | 200, 400, 401, 404 |
| DELETE | `/api/lecturas/:id` 🔑 | Elimina una lectura | 204, 401, 404 |

| Campo | Tipo | Reglas |
|---|---|---|
| `humedadSuelo` | entero | Obligatorio, 0–100 (%) |
| `sueloRaw` | entero o null | 0–1023 (lectura analógica del FC-28) |
| `temperatura` | decimal | Obligatorio, -40 a 85 (°C, DHT11) |
| `humedadAire` | decimal | Obligatorio, 0–100 (%) |
| `bomba`, `luz` | booleano (o 1/0) | `false` por defecto |

```bash
curl -X POST http://localhost:3000/api/lecturas \
  -H "Content-Type: application/json" -H "x-api-key: TU_API_KEY" \
  -d '{"humedadSuelo":48,"sueloRaw":676,"temperatura":24.5,"humedadAire":60,"bomba":0,"luz":1}'
```

### Comandos — `/api/comandos`

Flujo: la app crea un comando, la Raspberry Pi consulta `/pendientes` cada 2 segundos, se lo envía al Arduino por USB y lo marca como entregado con `PATCH /api/comandos/:id/enviado`. Un comando con más de 60 segundos sin entregarse ya no aparece en `/pendientes`, para que la bomba no se encienda con una orden atrasada.

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/api/comandos` | Historial. Filtros: `?enviado=true\|false`, `?actuador=bomba\|luz`, paginación | 200, 400 |
| GET | `/api/comandos/pendientes` | Comandos no entregados de los últimos 60 s | 200 |
| GET | `/api/comandos/:id` | Obtiene un comando | 200, 400, 404 |
| POST | `/api/comandos` 🔑 | Crea un comando | 201, 400, 401 |
| PUT | `/api/comandos/:id` 🔑 | Reemplaza un comando | 200, 400, 401, 404 |
| PATCH | `/api/comandos/:id` 🔑 | Modifica campos de un comando | 200, 400, 401, 404 |
| PATCH | `/api/comandos/:id/enviado` 🔑 | Marca el comando como entregado (guarda `enviadoEn`) | 200, 401, 404 |
| DELETE | `/api/comandos/:id` 🔑 | Elimina un comando | 204, 401, 404 |

| Campo | Tipo | Reglas |
|---|---|---|
| `actuador` | texto | Obligatorio: `bomba` o `luz` |
| `estado` | booleano (o 1/0) | Obligatorio: `true` = encender |
| `origen` | texto | `app` (por defecto), `dashboard`, `api` o `automatico` |
| `enviado` | booleano | `false` por defecto |

🔑 = requiere `x-api-key`

---

## Ejecutar en local

Requisitos: Node.js 20 o más reciente y PostgreSQL (o Docker).

```bash
# 1. Base de datos con Docker
docker run -d --name biodomo-pg -e POSTGRES_USER=biodomo -e POSTGRES_PASSWORD=biodomo \
  -e POSTGRES_DB=biodomo -p 5432:5432 postgres:16-alpine

# 2. Dependencias y configuración
npm install
cp .env.example .env      # editar API_KEY

# 3. Arrancar (crea las tablas solas)
npm start                 # http://localhost:3000

# 4. Pruebas
npm test
```

## Despliegue en Render

1. En Render: **New → Blueprint** y elegir este repositorio. Render lee `render.yaml` y crea:
   - `biodomo-db`: PostgreSQL gratuito.
   - `biodomo-api`: servicio web Node.js con `DATABASE_URL` conectada a la base de datos.
2. Escribir el valor de `API_KEY` cuando Render lo pida.
3. Render instala dependencias (`npm ci`), arranca con `npm start` y revisa `/api/salud` antes de publicar.
4. Cada `git push` a `main` vuelve a desplegar la API automáticamente.

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión de PostgreSQL (Render la llena sola) |
| `API_KEY` | Clave para las rutas de escritura |
| `SEED` | `true` carga datos de ejemplo si la base de datos está vacía |
| `DB_SSL` | `true` si la base de datos exige SSL (solo para conexiones externas) |
| `PORT` | Puerto (Render lo asigna) |
