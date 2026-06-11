import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { LayoutAnimation, Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

// Types
export interface Student {
  id: string;
  name: string;
  coins: number;
  streak: number;
}

export interface Task {
  id: string;
  chapterId: string;
  name: string;
  subtitle: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
  deleted: boolean;
  lamport: number;
  lastDeviceId: string;
}

export interface Chapter {
  id: string;
  subjectId: string;
  name: string;
  deleted: boolean;
  lamport: number;
  lastDeviceId: string;
  tasks: Task[];
  progress?: number;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  tag: string;
  deleted: boolean;
  lamport: number;
  lastDeviceId: string;
  chapters: Chapter[];
  progress?: number;
}

export interface FocusSession {
  id: string;
  studentId: string;
  deviceId: string;
  targetMinutes: number;
  startedAt: string;
  completedAt?: string | null;
  status: 'running' | 'success' | 'failed';
  failReason?: 'give_up' | 'app_switch' | null;
  deleted: boolean;
  lamport: number;
  lastDeviceId: string;
}

export interface Operation {
  operationId: string;
  deviceId: string;
  studentId: string;
  entityType: 'Subject' | 'Chapter' | 'Task' | 'FocusSession';
  entityId: string;
  operationType: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: string;
  lamportCounter: number;
}

interface SyncContextType {
  student: Student;
  subjects: Subject[];
  focusSessions: FocusSession[];
  isOnline: boolean;
  syncStatus: 'synced' | 'syncing' | 'error' | 'offline';
  pendingOperations: Operation[];
  deviceId: string;
  localLamport: number;
  toggleTask: (subjectId: string, chapterId: string, taskId: string) => Promise<void>;
  addSubject: (name: string, code: string, tag: string) => Promise<void>;
  startFocusSession: (sessionId: string, targetMinutes: number) => Promise<void>;
  completeFocusSession: (sessionId: string) => Promise<void>;
  failFocusSession: (sessionId: string, reason: 'give_up' | 'app_switch') => Promise<void>;
  triggerSync: () => Promise<void>;
  setIsOnline: (online: boolean) => void;
  clearClientHistory: () => Promise<void>;
  forceConflictState: () => Promise<void>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

const getBaseUrl = () => {
  // Check if we are running in a web browser
  if (typeof window !== 'undefined' && window.location) {
    return `http://${window.location.hostname}:3000`;
  }
  
  // For native mobile simulation (emulator or physical phone via Expo Go), use the Metro host IP
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    return `http://${ip}:3000`;
  }
  
  // Fallback for Android emulator direct loopback address
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  
  return 'http://localhost:3000';
};

const BASE_URL = getBaseUrl();

const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'subj-math',
    name: 'Advanced Mathematics',
    code: 'MATH 301',
    tag: 'Theory & Calculus',
    deleted: false,
    lamport: 1,
    lastDeviceId: 'device-primary',
    chapters: [
      {
        id: 'chap-math-1',
        subjectId: 'subj-math',
        name: 'Linear Algebra Foundations',
        deleted: false,
        lamport: 1,
        lastDeviceId: 'device-primary',
        tasks: [
          { id: 'task-m1-1', chapterId: 'chap-math-1', name: 'Vector Space Axioms', subtitle: 'Read Section 1.1', status: 'NOT_STARTED', deleted: false, lamport: 1, lastDeviceId: 'device-primary' },
          { id: 'task-m1-2', chapterId: 'chap-math-1', name: 'Subspaces & Span', subtitle: 'Solve problems 1-10', status: 'NOT_STARTED', deleted: false, lamport: 1, lastDeviceId: 'device-primary' },
          { id: 'task-m1-3', chapterId: 'chap-math-1', name: 'Linear Independence', subtitle: 'Solve problems 11-20', status: 'NOT_STARTED', deleted: false, lamport: 1, lastDeviceId: 'device-primary' },
          { id: 'task-m1-4', chapterId: 'chap-math-1', name: 'Basis and Dimension', subtitle: 'Review definitions', status: 'NOT_STARTED', deleted: false, lamport: 1, lastDeviceId: 'device-primary' },
          { id: 'task-m1-5', chapterId: 'chap-math-1', name: 'Change of Basis Matrix', subtitle: 'Exam preparation', status: 'NOT_STARTED', deleted: false, lamport: 1, lastDeviceId: 'device-primary' },
        ],
      },
    ],
  },
];

