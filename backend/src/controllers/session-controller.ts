import { Request, Response } from 'express';
import prisma from '../prisma/client';
import { rewardService } from '../services/reward-service';
import crypto from 'crypto';

/**
 * Checks if incoming update should win based on Lamport clock rules.
 */
function shouldApplyUpdate(
  currentLamport: number,
  currentDeviceId: string,
  incomingLamport: number,
  incomingDeviceId: string
): boolean {
  if (incomingLamport > currentLamport) return true;
  if (incomingLamport < currentLamport) return false;
  return incomingDeviceId > currentDeviceId;
}

export async function startSession(req: Request, res: Response) {
  try {
    const { sessionId, deviceId, targetMinutes, startedAt, lamportCounter } = req.body;

    if (!sessionId || !deviceId || !targetMinutes || !startedAt || lamportCounter === undefined) {
      return res.status(400).json({ error: 'Missing required focus session start parameters.' });
    }

    const studentId = 'student-1';
    
    // Check if session already exists
    const current = await prisma.focusSession.findUnique({
      where: { id: sessionId },
    });

    let session;
    if (!current) {
      session = await prisma.focusSession.create({
        data: {
          id: sessionId,
          studentId,
          deviceId,
          targetMinutes: Number(targetMinutes),
          startedAt: new Date(startedAt),
          status: 'running',
          lamport: Number(lamportCounter),
          lastDeviceId: deviceId,
        },
      });
    } else {
      session = current;
    }

    // Log this operation
    const opPayload = JSON.stringify({
      studentId,
      deviceId,
      targetMinutes,
      startedAt,
      status: 'running',
    });

    await prisma.operationLog.create({
      data: {
        operationId: crypto.randomUUID(),
        deviceId,
        studentId,
        entityType: 'FocusSession',
        entityId: sessionId,
        operationType: 'CREATE',
        payload: opPayload,
        lamportCounter: Number(lamportCounter),
      },
    });

    return res.status(201).json(session);
  } catch (error: any) {
    console.error('Error starting focus session:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function completeSession(req: Request, res: Response) {
  try {
    const { sessionId, deviceId, completedAt, lamportCounter } = req.body;

    if (!sessionId || !deviceId || !completedAt || lamportCounter === undefined) {
      return res.status(400).json({ error: 'Missing required focus session complete parameters.' });
    }

    const current = await prisma.focusSession.findUnique({
      where: { id: sessionId },
    });

    if (!current) {
      return res.status(404).json({ error: `Focus session ${sessionId} not found.` });
    }

    let session = current;
    const isNewer = shouldApplyUpdate(current.lamport, current.lastDeviceId, Number(lamportCounter), deviceId);

    if (isNewer) {
      session = await prisma.focusSession.update({
        where: { id: sessionId },
        data: {
          completedAt: new Date(completedAt),
          status: 'success',
          lamport: Number(lamportCounter),
          lastDeviceId: deviceId,
        },
      });
    }

    // Log the operation
    const opPayload = JSON.stringify({
      completedAt,
      status: 'success',
    });

    await prisma.operationLog.create({
      data: {
        operationId: crypto.randomUUID(),
        deviceId,
        studentId: current.studentId,
        entityType: 'FocusSession',
        entityId: sessionId,
        operationType: 'UPDATE',
        payload: opPayload,
        lamportCounter: Number(lamportCounter),
      },
    });

    // Check if successfully completed to reward
    if (session.status === 'success') {
      await rewardService.rewardFocusSession(session.id, session.studentId, session.targetMinutes);
    }

    return res.status(200).json(session);
  } catch (error: any) {
    console.error('Error completing focus session:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function failSession(req: Request, res: Response) {
  try {
    const { sessionId, deviceId, completedAt, failReason, lamportCounter } = req.body;

    if (!sessionId || !deviceId || !completedAt || !failReason || lamportCounter === undefined) {
      return res.status(400).json({ error: 'Missing required focus session fail parameters.' });
    }

    const current = await prisma.focusSession.findUnique({
      where: { id: sessionId },
    });

    if (!current) {
      return res.status(404).json({ error: `Focus session ${sessionId} not found.` });
    }

    let session = current;
    const isNewer = shouldApplyUpdate(current.lamport, current.lastDeviceId, Number(lamportCounter), deviceId);

    if (isNewer) {
      session = await prisma.focusSession.update({
        where: { id: sessionId },
        data: {
          completedAt: new Date(completedAt),
          status: 'failed',
          failReason,
          lamport: Number(lamportCounter),
          lastDeviceId: deviceId,
        },
      });
    }

    // Log the operation
    const opPayload = JSON.stringify({
      completedAt,
      status: 'failed',
      failReason,
    });

    await prisma.operationLog.create({
      data: {
        operationId: crypto.randomUUID(),
        deviceId,
        studentId: current.studentId,
        entityType: 'FocusSession',
        entityId: sessionId,
        operationType: 'UPDATE',
        payload: opPayload,
        lamportCounter: Number(lamportCounter),
      },
    });

    return res.status(200).json(session);
  } catch (error: any) {
    console.error('Error failing focus session:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function getSessions(req: Request, res: Response) {
  try {
    const studentId = 'student-1';
    const sessions = await prisma.focusSession.findMany({
      where: {
        studentId,
        deleted: false,
      },
      orderBy: {
        startedAt: 'desc',
      },
    });

    return res.status(200).json(sessions);
  } catch (error: any) {
    console.error('Error fetching focus sessions:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}
