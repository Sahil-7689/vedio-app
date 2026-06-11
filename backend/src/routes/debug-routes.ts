import { Router } from 'express';
import {
  getDebugState,
  getDebugOperations,
  getDebugRewards,
  getDebugNotifications,
  resetDatabase,
} from '../controllers/debug-controller';

const router = Router();

router.get('/state', getDebugState);
router.get('/operations', getDebugOperations);
router.get('/rewards', getDebugRewards);
router.get('/notifications', getDebugNotifications);
router.post('/reset', resetDatabase);

export default router;
