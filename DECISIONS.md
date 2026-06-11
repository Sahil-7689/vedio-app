# Alcovia | Architectural Decisions & Synchronization Model

This document outlines the synchronization, conflict-resolution, and idempotency models implemented in Alcovia.

---

## 1. Data & Synchronization Model

Alcovia utilizes an **Operation-based Conflict-Free Replicated Data Type (CRDT)** hybrid model. 

### Local Mutations (Offline-First)
*   When a user makes any change offline (completing a focus session, toggling a task, or adding a subject), the action registers immediately in memory and is persisted to local storage (`AsyncStorage`).
*   Instead of directly modifying states without tracking, the client generates an **append-only Operation Log** (`Operation` records).
*   Each `Operation` contains:
    -   `operationId`: A globally unique identifier.
    -   `deviceId`: The identifier of the device making the change.
    -   `entityType`: `Subject` | `Chapter` | `Task` | `FocusSession`.
    -   `entityId`: The unique ID of the target entity.
    -   `operationType`: `CREATE` | `UPDATE` | `DELETE`.
    -   `payload`: A JSON string containing the mutated attributes.
    -   `lamportCounter`: The client's logical Lamport clock value at the time of the operation.

### Synchronization Handshake (POST /sync)
When online, the client initiates a pull-push handshake:
1.  **Push**: Pushes all local `pendingOperations` that have not yet been synced.
2.  **Pull**: Receives missing remote operations from the server. The server determines delta operations by comparing the client's passed `knownOperations` array against the global server database append-only log.

---

## 2. Conflict-Resolution & Convergence

To resolve divergence when offline edits occur simultaneously on multiple devices, Alcovia uses a **Last-Write-Wins (LWW)** resolution policy using **logical clocks** rather than system wall-clock timestamps (which suffer from clock drift):

### Conflict Resolution Steps
1.  **Logical Clock Comparison**: An incoming operation for an entity is compared against the local/current record. If `incoming.lamportCounter > current.lamport`, the incoming operation wins and is applied.
2.  **Tie-Breaker Rule**: If `incoming.lamportCounter === current.lamport`, the conflict is resolved by lexicographically comparing the `deviceId` strings. The larger string wins (e.g., `device-B` wins over `device-A`).
3.  **Obsolete Rejection**: If `incoming.lamportCounter < current.lamport`, the operation is marked obsolete and rejected.

### Why Two Devices Always End Up Identical
Our conflict-resolution function is **commutative**, **associative**, and **idempotent**:
*   Given any two conflicting operations $O_1$ and $O_2$, the conflict-resolution function produces the exact same outcome on every node, regardless of the order in which they are processed.
*   Once all nodes receive and apply the same set of operations, they are mathematically guaranteed to converge on the exact same state (Strong Eventual Consistency).

---

## 3. Idempotency Enforcement

Syncing can result in duplicate payloads due to network retries, page refreshes, or multiple devices syncing the same focus session. We enforce strictly-once rewards and notifications at both layers:

### A. Backend Layer (Rewards & Hook ledger)
*   **Rewards Ledger**: A database table `RewardLedger` tracks applied rewards with a `@unique` constraint on `sessionId`. Before awarding coins/streaks to a student, the transaction attempts to insert the `sessionId` into the ledger. If it already exists, the transaction rolls back the reward addition but returns a successful `200 OK` status to prevent client synchronization locks.
*   **Notification Ledger**: Similarly, the `NotificationLedger` stores sent notification webhooks with a `@unique` constraint on `sessionId` to guarantee n8n webhooks are dispatched exactly once.

### B. Automation Layer (n8n Workflow)
*   **Deduplication Code Node**: The n8n workflow ([focus-success-workflow.json](file:///d:/expo/backend/n8n/focus-success-workflow.json)) contains a custom JavaScript node executing event ID deduplication.
*   It loads the workflow's static metadata cache (`staticData.processedEvents`). If the incoming `eventId` (reconciled to the client-generated `sessionId`) is already in the list, n8n flags it as duplicate and routes it to a `noOp` (Ignore Duplicate) node, preventing duplicate notification delivery (e.g. duplicate WhatsApp messages).

---

## 4. Architectural Tradeoff

### Client Trust (Lamport Counter Integrity)
*   **Tradeoff**: We trust the client's incrementing logical Lamport clock. If a malicious client manually sends an extremely high Lamport counter (e.g., `999999`), its operations will override any legitimate edits from other devices.
*   **Why we made it**: For a single-student productivity application, the threat of malicious user spoofing is minimal. The tradeoff significantly simplifies the server synchronization logic, removing the need for complex server-controlled clock validations, vector clocks, or lock management, while ensuring 100% offline autonomy.
