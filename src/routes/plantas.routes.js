// Autor: Omar Emmanuel Rodriguez Barboza
const { Router } = require('express');
const c = require('../controllers/plantas.controller');
const { requiereClave } = require('../middlewares/autenticacion');

const router = Router();
router.get('/', c.listar);
router.get('/:id', c.obtener);
router.get('/:id/riego', c.riego);
router.post('/', requiereClave, c.crear);
router.put('/:id', requiereClave, c.reemplazar);
router.patch('/:id', requiereClave, c.actualizar);
router.delete('/:id', requiereClave, c.eliminar);

module.exports = router;
