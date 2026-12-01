import { Router } from 'express';
import { obterRecursos, verificarStatusFirebase } from '../controllers/healthController.js';

const router = Router();

router.get('/firebase/status', verificarStatusFirebase);
router.get('/recursos', obterRecursos);

export default router;
