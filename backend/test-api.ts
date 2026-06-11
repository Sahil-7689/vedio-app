import crypto from 'crypto';

const BASE_URL = 'http://localhost:3000';

async function runTests() {
  console.log('🚀 Starting Alcovia Backend Verification Tests...\n');

  try {
    // 1. Reset Database
    console.log('🧹 Resetting database...');
    const resetRes = await fetch(`${BASE_URL}/debug/reset`, { method: 'POST' });
    const resetJson = (await resetRes.json()) as any;
    console.log('✅ Database reset response:', resetJson.message);

    // Get initial student coins
    let debugState = (await (await fetch(`${BASE_URL}/debug/state`)).json()) as any;
    let initialCoins = debugState.students[0].coins;
    let initialStreak = debugState.students[0].streak;
    console.log(`Initial Student State: Coins=${initialCoins}, Streak=${initialStreak}\n`);

    // 2. Test Focus Session Idempotent Reward
    console.log('⏱️ Test 1: Starting focus session...');
    const sessionId = crypto.randomUUID();
    const deviceId = 'device-1';

    const startSessionRes = await fetch(`${BASE_URL}/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        deviceId,
        targetMinutes: 25,
        startedAt: new Date().toISOString(),
        lamportCounter: 5,
      }),
    });
    console.log('✅ Start session status:', startSessionRes.status);

    console.log('\n⏱️ Test 2: Completing focus session (First attempt)...');
    const completeRes1 = await fetch(`${BASE_URL}/sessions/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        deviceId,
        completedAt: new Date().toISOString(),
        lamportCounter: 6,
      }),
    });
    console.log('✅ Complete session response status:', completeRes1.status);

    // Verify coins incremented
    debugState = (await (await fetch(`${BASE_URL}/debug/state`)).json()) as any;
    let coinsAfterComplete = debugState.students[0].coins;
    let streakAfterComplete = debugState.students[0].streak;
    console.log(`Student State: Coins=${coinsAfterComplete} (+50), Streak=${streakAfterComplete} (+1)`);

    if (coinsAfterComplete !== initialCoins + 50 || streakAfterComplete !== initialStreak + 1) {
      throw new Error('❌ Test Failed: Coins or streak did not increment correctly.');
    }
    console.log('✅ Test 2 passed.');

    console.log('\n⏱️ Test 3: Re-submitting identical session complete (Second attempt - Idempotency test)...');
    const completeRes2 = await fetch(`${BASE_URL}/sessions/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        deviceId,
        completedAt: new Date().toISOString(),
        lamportCounter: 6,
      }),
    });
    console.log('✅ Complete session response status:', completeRes2.status);

    // Verify coins did NOT increment again
    debugState = (await (await fetch(`${BASE_URL}/debug/state`)).json()) as any;
    let coinsAfterDuplicate = debugState.students[0].coins;
    let streakAfterDuplicate = debugState.students[0].streak;
    console.log(`Student State: Coins=${coinsAfterDuplicate} (Expected: ${coinsAfterComplete}), Streak=${streakAfterDuplicate} (Expected: ${streakAfterComplete})`);

    if (coinsAfterDuplicate !== coinsAfterComplete || streakAfterDuplicate !== streakAfterComplete) {
      throw new Error('❌ Test Failed: Duplicate session rewarded coins again! Double-reward constraint failed.');
    }
    console.log('✅ Test 3 (Idempotent Rewards) passed.');

    // 3. Test Lamport Clock Conflict Resolution
    console.log('\n📋 Test 4: Testing Lamport Clock task updates...');
    const taskId = 'task-m1-1'; // Vector Space Axioms (Math subject)

    console.log('Updating task to IN_PROGRESS with Lamport=10...');
    const updateRes1 = await fetch(`${BASE_URL}/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'IN_PROGRESS',
        deviceId: 'device-1',
        lamportCounter: 10,
      }),
    });
    console.log('✅ Update 1 response:', ((await updateRes1.json()) as any).status);

    console.log('Submitting older update with status=NOT_STARTED and Lamport=5 (Should be rejected)...');
    const updateRes2 = await fetch(`${BASE_URL}/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'NOT_STARTED',
        deviceId: 'device-1',
        lamportCounter: 5,
      }),
    });
    console.log('✅ Update 2 response status:', updateRes2.status);

    // Get current task state to verify status remains IN_PROGRESS
    debugState = (await (await fetch(`${BASE_URL}/debug/state`)).json()) as any;
    let currentSubject = debugState.subjects.find((s: any) => s.id === 'subj-math');
    let currentTask = currentSubject.chapters[0].tasks.find((t: any) => t.id === taskId);
    
    console.log(`Current Task Status: ${currentTask.status} (Expected: IN_PROGRESS)`);
    if (currentTask.status !== 'IN_PROGRESS') {
      throw new Error('❌ Test Failed: Obsolete Lamport operation overwrote newer state!');
    }
    console.log('✅ Test 4 (Obsolete Clock Rejection) passed.');

    console.log('\n📋 Test 5: Testing tie-breaker rules (Equal Lamport, comparison on deviceId)...');
    console.log('Updating task to DONE with Lamport=15 from device-A...');
    await fetch(`${BASE_URL}/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'DONE',
        deviceId: 'device-A',
        lamportCounter: 15,
      }),
    });

    console.log('Updating task to IN_PROGRESS with Lamport=15 from device-B (lexicographically device-B > device-A, should win)...');
    await fetch(`${BASE_URL}/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'IN_PROGRESS',
        deviceId: 'device-B',
        lamportCounter: 15,
      }),
    });

    debugState = (await (await fetch(`${BASE_URL}/debug/state`)).json()) as any;
    let newSubject = debugState.subjects.find((s: any) => s.id === 'subj-math');
    currentTask = newSubject.chapters[0].tasks.find((t: any) => t.id === taskId);
    
    console.log(`Current Task Status: ${currentTask.status} (Expected: IN_PROGRESS)`);
    if (currentTask.status !== 'IN_PROGRESS') {
      throw new Error('❌ Test Failed: Tie-breaker on deviceId did not resolve correctly.');
    }
    console.log('✅ Test 5 (Tie-breaker rules) passed.');

    // 4. Test Sync Delta Endpoint
    console.log('\n🔄 Test 6: Testing sync engine POST /sync...');
    const syncRes = await fetch(`${BASE_URL}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: 'device-2',
        knownOperations: [], // Device-2 knows nothing, should receive all ops
        operations: [],
      }),
    });
    
    const syncJson = (await syncRes.json()) as any;
    console.log(`Operations to apply returned: ${syncJson.operationsToApply.length} (Expected: > 0)`);
    if (syncJson.operationsToApply.length === 0) {
      throw new Error('❌ Test Failed: Sync did not return operations log.');
    }
    console.log('✅ Test 6 (Sync Delta Operations) passed.');

    console.log('\n🎉 ALL ALCOVIA BACKEND VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉');
  } catch (error: any) {
    console.error('\n❌ Verification test suite failed with error:', error.message);
  }
}

runTests();
