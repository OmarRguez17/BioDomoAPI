// Autor: Omar Emmanuel Rodriguez Barboza
const { Router } = require('express');
const c = require('../controllers/comandos.controller');
const { requiereClave } = require('../middlewares/autenticacion');

const router = Router();
router.get('/', c.listar);
router.get('/pendientes', c.pendientes);
router.get('/:id', c.obtener);
router.post('/', requiereClave, c.crear);
router.put('/:id', requiereClave, c.reemplazar);
router.patch('/:id/enviado', requiereClave, c.marcarEnviado);
router.patch('/:id', requiereClave, c.actualizar);
router.delete('/:id', requiereClave, c.eliminar);

module.exports = router;
