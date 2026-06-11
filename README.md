# Alcovia 📚 | Offline-First Syllabus & Focus Tracker

Alcovia is an offline-first study companion application built with **React Native (Expo)**, **Express**, **Prisma ORM**, **SQLite**, and **n8n**. It supports seamless multi-device synchronization with Lamport logical clocks, idempotent rewards, and automated notifications.

---

## 🌟 Features Overview

### 1. Focus Sessions (Feature A)
*   **Duration Selector:** Choose target session length (25–120 minutes) using an intuitive modern dial layout.
*   **SVG Radial Timer:** A premium visual countdown dial representing elapsed and remaining duration.
*   **Background Grace Period (5s):** If a user backgrounds the app or switches to another application:
    *   Under **5 seconds**: The timer resumes normally when returned to the foreground, subtracting the elapsed background time.
    *   Over **5 seconds**: The session automatically terminates, updating to status `failed` with reason `app_switch`.
*   **Idempotent Rewards:** Successful sessions award **+50 coins** and increment the student's **streak by 1**. These rewards are applied optimistically on the client, and reconciled strictly once on the server.

### 2. Syllabus Tracker (Feature B)
*   **3-State Task Toggles:** Tapping tasks cycles through:
    `Not Started` (empty circle) ➔ `In Progress` (circle with dot) ➔ `Done` (green checkmark) ➔ `Not Started`.
*   **Chapter Progress Rollup:** Calculated dynamically as `completed tasks ÷ total tasks` (tasks in `DONE` status).
*   **Subject Rollup:** Calculates the average of all sub-chapter progress percentages and displays the rollup at the top course card.
*   **Add Subject FAB:** Quick modal to append new subjects. Initialized with placeholder introductory tasks.

### 3. Sync Health Center
*   **Pending Operations Log:** Lists the queue of operations waiting to sync.
*   **Network Toggle:** Toggle online/offline mode instantly to test offline capability.
*   **Force Conflict Trigger:** Simulates a conflict state by writing a task update directly to the server database using a higher Lamport clock counter (e.g. clock `50`), proving client-side conflict resolution upon subsequent synchronization.

---

## 🔄 Synchronization & Conflict Resolution Engine

To reconcile offline edits made across multiple client nodes without relying on wall-clock time (which is subject to clock drift):

1.  **Lamport Logical Clocks:** Each local user action increments a logical counter (`localLamport`). Every queued operation carries this counter value.
2.  **Conflict Resolution Algorithm:** When operations are applied:
    *   **Rule 1 (Higher Lamport Wins):** If the incoming operation has a `lamportCounter` greater than the existing database/client record's `lamport`, the update wins.
    *   **Rule 2 (Tie-Breaker):** If the counters are equal, the `deviceId` values are compared lexicographically (e.g. `device-B` > `device-A`). The higher lexicographical `deviceId` wins.
    *   **Rule 3 (Obsolete Rejection):** Operations that fail both checks are safely ignored by the active state but recorded in the append-only `OperationLog`.
3.  **Sync Delta Calculation:** The sync endpoint calculates the delta of missing records by analyzing the client's `knownOperations` payload array.

---

## 💻 Multi-Device Web Namespace Isolation

When running in a web browser, standard React Native AsyncStorage maps to browser `localStorage` under the same origin, meaning separate browser tabs would share database storage keys.

To simulate two independent client nodes on the same machine:
*   **URL Query Parameter:** Appending `?device=A` or `?device=B` in the address bar triggers query sniffing.
*   **Namespace Prefixing:** AsyncStorage keys are dynamically suffixed (e.g., `subjects_A`, `subjects_B`), ensuring complete isolation of local states.
*   **Deterministic Device Override:** Setting the search parameter overrides `deviceId` to `device-A` or `device-B` for consistent conflict-resolution tie breaks.

**How to open simulated clients:**
*   **Client A:** `http://localhost:8081/?device=A`
*   **Client B:** `http://localhost:8081/?device=B`

---

## 🛡️ Idempotency & Automation Layer (n8n)

### 1. Rewards Ledger
*   The server registers successful focus sessions by executing a database transaction checking/inserting records into the `RewardLedger` with a `@unique` constraint on `sessionId`.
*   Subsequent duplicate sync payloads for the same focus session are resolved successfully but reject duplicate coin/streak additions.

### 2. Notifications & n8n
*   Before calling the n8n webhook, the backend inserts a record into `NotificationLedger` to ensure the hook fires exactly once per successful session.
*   The n8n workflow is exported as [focus-success-workflow.json](file:///d:/expo/backend/n8n/focus-success-workflow.json) and integrates custom Javascript nodes to deduplicate events.

---

## 🚀 Getting Started

### 1. Run the Backend Server
Navigate to the `backend/` folder, configure database schema, seed, and run:
```bash
cd backend
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

### 2. Run the Expo Client app
Open a new shell and boot the web simulator:
```bash
npm install
npm run web
```
Open two browser instances:
*   `http://localhost:8081/?device=A` (Simulates client node A)
*   `http://localhost:8081/?device=B` (Simulates client node B)
