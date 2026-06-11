import { Request, Response } from 'express';
import syncService from '../services/sync-service';

export async function handleSync(req: Request, res: Response) {
  try {
    const { deviceId, knownOperations, operations } = req.body;

    if (!deviceId || !Array.isArray(knownOperations) || !Array.isArray(operations)) {
      return res.status(400).json({
        error: 'Invalid request body. Requires deviceId, knownOperations[], and operations[]',
      });
    }

    const result = await syncService.processSync(deviceId, knownOperations, operations);

    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Error during synchronization:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}
