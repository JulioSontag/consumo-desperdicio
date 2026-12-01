import { Router } from 'express';
import { obterRecursos, verificarStatusFirebase } from '../controllers/healthController.js';
import {
  deleteConsumo,
  getConsumos,
  postConsumo,
} from '../controllers/consumoController.js';
import { postSeed, postSimularAnalise } from '../controllers/analiseController.js';

const router = Router();

router.get('/firebase/status', verificarStatusFirebase);
router.get('/recursos', obterRecursos);

router.get('/consumos', getConsumos);
router.post('/consumos', postConsumo);
router.delete('/consumos/:id', deleteConsumo);

router.post('/analise/simular', postSimularAnalise);
router.post('/seed', postSeed);

export default router;
