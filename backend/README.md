# Alcovia Sync Backend

This is the production-grade, offline-first synchronization backend for the **Alcovia** application. It supports focus sessions, syllabus tracking, multi-device synchronization, and idempotent rewards/notifications using a Lamport Clock conflict resolution engine.

## Technology Stack

*   **Runtime:** Node.js (with TypeScript & ts-node)
*   **Framework:** Express.js
*   **Database:** SQLite (local development)
*   **ORM:** Prisma ORM

---

## Architecture & Core Design Patterns

### 1. Offline-First Synchronization (Lamport Clocks)
To achieve consistency across multiple offline devices without relying on synchronized wall-clock timestamps (which are vulnerable to device clock drift or user manipulation), Alcovia uses a **logical clock system** based on **Lamport Counters**:

*   Each device maintains a local logical counter.
*   Every user modification (Create, Update, Delete) is represented as a self-contained **Operation**:
    ```typescript
    interface Operation {
      operationId: string; // Unique UUID
      deviceId: string;    // ID of the modifying device
      studentId: string;   // Owner
      entityType: 'Subject' | 'Chapter' | 'Task' | 'FocusSession';
      entityId: string;    // ID of the entity being modified
      operationType: 'CREATE' | 'UPDATE' | 'DELETE';
      payload: string;     // Stringified JSON fields
      lamportCounter: number; // Logical clock value
    }
    ```
*   **Conflict Resolution Rule:**
    When applying an operation, the engine compares the incoming `lamportCounter` with the entity's current stored `lamport`:
    1.  **Higher Lamport Wins:** If `incoming.lamportCounter > current.lamport`, the update is applied.
    2.  **Lexicographical Tie-Breaker:** If `incoming.lamportCounter == current.lamport`, the engine compares `incoming.deviceId` lexicographically against `current.lastDeviceId`. The lexicographically larger string (e.g. `"laptop-pro"` > `"android-phone"`) wins.
    3.  Otherwise, the update is rejected as obsolete.

### 2. Tombstone Deletions
*   When a task is deleted, it is not immediately removed from the database. Instead, it is marked as a **Tombstone** (`deleted: true`).
*   This tombstone carries its own `lamport` value.
*   If an update operation for the deleted entity arrives later, the delete wins if the tombstone's Lamport value is equal to or greater than the update's Lamport value. If a user revives a task on a device, a new update operation with a *higher* Lamport counter will successfully bring it back to life.

### 3. Idempotent Rewards Ledger
*   Focus sessions that succeed award **50 coins** to the student exactly once.
*   To prevent double rewarding during network retries or concurrent syncs from multiple devices, the `RewardLedger` database table has a **unique constraint** on `sessionId`.
*   Coin allocations run within a database transaction. Inserting a duplicate `sessionId` results in a unique constraint violation, which is intercepted and ignored without double-awarding coins.

### 4. Idempotent n8n Webhook Notifications
*   Successful focus sessions trigger a notification to an n8n webhook.
*   To prevent duplicate webhooks (e.g., if a session syncs twice), a `NotificationLedger` table has a **unique constraint** on `sessionId`.
*   The backend records the notification ledger entry first. If it succeeds, the webhook is dispatched; if it fails, it is skipped.

---

## API Documentation

### Focus Sessions
*   **Start Session:** `POST /sessions/start`
    *   *Body:* `{ "sessionId": "uuid", "deviceId": "device-primary", "targetMinutes": 25, "startedAt": "2026-06-10T10:00:00.000Z", "lamportCounter": 5 }`
*   **Complete Session:** `POST /sessions/complete`
    *   *Body:* `{ "sessionId": "uuid", "deviceId": "device-primary", "completedAt": "2026-06-10T10:25:00.000Z", "lamportCounter": 6 }`
    *   *Rewards:* Awards 50 coins and triggers the n8n webhook notification.
*   **Fail Session:** `POST /sessions/fail`
    *   *Body:* `{ "sessionId": "uuid", "deviceId": "device-primary", "completedAt": "2026-06-10T10:05:00.000Z", "failReason": "give_up", "lamportCounter": 6 }`
*   **Get Sessions:** `GET /sessions`

### Tasks & Syllabus
*   **Get Subjects & Progress:** `GET /subjects`
    *   *Computes:* Chapter progress (`done tasks / total tasks * 100`) and Subject progress (`average of chapter progress`) dynamically.
*   **Update Task Status:** `PATCH /tasks/:id/status`
    *   *Body:* `{ "status": "DONE", "deviceId": "device-primary", "lamportCounter": 12 }`
*   **Delete Task:** `DELETE /tasks/:id`
    *   *Body:* `{ "deviceId": "device-primary", "lamportCounter": 13 }`

### Device Synchronization
*   **Sync Operations:** `POST /sync`
    *   *Body:* `{ "deviceId": "device-2", "knownOperations": ["op-1", "op-2"], "operations": [ ... ] }`
    *   *Response:* `{ "operationsToApply": [ ... ] }`

### Developer Inspector
*   **Inspect DB Tables:** `GET /debug/state`
*   **Inspect Operations Log:** `GET /debug/operations`
*   **Inspect Rewards Ledger:** `GET /debug/rewards`
*   **Inspect Webhook/Notification Logs:** `GET /debug/notifications`
*   **Reset DB to Seed:** `POST /debug/reset`

---

## Running the Application

1.  **Install Dependencies:**
    ```bash
    npm install
    ```
2.  **Generate Database & Client:**
    ```bash
    npx prisma migrate dev --name init
    ```
3.  **Seed Initial Data:**
    ```bash
    npx prisma db seed
    ```
4.  **Launch Server:**
    ```bash
    npm run dev
    ```
    The server will start at `http://localhost:3000`.
