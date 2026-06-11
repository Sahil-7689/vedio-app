import { Router } from 'express';
import {
  getSubjects,
  updateTaskStatus,
  deleteTask,
} from '../controllers/task-controller';

const router = Router();

router.get('/subjects', getSubjects);
router.patch('/tasks/:id/status', updateTaskStatus);
router.delete('/tasks/:id', deleteTask);

export default router;
