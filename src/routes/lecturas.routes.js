// Autor: Omar Emmanuel Rodriguez Barboza
const { Router } = require('express');
const c = require('../controllers/lecturas.controller');
const { requiereClave } = require('../middlewares/autenticacion');

const router = Router();
// Las rutas fijas van antes de "/:id" para que "ultima" no se confunda con un id.
router.get('/', c.listar);
router.get('/ultima', c.ultima);
router.get('/estadisticas', c.estadisticas);
router.get('/:id', c.obtener);
router.post('/', requiereClave, c.crear);
router.put('/:id', requiereClave, c.reemplazar);
router.patch('/:id', requiereClave, c.actualizar);
router.delete('/:id', requiereClave, c.eliminar);

module.exports = router;
