import { Request, Response } from 'express';
import prisma from '../prisma/client';

export async function getDebugState(req: Request, res: Response) {
  try {
    const students = await prisma.student.findMany();
    const devices = await prisma.device.findMany();
    const subjects = await prisma.subject.findMany({ include: { chapters: { include: { tasks: true } } } });
    const focusSessions = await prisma.focusSession.findMany();

    return res.status(200).json({
      students,
      devices,
      subjects,
      focusSessions,
    });
  } catch (error: any) {
    console.error('Error fetching debug state:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function getDebugOperations(req: Request, res: Response) {
  try {
    const operations = await prisma.operationLog.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json(operations);
  } catch (error: any) {
    console.error('Error fetching debug operations:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function getDebugRewards(req: Request, res: Response) {
  try {
    const rewards = await prisma.rewardLedger.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json(rewards);
  } catch (error: any) {
    console.error('Error fetching debug rewards:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

import { mockNotificationLogs } from '../app';

export async function getDebugNotifications(req: Request, res: Response) {
  try {
    const notifications = await prisma.notificationLedger.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json({
      ledger: notifications,
      mockLogs: mockNotificationLogs,
    });
  } catch (error: any) {
    console.error('Error fetching debug notifications:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}

export async function resetDatabase(req: Request, res: Response) {
  try {
    console.log('[DevPanel] Resetting database to seed state...');

    // 1. Delete all table records in order of dependency
    await prisma.rewardLedger.deleteMany();
    await prisma.notificationLedger.deleteMany();
    await prisma.operationLog.deleteMany();
    await prisma.focusSession.deleteMany();
    await prisma.task.deleteMany();
    await prisma.chapter.deleteMany();
    await prisma.subject.deleteMany();
    await prisma.device.deleteMany();
    await prisma.student.deleteMany();

    // 2. Re-seed default Student
    await prisma.student.create({
      data: {
        id: 'student-1',
        name: 'Dr. Julian Sterling',
        coins: 1240,
        streak: 12,
      },
    });

    // 3. Re-seed primary Device
    await prisma.device.create({
      data: {
        id: 'device-primary',
        studentId: 'student-1',
        lastSyncLogicalTime: 0,
      },
    });

    // 4. Re-seed Subjects, Chapters, and Tasks
    const subjectsData = [
      {
        id: 'subj-math',
        name: 'Advanced Mathematics',
        code: 'MATH 301',
        tag: 'Theory & Calculus',
        chapters: [
          {
            id: 'chap-math-1',
            name: 'Linear Algebra Foundations',
            tasks: [
              { id: 'task-m1-1', name: 'Vector Space Axioms', subtitle: 'Read Section 1.1' },
              { id: 'task-m1-2', name: 'Subspaces & Span', subtitle: 'Solve problems 1-10' },
              { id: 'task-m1-3', name: 'Linear Independence', subtitle: 'Solve problems 11-20' },
              { id: 'task-m1-4', name: 'Basis and Dimension', subtitle: 'Review definitions' },
              { id: 'task-m1-5', name: 'Change of Basis Matrix', subtitle: 'Exam preparation' },
            ],
          },
          {
            id: 'chap-math-2',
            name: 'Differential Equations',
            tasks: [
              { id: 'task-m2-1', name: 'First-Order Linear DEs', subtitle: 'Integrating factor method' },
              { id: 'task-m2-2', name: 'Separable Differential Equations', subtitle: 'Solve homework set 2' },
              { id: 'task-m2-3', name: 'Homogeneous Equations', subtitle: 'Read chapter 3 notes' },
              { id: 'task-m2-4', name: 'Exact Equations & Integrating Factors', subtitle: 'Solve homework set 3' },
              { id: 'task-m2-5', name: 'Modeling with First-Order DEs', subtitle: 'Interactive Lab session' },
            ],
          },
        ],
      },
      {
        id: 'subj-science',
        name: 'Quantum Mechanics I',
        code: 'PHYS 301',
        tag: 'Theory & Calculus',
        chapters: [
          {
            id: 'chap-sci-1',
            name: 'Wave Mechanics',
            tasks: [
              { id: 'task-s1-1', name: 'Wave Function Probability', subtitle: 'Chapter 01 • Theory Notes' },
              { id: 'task-s1-2', name: 'Schrödinger Equation Basics', subtitle: 'Math Worksheet' },
              { id: 'task-s1-3', name: 'Infinite Square Well', subtitle: 'Calculate energy eigenvalues' },
              { id: 'task-s1-4', name: 'Finite Square Well', subtitle: 'Solve matching boundary conditions' },
              { id: 'task-s1-5', name: 'Quantum Harmonic Oscillator', subtitle: 'Ladder operator method' },
            ],
          },
          {
            id: 'chap-sci-2',
            name: 'Formalism of Quantum Mechanics',
            tasks: [
              { id: 'task-s2-1', name: 'Hilbert Space', subtitle: 'State vectors and Dirac notation' },
              { id: 'task-s2-2', name: 'Hermitian Operators', subtitle: 'Prove properties of eigenvalues' },
              { id: 'task-s2-3', name: 'Generalized Uncertainty Principle', subtitle: 'Read textbook chapter 3' },
              { id: 'task-s2-4', name: 'Dirac Delta-Function States', subtitle: 'Calculate normalization' },
              { id: 'task-s2-5', name: 'Commutators and Constants of Motion', subtitle: 'Solve homework set 4' },
            ],
          },
        ],
      },
      {
        id: 'subj-english',
        name: 'Modern Philosophy',
        code: 'PHIL 200',
        tag: 'Ethics & Logic',
        chapters: [
          {
            id: 'chap-eng-1',
            name: 'Ancient & Classical Thought',
            tasks: [
              { id: 'task-e1-1', name: 'Socratic Dialogues', subtitle: 'Chapter 01 • Philosophy Notes' },
              { id: 'task-e1-2', name: 'Aristotelian Ethics', subtitle: 'Chapter 02 • Virtue Ethics Sheet' },
              { id: 'task-e1-3', name: 'Kantian Duty Ethics', subtitle: 'Chapter 03 • Deontology Essays' },
              { id: 'task-e1-4', name: 'Plato’s Allegory of the Cave', subtitle: 'Review dialogue transcript' },
              { id: 'task-e1-5', name: 'Stoic Epistemology', subtitle: 'Read Meditations extracts' },
            ],
          },
          {
            id: 'chap-eng-2',
            name: 'Rationalism vs Empiricism',
            tasks: [
              { id: 'task-e2-1', name: 'Descartes Cogito Ergo Sum', subtitle: 'Meditations on First Philosophy' },
              { id: 'task-e2-2', name: 'Spinoza’s Pantheism', subtitle: 'Ethics parts 1 and 2' },
              { id: 'task-e2-3', name: 'Leibniz Monadology', subtitle: 'Read summary text' },
              { id: 'task-e2-4', name: 'Locke’s Tabula Rasa', subtitle: 'Essay Concerning Human Understanding' },
              { id: 'task-e2-5', name: 'Hume’s Problem of Induction', subtitle: 'Enquiry Concerning Human Understanding' },
            ],
          },
        ],
      },
    ];

    for (const subj of subjectsData) {
      await prisma.subject.create({
        data: {
          id: subj.id,
          name: subj.name,
          code: subj.code,
          tag: subj.tag,
          lamport: 1,
          lastDeviceId: 'device-primary',
        },
      });

      for (const chap of subj.chapters) {
        await prisma.chapter.create({
          data: {
            id: chap.id,
            subjectId: subj.id,
            name: chap.name,
            lamport: 1,
            lastDeviceId: 'device-primary',
          },
        });

        for (const task of chap.tasks) {
          await prisma.task.create({
            data: {
              id: task.id,
              chapterId: chap.id,
              name: task.name,
              subtitle: task.subtitle,
              status: 'NOT_STARTED',
              lamport: 1,
              lastDeviceId: 'device-primary',
            },
          });
        }
      }
    }

    console.log('[DevPanel] Database reset completed successfully.');
    return res.status(200).json({ success: true, message: 'Database reset to default seed state.' });
  } catch (error: any) {
    console.error('Error resetting database:', error);
    return res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
}