const getDeviceQueryParam = (): string | null => {
  if (typeof window !== 'undefined' && window.location && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    return params.get('device') || null;
  }
  return null;
};

const getStorageKey = (key: string): string => {
  const deviceParam = getDeviceQueryParam();
  if (deviceParam) {
    return `${key}_${deviceParam}`;
  }
  return key;
};

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [student, setStudent] = useState<Student>({
    id: 'student-1',
    name: 'Dr. Julian Sterling',
    coins: 1240,
    streak: 12,
  });
  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  
  const [isOnline, setIsOnlineState] = useState(true);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error' | 'offline'>('synced');
  
  const [pendingOperations, setPendingOperations] = useState<Operation[]>([]);
  const [knownOperations, setKnownOperations] = useState<string[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [localLamport, setLocalLamport] = useState(1);

  // Initialize client settings and cached state
  useEffect(() => {
    async function loadState() {
      try {
        // 1. Load or generate unique deviceId
        let devId = await AsyncStorage.getItem(getStorageKey('deviceId'));
        const deviceParam = getDeviceQueryParam();
        if (deviceParam) {
          devId = `device-${deviceParam}`;
          await AsyncStorage.setItem(getStorageKey('deviceId'), devId);
        } else if (!devId) {
          const rand = Math.random().toString(36).substring(2, 11);
          devId = Device.osBuildId || Device.modelName || `dev-${rand}`;
          await AsyncStorage.setItem(getStorageKey('deviceId'), devId);
        }
        setDeviceId(devId);

        // 2. Load Lamport clock counter
        const cachedLamport = await AsyncStorage.getItem(getStorageKey('localLamport'));
        if (cachedLamport) setLocalLamport(Number(cachedLamport));

        // 3. Load known operation IDs
        const cachedKnown = await AsyncStorage.getItem(getStorageKey('knownOperations'));
        if (cachedKnown) setKnownOperations(JSON.parse(cachedKnown));

        // 4. Load pending operations log
        const cachedPending = await AsyncStorage.getItem(getStorageKey('pendingOperations'));
        if (cachedPending) setPendingOperations(JSON.parse(cachedPending));

        // 5. Load Student details
        const cachedStudent = await AsyncStorage.getItem(getStorageKey('student'));
        if (cachedStudent) setStudent(JSON.parse(cachedStudent));

        // 6. Load Subjects catalog
        const cachedSubjects = await AsyncStorage.getItem(getStorageKey('subjects'));
        if (cachedSubjects) {
          setSubjects(JSON.parse(cachedSubjects));
        } else {
          await AsyncStorage.setItem(getStorageKey('subjects'), JSON.stringify(INITIAL_SUBJECTS));
        }

        // 7. Load Focus Sessions
        const cachedSessions = await AsyncStorage.getItem(getStorageKey('focusSessions'));
        if (cachedSessions) setFocusSessions(JSON.parse(cachedSessions));

      } catch (e) {
        console.error('Failed to load local offline state:', e);
      }
    }
    loadState();
  }, []);

  // Update online status
  const setIsOnline = (online: boolean) => {
    setIsOnlineState(online);
    if (!online) {
      setSyncStatus('offline');
    } else {
      setSyncStatus('synced');
    }
  };

  // Sync execution process
  const runSync = useCallback(async (opsToSend: Operation[], currentKnown: string[]) => {
    if (!isOnline) {
      setSyncStatus('offline');
      return;
    }
    setSyncStatus('syncing');

    try {
      const response = await fetch(`${BASE_URL}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          knownOperations: currentKnown,
          operations: opsToSend,
        }),
      });

      if (!response.ok) {
        throw new Error(`Sync failure, status ${response.status}`);
      }

      const data = await response.json();
      const { operationsToApply } = data as { operationsToApply: any[] };

      // Apply conflict resolution for incoming operations
      let updatedSubjects = [...subjects];
      let updatedSessions = [...focusSessions];
      let updatedStudent = { ...student };
      let newKnown = [...currentKnown, ...opsToSend.map((o) => o.operationId)];

      // Conflict comparison: incoming Lamport > local Lamport, or tie-break on deviceId
      const shouldApply = (current: any, op: any) => {
        if (op.lamportCounter > current.lamport) return true;
        if (op.lamportCounter < current.lamport) return false;
        return op.deviceId > current.lastDeviceId;
      };

      for (const op of operationsToApply) {
        newKnown.push(op.operationId);
        const payloadData = JSON.parse(op.payload);
        const isDelete = op.operationType === 'DELETE' || payloadData.deleted === true;

        if (op.entityType === 'Task') {
          updatedSubjects = updatedSubjects.map((sub) => ({
            ...sub,
            chapters: sub.chapters.map((chap) => {
              const taskIdx = chap.tasks.findIndex((t) => t.id === op.entityId);
              if (taskIdx === -1) {
                // If task doesn't exist, create it locally
                return {
                  ...chap,
                  tasks: [...chap.tasks, {
                    id: op.entityId,
                    chapterId: payloadData.chapterId || chap.id,
                    name: payloadData.name || '',
                    subtitle: payloadData.subtitle || '',
                    status: payloadData.status || 'NOT_STARTED',
                    deleted: isDelete,
                    lamport: op.lamportCounter,
                    lastDeviceId: op.deviceId,
                  }],
                };
              }
              const existing = chap.tasks[taskIdx];
              if (shouldApply(existing, op)) {
                const updatedTasks = [...chap.tasks];
                updatedTasks[taskIdx] = {
                  ...existing,
                  name: payloadData.name !== undefined ? payloadData.name : existing.name,
                  subtitle: payloadData.subtitle !== undefined ? payloadData.subtitle : existing.subtitle,
                  status: payloadData.status !== undefined ? payloadData.status : existing.status,
                  deleted: isDelete,
                  lamport: op.lamportCounter,
                  lastDeviceId: op.deviceId,
                };
                return { ...chap, tasks: updatedTasks };
              }
              return chap;
            }),
          }));
        } else if (op.entityType === 'Chapter') {
          updatedSubjects = updatedSubjects.map((sub) => {
            if (sub.id !== payloadData.subjectId && !sub.chapters.some((c) => c.id === op.entityId)) return sub;
            const chapIdx = sub.chapters.findIndex((c) => c.id === op.entityId);
            if (chapIdx === -1) {
              return {
                ...sub,
                chapters: [...sub.chapters, {
                  id: op.entityId,
                  subjectId: payloadData.subjectId || sub.id,
                  name: payloadData.name || '',
                  deleted: isDelete,
                  lamport: op.lamportCounter,
                  lastDeviceId: op.deviceId,
                  tasks: [],
                }],
              };
            }
            const existing = sub.chapters[chapIdx];
            if (shouldApply(existing, op)) {
              const updatedChaps = [...sub.chapters];
              updatedChaps[chapIdx] = {
                ...existing,
                name: payloadData.name !== undefined ? payloadData.name : existing.name,
                deleted: isDelete,
                lamport: op.lamportCounter,
                lastDeviceId: op.deviceId,
              };
              return { ...sub, chapters: updatedChaps };
            }
            return sub;
          });
        } else if (op.entityType === 'Subject') {
          const subIdx = updatedSubjects.findIndex((s) => s.id === op.entityId);
          if (subIdx === -1) {
            updatedSubjects.push({
              id: op.entityId,
              name: payloadData.name || '',
              code: payloadData.code || '',
              tag: payloadData.tag || '',
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
              chapters: [],
            });
          } else {
            const existing = updatedSubjects[subIdx];
            if (shouldApply(existing, op)) {
              updatedSubjects[subIdx] = {
                ...existing,
                name: payloadData.name !== undefined ? payloadData.name : existing.name,
                code: payloadData.code !== undefined ? payloadData.code : existing.code,
                tag: payloadData.tag !== undefined ? payloadData.tag : existing.tag,
                deleted: isDelete,
                lamport: op.lamportCounter,
                lastDeviceId: op.deviceId,
              };
            }
          }
        } else if (op.entityType === 'FocusSession') {
          const sessIdx = updatedSessions.findIndex((s) => s.id === op.entityId);
          if (sessIdx === -1) {
            updatedSessions.push({
              id: op.entityId,
              studentId: payloadData.studentId || op.studentId,
              deviceId: payloadData.deviceId || op.deviceId,
              targetMinutes: payloadData.targetMinutes || 0,
              startedAt: payloadData.startedAt,
              completedAt: payloadData.completedAt,
              status: payloadData.status || 'running',
              failReason: payloadData.failReason,
              deleted: isDelete,
              lamport: op.lamportCounter,
              lastDeviceId: op.deviceId,
            });
          } else {
            const existing = updatedSessions[sessIdx];
            if (shouldApply(existing, op)) {
              updatedSessions[sessIdx] = {
                ...existing,
                completedAt: payloadData.completedAt !== undefined ? payloadData.completedAt : existing.completedAt,
                status: payloadData.status !== undefined ? payloadData.status : existing.status,
                failReason: payloadData.failReason !== undefined ? payloadData.failReason : existing.failReason,
                deleted: isDelete,
                lamport: op.lamportCounter,
                lastDeviceId: op.deviceId,
              };
            }
          }
        }
      }

      newKnown = Array.from(new Set(newKnown));

      // Attempt to retrieve latest student stats from server to sync coins/streak
      try {
        const stateRes = await fetch(`${BASE_URL}/debug/state`);
        if (stateRes.ok) {
          const stateData = await stateRes.json();
          const serverStudent = stateData.students.find((s: any) => s.id === 'student-1');
          if (serverStudent) {
            updatedStudent.coins = serverStudent.coins;
            updatedStudent.streak = serverStudent.streak;
          }
        }
      } catch {
        console.log('Unable to fetch synced profile coins/streak, using local calculation.');
      }

      // 4. Update memory & AsyncStorage
      setSubjects(updatedSubjects);
      setFocusSessions(updatedSessions);
      setStudent(updatedStudent);
      setPendingOperations([]);
      setKnownOperations(newKnown);
      setSyncStatus('synced');

      await AsyncStorage.setItem(getStorageKey('subjects'), JSON.stringify(updatedSubjects));
      await AsyncStorage.setItem(getStorageKey('focusSessions'), JSON.stringify(updatedSessions));
      await AsyncStorage.setItem(getStorageKey('student'), JSON.stringify(updatedStudent));
      await AsyncStorage.setItem(getStorageKey('pendingOperations'), JSON.stringify([]));
      await AsyncStorage.setItem(getStorageKey('knownOperations'), JSON.stringify(newKnown));

    } catch (error) {
      console.error('Sync request failed:', error);
      setSyncStatus('error');
    }
  }, [subjects, focusSessions, student, deviceId, isOnline]);

  // Queue a new operation locally
  const queueOperation = useCallback(async (
    entityType: 'Subject' | 'Chapter' | 'Task' | 'FocusSession',
    entityId: string,
    operationType: 'CREATE' | 'UPDATE' | 'DELETE',
    payload: any
  ) => {
    const opId = `op-${Math.random().toString(36).substring(2, 11)}-${Date.now()}`;
    const nextLamport = localLamport + 1;
    setLocalLamport(nextLamport);

    const newOp: Operation = {
      operationId: opId,
      deviceId,
      studentId: 'student-1',
      entityType,
      entityId,
      operationType,
      payload: JSON.stringify(payload),
      lamportCounter: nextLamport,
    };

    const updatedOps = [...pendingOperations, newOp];
    setPendingOperations(updatedOps);

    await AsyncStorage.setItem(getStorageKey('pendingOperations'), JSON.stringify(updatedOps));
    await AsyncStorage.setItem(getStorageKey('localLamport'), String(nextLamport));

    if (isOnline) {
      // Background auto-sync trigger
      setTimeout(() => {
        runSync(updatedOps, knownOperations);
      }, 50);
    }
  }, [localLamport, deviceId, pendingOperations, knownOperations, isOnline, runSync]);

  // 1. Toggle Task Status (Syllabus)
  const toggleTask = async (subjectId: string, chapterId: string, taskId: string) => {
    let targetTask: Task | null = null;
    const updatedSubjects = subjects.map((subj) => {
      if (subj.id !== subjectId) return subj;
      return {
        ...subj,
        chapters: subj.chapters.map((chap) => {
          if (chap.id !== chapterId) return chap;
          return {
            ...chap,
            tasks: chap.tasks.map((task) => {
              if (task.id !== taskId) return task;
              const nextStatus =
                task.status === 'NOT_STARTED' ? 'IN_PROGRESS' :
                task.status === 'IN_PROGRESS' ? 'DONE' : 'NOT_STARTED';
              targetTask = { ...task, status: nextStatus };
              return targetTask;
            }),
          };
        }),
      };
    });

    if (targetTask) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setSubjects(updatedSubjects);
      await AsyncStorage.setItem(getStorageKey('subjects'), JSON.stringify(updatedSubjects));

      // Queue task update operation
      await queueOperation('Task', taskId, 'UPDATE', {
        chapterId,
        status: (targetTask as Task).status,
        name: (targetTask as Task).name,
        subtitle: (targetTask as Task).subtitle,
        deleted: false,
      });
    }
  };

  // 2. Add New Subject
  const addSubject = async (name: string, code: string, tag: string) => {
    const subjId = `subj-${Date.now()}`;
    const chapId = `chap-${Date.now()}`;
    const t1Id = `task-${Date.now()}-1`;
    const t2Id = `task-${Date.now()}-2`;

    const newSubject: Subject = {
      id: subjId,
      name,
      code,
      tag,
      deleted: false,
      lamport: localLamport + 1,
      lastDeviceId: deviceId,
      chapters: [
        {
          id: chapId,
          subjectId: subjId,
          name: 'Course Introduction',
          deleted: false,
          lamport: localLamport + 1,
          lastDeviceId: deviceId,
          tasks: [
            { id: t1Id, chapterId: chapId, name: 'Syllabus Overview', subtitle: 'Chapter 01 • Introduction', status: 'NOT_STARTED', deleted: false, lamport: localLamport + 1, lastDeviceId: deviceId },
            { id: t2Id, chapterId: chapId, name: 'Core Foundations', subtitle: 'Chapter 02 • Reading Pack', status: 'NOT_STARTED', deleted: false, lamport: localLamport + 1, lastDeviceId: deviceId },
          ],
        },
      ],
    };

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const updated = [...subjects, newSubject];
    setSubjects(updated);
    await AsyncStorage.setItem(getStorageKey('subjects'), JSON.stringify(updated));

    // Queue creation operations
    await queueOperation('Subject', subjId, 'CREATE', { name, code, tag, deleted: false });
    await queueOperation('Chapter', chapId, 'CREATE', { subjectId: subjId, name: 'Course Introduction', deleted: false });
    await queueOperation('Task', t1Id, 'CREATE', { chapterId: chapId, name: 'Syllabus Overview', subtitle: 'Chapter 01 • Introduction', status: 'NOT_STARTED', deleted: false });
    await queueOperation('Task', t2Id, 'CREATE', { chapterId: chapId, name: 'Core Foundations', subtitle: 'Chapter 02 • Reading Pack', status: 'NOT_STARTED', deleted: false });
  };

  // 3. Start Focus Session
  const startFocusSession = async (sessionId: string, targetMinutes: number) => {
    const startedAt = new Date().toISOString();
    const newSession: FocusSession = {
      id: sessionId,
      studentId: 'student-1',
      deviceId,
      targetMinutes,
      startedAt,
      status: 'running',
      deleted: false,
      lamport: localLamport + 1,
      lastDeviceId: deviceId,
    };

    const updated = [...focusSessions, newSession];
    setFocusSessions(updated);
    await AsyncStorage.setItem(getStorageKey('focusSessions'), JSON.stringify(updated));

    await queueOperation('FocusSession', sessionId, 'CREATE', {
      studentId: 'student-1',
      deviceId,
      targetMinutes,
      startedAt,
      status: 'running',
      deleted: false,
    });
  };

  // 4. Complete Focus Session
  const completeFocusSession = async (sessionId: string) => {
    const completedAt = new Date().toISOString();
    let targetSess: FocusSession | null = null;

    const updatedSessions = focusSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      targetSess = { ...sess, status: 'success', completedAt };
      return targetSess;
    });

    if (targetSess) {
      // Update stats locally first (optimistic offline response)
      const updatedStudent = {
        ...student,
        coins: student.coins + 50,
        streak: student.streak + 1,
      };

      setStudent(updatedStudent);
      setFocusSessions(updatedSessions);

      await AsyncStorage.setItem(getStorageKey('student'), JSON.stringify(updatedStudent));
      await AsyncStorage.setItem(getStorageKey('focusSessions'), JSON.stringify(updatedSessions));

      await queueOperation('FocusSession', sessionId, 'UPDATE', {
        completedAt,
        status: 'success',
        deleted: false,
      });
    }
  };

  // 5. Fail Focus Session
  const failFocusSession = async (sessionId: string, reason: 'give_up' | 'app_switch') => {
    const completedAt = new Date().toISOString();
    let targetSess: FocusSession | null = null;

    const updatedSessions = focusSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      targetSess = { ...sess, status: 'failed', completedAt, failReason: reason };
      return targetSess;
    });

    if (targetSess) {
      setFocusSessions(updatedSessions);
      await AsyncStorage.setItem(getStorageKey('focusSessions'), JSON.stringify(updatedSessions));

      await queueOperation('FocusSession', sessionId, 'UPDATE', {
        completedAt,
        status: 'failed',
        failReason: reason,
        deleted: false,
      });
    }
  };

  // Trigger manual sync
  const triggerSync = async () => {
    await runSync(pendingOperations, knownOperations);
  };

  // Clear client history & restore initial state
  const clearClientHistory = async () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setStudent({ id: 'student-1', name: 'Dr. Julian Sterling', coins: 1240, streak: 12 });
    setSubjects(INITIAL_SUBJECTS);
    setFocusSessions([]);
    setPendingOperations([]);
    setKnownOperations([]);
    setLocalLamport(1);
    setSyncStatus(isOnline ? 'synced' : 'offline');

    await AsyncStorage.removeItem(getStorageKey('student'));
    await AsyncStorage.removeItem(getStorageKey('subjects'));
    await AsyncStorage.removeItem(getStorageKey('focusSessions'));
    await AsyncStorage.removeItem(getStorageKey('pendingOperations'));
    await AsyncStorage.removeItem(getStorageKey('knownOperations'));
    await AsyncStorage.removeItem(getStorageKey('localLamport'));
    await AsyncStorage.removeItem(getStorageKey('deviceId'));

    // Notify backend dev state clean
    if (isOnline) {
      try {
        await fetch(`${BASE_URL}/debug/reset`, { method: 'POST' });
      } catch {
        console.log('Unable to notify backend reset.');
      }
    }
  };

  // Force Conflict Mock Setup
  const forceConflictState = async () => {
    if (!isOnline) {
      Alert.alert('Offline', 'Cannot simulate conflict while offline.');
      return;
    }

    try {
      // Modify task state on server directly with a higher Lamport logical clock
      const taskId = 'task-m1-1';
      console.log('[DevPanel] Forcing conflicting operation on server...');
      
      const response = await fetch(`${BASE_URL}/tasks/${taskId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'DONE',
          deviceId: 'laptop-device',
          lamportCounter: 50, // High logical clock to force win on client
        }),
      });

      if (response.ok) {
        Alert.alert('Conflict Triggered', 'Conflicting task was updated on server. Trigger a Sync to view conflict resolution!');
      }
    } catch (e) {
      console.error('Failed to trigger conflict:', e);
    }
  };

  return (
    <SyncContext.Provider
      value={{
        student,
        subjects,
        focusSessions,
        isOnline,
        syncStatus,
        pendingOperations,
        deviceId,
        localLamport,
        toggleTask,
        addSubject,
        startFocusSession,
        completeFocusSession,
        failFocusSession,
        triggerSync,
        setIsOnline,
        clearClientHistory,
        forceConflictState,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
};

export const useSyncContext = () => {
  const context = useContext(SyncContext);
  if (context === undefined) {
    throw new Error('useSyncContext must be used within a SyncProvider');
  }
  return context;
};
