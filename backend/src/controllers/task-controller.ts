import { Request, Response } from 'express';
import prisma from '../prisma/client';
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

export async function getSubjects(req: Request, res: Response) {
  try {
    const subjects = await prisma.subject.findMany({
      where: { deleted: false },
      include: {
        chapters: {
          where: { deleted: false },
          include: {
            tasks: {
              where: { deleted: false },
            },
          },
        },
      },
    });

    // Compute progress dynamically
    const subjectsWithProgress = subjects.map((subject) => {
      const chaptersWithProgress = subject.chapters.map((chapter) => {
        const totalTasks = chapter.tasks.length;
        const doneTasks = chapter.tasks.filter((t) => t.status === 'DONE').length;
        const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
        
        return {
          ...chapter,
          progress,
        };
      });

      const totalChapters = chaptersWithProgress.length;
      const totalChapterProgress = chaptersWithProgress.reduce((sum, chap) => sum + chap.progress, 0);
      const subjectProgress = totalChapters > 0 ? Math.round(totalChapterProgress / totalChapters) : 0;

      return {
        ...subject,
        chapters: chaptersWithProgress,
        progress: subjectProgress,
      };
    });

    return res.status(200).json(subjectsWithProgress);
  } catch (error: any) {
    console.error('Error fetching subjects:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function updateTaskStatus(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { status, deviceId, lamportCounter } = req.body;

    if (!status || !deviceId || lamportCounter === undefined) {
      return res.status(400).json({ error: 'Missing required status update parameters.' });
    }

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      return res.status(404).json({ error: `Task ${id} not found.` });
    }

    let updatedTask = task;
    const isNewer = shouldApplyUpdate(task.lamport, task.lastDeviceId, Number(lamportCounter), deviceId);

    if (isNewer) {
      updatedTask = await prisma.task.update({
        where: { id },
        data: {
          status,
          lamport: Number(lamportCounter),
          lastDeviceId: deviceId,
          deleted: false, // In case it was revived
        },
      });
    }

    // Log the operation
    const opPayload = JSON.stringify({
      status,
      deleted: false,
    });

    await prisma.operationLog.create({
      data: {
        operationId: crypto.randomUUID(),
        deviceId,
        studentId: 'student-1',
        entityType: 'Task',
        entityId: id,
        operationType: 'UPDATE',
        payload: opPayload,
        lamportCounter: Number(lamportCounter),
      },
    });

    return res.status(200).json(updatedTask);
  } catch (error: any) {
    console.error('Error updating task status:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function deleteTask(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { deviceId, lamportCounter } = req.body;

    if (!deviceId || lamportCounter === undefined) {
      return res.status(400).json({ error: 'Missing required delete parameters.' });
    }

    const task = await prisma.task.findUnique({
      where: { id },
    });

    if (!task) {
      return res.status(404).json({ error: `Task ${id} not found.` });
    }

    let updatedTask = task;
    const isNewer = shouldApplyUpdate(task.lamport, task.lastDeviceId, Number(lamportCounter), deviceId);

    if (isNewer) {
      updatedTask = await prisma.task.update({
        where: { id },
        data: {
          deleted: true,
          lamport: Number(lamportCounter),
          lastDeviceId: deviceId,
        },
      });
    }

    // Log the operation
    const opPayload = JSON.stringify({
      deleted: true,
    });

    await prisma.operationLog.create({
      data: {
        operationId: crypto.randomUUID(),
        deviceId,
        studentId: 'student-1',
        entityType: 'Task',
        entityId: id,
        operationType: 'DELETE',
        payload: opPayload,
        lamportCounter: Number(lamportCounter),
      },
    });

    return res.status(200).json({ success: true, task: updatedTask });
  } catch (error: any) {
    console.error('Error deleting task:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}
