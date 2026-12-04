-- Autor: Omar Emmanuel Rodriguez Barboza
-- Datos de ejemplo: plantas del domo, 24 h de lecturas (una por hora) y dos comandos.

INSERT INTO plantas (nombre, especie, ubicacion, fecha_siembra, humedad_min, humedad_max, notas) VALUES
  ('Lechuga 1',       'Lactuca sativa',          'Charola A', CURRENT_DATE - 21, 40, 80, 'Riego frecuente, sombra parcial'),
  ('Albahaca',        'Ocimum basilicum',        'Charola A', CURRENT_DATE - 30, 35, 70, 'Podar las flores'),
  ('Cilantro',        'Coriandrum sativum',      'Charola B', CURRENT_DATE - 14, 35, 65, NULL),
  ('Jitomate cherry', 'Solanum lycopersicum',    'Maceta 1',  CURRENT_DATE - 45, 30, 60, 'Necesita tutor');

INSERT INTO lecturas (humedad_suelo, suelo_raw, temperatura, humedad_aire, bomba, luz, creado_en)
SELECT
  (55 + 15 * sin(h / 3.0))::int,
  (1023 - (55 + 15 * sin(h / 3.0)) * 7.23)::int,
  round((24 + 4 * sin((h - 6) / 3.8))::numeric, 1),
  round((62 - 8 * sin((h - 6) / 3.8))::numeric, 1),
  (h % 8 = 0),
  (h BETWEEN 18 AND 22),
  NOW() - make_interval(hours => 24 - h)
FROM generate_series(1, 24) AS h;

INSERT INTO comandos (actuador, estado, origen, enviado, creado_en, enviado_en) VALUES
  ('luz',   TRUE,  'dashboard', TRUE, NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
  ('bomba', TRUE,  'app',       TRUE, NOW() - INTERVAL '1 hour',  NOW() - INTERVAL '1 hour');
