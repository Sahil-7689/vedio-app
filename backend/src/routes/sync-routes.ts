import { Router } from 'express';
import { handleSync } from '../controllers/sync-controller';

const router = Router();

router.post('/', handleSync);

export default router;
