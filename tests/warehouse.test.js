const test = require('node:test');
const assert = require('node:assert/strict');

function inventoryPercentage(distance, maxDistance = 30) {
  const value = Number(distance);
  if (!Number.isFinite(value) || maxDistance <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((1 - value / maxDistance) * 100)));
}

function classifyTemperature(value, warning = 30, critical = 32) {
  if (!Number.isFinite(value) || warning >= critical) return null;
  if (value < warning) return 'SAFE';
  if (value <= critical) return 'WARNING';
  return 'CRITICAL';
}

test('inventory percentage preserves empty stock as zero', () => {
  assert.equal(inventoryPercentage(30), 0);
  assert.equal(inventoryPercentage(0), 100);
});

test('temperature thresholds classify boundary values correctly', () => {
  assert.equal(classifyTemperature(29.99), 'SAFE');
  assert.equal(classifyTemperature(30), 'WARNING');
  assert.equal(classifyTemperature(32), 'WARNING');
  assert.equal(classifyTemperature(32.01), 'CRITICAL');
  assert.equal(classifyTemperature(30, 32, 30), null);
});

test('generated flow uses four incident-handler outputs', () => {
  const fs = require('node:fs');
  const source = fs.readFileSync('generate_flow.js', 'utf8');
  assert.match(source, /id: FN_INC_ACK[\s\S]*?outputs: 4/);
  assert.match(source, /return \[msg, mgmtMsg, ledMsg, trigMsg\];/);
});

function computeTaskExpiration(durMs, now = Date.now()) {
  const dur = Number(durMs);
  const isPermanent = (dur === 0);
  const expiresAt = isPermanent ? 9999999999999 : (now + dur);
  return { isPermanent, expiresAt, isValid: (now <= expiresAt) };
}

test('all 4 task duration conditions compute correctly', () => {
  const now = 1700000000000;
  
  // 1. 5 Minutes (300,000ms)
  const res5m = computeTaskExpiration(300000, now);
  assert.equal(res5m.isPermanent, false);
  assert.equal(res5m.expiresAt, now + 300000);
  assert.equal(res5m.isValid, true);

  // 2. 15 Minutes (900,000ms)
  const res15m = computeTaskExpiration(900000, now);
  assert.equal(res15m.isPermanent, false);
  assert.equal(res15m.expiresAt, now + 900000);
  assert.equal(res15m.isValid, true);

  // 3. 1 Hour (3,600,000ms)
  const res1h = computeTaskExpiration(3600000, now);
  assert.equal(res1h.isPermanent, false);
  assert.equal(res1h.expiresAt, now + 3600000);
  assert.equal(res1h.isValid, true);

  // 4. Permanent (0ms - No Expiration)
  const resPerm = computeTaskExpiration(0, now);
  assert.equal(resPerm.isPermanent, true);
  assert.equal(resPerm.expiresAt, 9999999999999);
  assert.equal(resPerm.isValid, true);
});

function correlateScenario({ mode = 'NORMAL', activePick, bleWorkerId, shelf = 'SHELF_1' }) {
  if (mode === 'LOCKDOWN') {
    return { type: 'RESTRICTED_STOCK_MOVEMENT', severity: 'CRITICAL', alarm: true };
  }
  
  const pickValid = !!activePick;
  const pickMatchesShelf = pickValid && (activePick.shelfId === shelf);
  const pickMatchesWorker = pickValid && bleWorkerId && (bleWorkerId.toUpperCase() === activePick.workerId.toUpperCase());

  if (pickValid && pickMatchesShelf) {
    if (pickMatchesWorker) {
      return { type: 'AUTHORIZED_PICK', severity: 'INFO', alarm: false };
    } else {
      return { type: 'TASK_PERSONNEL_MISMATCH', severity: 'WARNING', alarm: false };
    }
  } else {
    return { type: 'POSSIBLE_UNAUTHORIZED_REMOVAL', severity: 'CRITICAL', alarm: true };
  }
}

test('all 4 demonstration scenarios from slide correlate correctly', () => {
  // 1. AUTHORIZED PICK: Task W-104 for Shelf 1 | BLE W-104 detected | Stock decrease
  const sc1 = correlateScenario({ activePick: { workerId: 'W-104', shelfId: 'SHELF_1' }, bleWorkerId: 'W-104' });
  assert.equal(sc1.type, 'AUTHORIZED_PICK');
  assert.equal(sc1.severity, 'INFO');
  assert.equal(sc1.alarm, false);

  // 2. PERSONNEL MISMATCH: Task W-104 for Shelf 1 | BLE W-108 detected | Stock decrease
  const sc2 = correlateScenario({ activePick: { workerId: 'W-104', shelfId: 'SHELF_1' }, bleWorkerId: 'W-108' });
  assert.equal(sc2.type, 'TASK_PERSONNEL_MISMATCH');
  assert.equal(sc2.severity, 'WARNING');
  assert.equal(sc2.alarm, false);

  // 3. POSSIBLE UNAUTHORIZED REMOVAL: No active task | Worker BLE detected | Stock decrease
  const sc3 = correlateScenario({ activePick: null, bleWorkerId: 'W-104' });
  assert.equal(sc3.type, 'POSSIBLE_UNAUTHORIZED_REMOVAL');
  assert.equal(sc3.severity, 'CRITICAL');
  assert.equal(sc3.alarm, true);

  // 4. LOCKDOWN MOVEMENT: Lockdown active | Any/no worker presence | Stock decrease
  const sc4 = correlateScenario({ mode: 'LOCKDOWN', bleWorkerId: 'W-104' });
  assert.equal(sc4.type, 'RESTRICTED_STOCK_MOVEMENT');
  assert.equal(sc4.severity, 'CRITICAL');
  assert.equal(sc4.alarm, true);
});
