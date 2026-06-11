import { Router } from 'express';
import {
  startSession,
  completeSession,
  failSession,
  getSessions,
} from '../controllers/session-controller';

const router = Router();

router.post('/start', startSession);
router.post('/complete', completeSession);
router.post('/fail', failSession);
router.get('/', getSessions);

export default router;
