import prisma from '../prisma/client';
import { rewardService } from './reward-service';

export interface ClientOperation {
  operationId: string;
  deviceId: string;
  studentId: string;
  entityType: 'Subject' | 'Chapter' | 'Task' | 'FocusSession';
  entityId: string;
  operationType: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: string; // JSON stringified fields
  lamportCounter: number;
}

class SyncService {
  /**
   * Helper to check if incoming operation should win based on Lamport clock rules:
   * 1. Higher Lamport wins.
   * 2. If equal: compare deviceId lexicographically.
   */
  private shouldApplyUpdate(
    currentLamport: number,
    currentDeviceId: string,
    incomingLamport: number,
    incomingDeviceId: string
  ): boolean {
    if (incomingLamport > currentLamport) return true;
    if (incomingLamport < currentLamport) return false;
    return incomingDeviceId > currentDeviceId;
  }

  /**
   * Process a list of incoming sync operations, apply conflict resolution,
   * and return operations that are missing from the client's known operations.
   */
  async processSync(
    deviceId: string,
    knownOperations: string[],
    clientOperations: ClientOperation[]
  ) {
    // 1. Ensure client device is registered
    await prisma.device.upsert({
      where: { id: deviceId },
      update: {},
      create: {
        id: deviceId,
        studentId: 'student-1',
        lastSyncLogicalTime: 0,
      },
    });

    // 2. Process client operations
    for (const op of clientOperations) {
      // Check if operation was already processed
      const existingOp = await prisma.operationLog.findUnique({
        where: { operationId: op.operationId },
      });

      if (existingOp) {
        continue; // Already processed, ignore duplicate
      }

      // Log the operation in append-only log
      await prisma.operationLog.create({
        data: {
          operationId: op.operationId,
          deviceId: op.deviceId,
          studentId: op.studentId,
          entityType: op.entityType,
          entityId: op.entityId,
          operationType: op.operationType,
          payload: op.payload,
          lamportCounter: op.lamportCounter,
        },
      });

      // Apply conflict resolution to entity
      await this.applyOperationToEntity(op);
    }

    // 3. Find missing operations to send back to client
    // Find all operations in the db that are NOT in the client's knownOperations list
    const operationsToApply = await prisma.operationLog.findMany({
      where: {
        operationId: {
          notIn: knownOperations,
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return {
      operationsToApply,
    };
  }

  /**
   * Applies a single operation to the database using Lamport Conflict Resolution.
   */
  private async applyOperationToEntity(op: ClientOperation) {
    const payloadData = JSON.parse(op.payload);
    const isDelete = op.operationType === 'DELETE' || payloadData.deleted === true;

    switch (op.entityType) {
      case 'Subject': {
        const current = await prisma.subject.findUnique({
          where: { id: op.entityId },
        });

        if (!current) {
          // If not exists, create it
          await prisma.subject.create({
            data: {
              id: op.entityId,
              name: payloadData.name || '',
              code: payloadData.code || '',
              tag: payloadData.tag || '',
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        } else if (this.shouldApplyUpdate(current.lamport, current.lastDeviceId, op.lamportCounter, op.deviceId)) {
          // If exists and incoming wins
          await prisma.subject.update({
            where: { id: op.entityId },
            data: {
              name: payloadData.name !== undefined ? payloadData.name : current.name,
              code: payloadData.code !== undefined ? payloadData.code : current.code,
              tag: payloadData.tag !== undefined ? payloadData.tag : current.tag,
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        }
        break;
      }

      case 'Chapter': {
        const current = await prisma.chapter.findUnique({
          where: { id: op.entityId },
        });

        if (!current) {
          await prisma.chapter.create({
            data: {
              id: op.entityId,
              subjectId: payloadData.subjectId || '',
              name: payloadData.name || '',
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        } else if (this.shouldApplyUpdate(current.lamport, current.lastDeviceId, op.lamportCounter, op.deviceId)) {
          await prisma.chapter.update({
            where: { id: op.entityId },
            data: {
              name: payloadData.name !== undefined ? payloadData.name : current.name,
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        }
        break;
      }

      case 'Task': {
        const current = await prisma.task.findUnique({
          where: { id: op.entityId },
        });

        if (!current) {
          await prisma.task.create({
            data: {
              id: op.entityId,
              chapterId: payloadData.chapterId || '',
              name: payloadData.name || '',
              subtitle: payloadData.subtitle || '',
              status: payloadData.status || 'NOT_STARTED',
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        } else if (this.shouldApplyUpdate(current.lamport, current.lastDeviceId, op.lamportCounter, op.deviceId)) {
          await prisma.task.update({
            where: { id: op.entityId },
            data: {
              name: payloadData.name !== undefined ? payloadData.name : current.name,
              subtitle: payloadData.subtitle !== undefined ? payloadData.subtitle : current.subtitle,
              status: payloadData.status !== undefined ? payloadData.status : current.status,
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        }
        break;
      }

      case 'FocusSession': {
        const current = await prisma.focusSession.findUnique({
          where: { id: op.entityId },
        });

        let updatedSession = null;

        if (!current) {
          updatedSession = await prisma.focusSession.create({
            data: {
              id: op.entityId,
              studentId: payloadData.studentId || op.studentId,
              deviceId: payloadData.deviceId || op.deviceId,
              targetMinutes: payloadData.targetMinutes || 0,
              startedAt: new Date(payloadData.startedAt),
              completedAt: payloadData.completedAt ? new Date(payloadData.completedAt) : null,
              status: payloadData.status || 'running',
              failReason: payloadData.failReason || null,
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        } else if (this.shouldApplyUpdate(current.lamport, current.lastDeviceId, op.lamportCounter, op.deviceId)) {
          updatedSession = await prisma.focusSession.update({
            where: { id: op.entityId },
            data: {
              completedAt: payloadData.completedAt !== undefined
                ? (payloadData.completedAt ? new Date(payloadData.completedAt) : null)
                : current.completedAt,
              status: payloadData.status !== undefined ? payloadData.status : current.status,
              failReason: payloadData.failReason !== undefined ? payloadData.failReason : current.failReason,
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            },
          });
        }

        // Check if FocusSession successfully reached state "success"
        const sessionState = updatedSession || current;
        if (sessionState && sessionState.status === 'success') {
          // Trigger reward logic idempotently
          await rewardService.rewardFocusSession(
            sessionState.id,
            sessionState.studentId,
            sessionState.targetMinutes
          );
        }
        break;
      }
    }
  }
}

export const syncService = new SyncService();
export default syncService;
