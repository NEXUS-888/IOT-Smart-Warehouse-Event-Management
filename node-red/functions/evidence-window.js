// Evidence Window
// Collects the facts behind a removal before anything is decided. Movement and badge reach the engine
// separately, and a Bluetooth scan takes 3 s. Somebody who walks up and takes a box is often seen only
// after the box is gone. So when the badge that matters is missing, the movement waits for a scan that
// began after it, but never longer than 10 s. Everything else passes straight through.
//
// Mode and tasks are taken from the moment of the movement. Adds msg.facts for the Decision Engine.
const PRESENCE_MS = 15000;        // a badge counts as nearby for 15 s after its last signal
const MAX_WAIT_MS = 10000;
const SCANNER_TIMEOUT_MS = 30000;
const now = Date.now();
const isScan = msg.topic === "ble_detected";
const isTimer = msg.topic === "window_tick";
const same = (a, b) => String(a || "").toUpperCase() === String(b || "").toUpperCase();

if (isScan || isTimer) {
    const waiting = global.get("pendingMovements") || [];
    if (!waiting.length) return null;
    const done = [], rest = [];
    waiting.forEach((m) => {
        const facts = collect(m);
        const complete = !facts.incomplete || now - m.occurredAt >= MAX_WAIT_MS || (isScan && msg.scanStartedAt >= m.occurredAt);
        if (complete) done.push({ payload: m.event, facts: facts });
        else rest.push(m);
    });
    global.set("pendingMovements", rest);
    showStatus(rest.length);
    return done.length ? [done] : null;
}

const event = msg.payload || {};
if (event.eventType !== "INVENTORY_DECREASE") return msg;
const data = event.data || {};
const target = (p) => p.targetShelf || p.shelfId;
const movement = {
    event: event,
    shelf: event.source,
    occurredAt: data.occurredAt || now,
    afterOutage: Boolean(data.afterOutage),
    mode: global.get("operatingMode") || "NORMAL",
    tasks: (global.get("activePicks") || [])
        .filter((p) => p.status === "ACTIVE" && !(p.expiresAt && now > p.expiresAt) && (target(p) === event.source || target(p) === "ALL"))
        .map((p) => ({ taskId: p.taskId, workerId: p.workerId, expectedCount: p.expectedCount || 1 }))
};
const facts = collect(movement);
if (!facts.incomplete) return { payload: event, facts: facts };

const waiting = (global.get("pendingMovements") || []).concat([movement]).slice(-20);
global.set("pendingMovements", waiting);
showStatus(waiting.length);
return { payload: { eventType: "MOVEMENT_PENDING", source: event.source }, topic: "passthrough" };

function showStatus(count) {
    node.status(count ? { fill: "yellow", shape: "ring", text: count + " waiting for a badge scan" } : {});
}

function collect(m) {
    const workers = global.get("bleWhitelist") || [];
    const record = (id) => workers.find((w) => same(w.workerId, id));
    function hasAccess(id) {
        const w = record(id);
        return Boolean(w) && (w.allowedShelves || (w.role === "JUNIOR" ? ["SHELF_1"] : ["SHELF_1", "SHELF_2"])).indexOf(m.shelf) !== -1;
    }
    const strength = (d) => (d.rssi == null ? -100 : d.rssi);
    // When the sensor was silent, the movement happened at an unknown time. Whoever is here now proves nothing.
    const present = m.afterOutage ? [] : (global.get("detectedDevices") || []).concat([global.get("bleState") || {}])
        .filter((d) => d.workerId && record(d.workerId) && (d.lastSeen || 0) >= m.occurredAt - PRESENCE_MS)
        .sort((a, b) => strength(b) - strength(a));
    const scannerSeen = Math.max((global.get("sensorSeen") || {}).ble || 0, global.get("simulatedScanAt") || 0);
    const scannerWorks = scannerSeen >= m.occurredAt - SCANNER_TIMEOUT_MS;

    const doneBy = (task) => present.find((d) => same(d.workerId, task.workerId) || (task.workerId === "AUTO" && hasAccess(d.workerId)));
    const task = m.tasks.find(doneBy) || m.tasks[0] || null;
    const assignee = task ? doneBy(task) : null;
    const worker = assignee || present[0] || null;
    const presenceKnown = !m.afterOutage && (scannerWorks || present.length > 0);
    return {
        mode: m.mode, task: task, assigneePresent: Boolean(assignee),
        worker: worker ? worker.workerId : null, hasAccess: worker ? hasAccess(worker.workerId) : null,
        presenceKnown: presenceKnown, afterOutage: m.afterOutage,
        occurredAt: m.occurredAt, waitedMs: now - m.occurredAt,
        // Only these two cases can still change when another badge is seen
        incomplete: m.mode === "NORMAL" && presenceKnown && scannerWorks && (task ? !assignee : !worker)
    };
}
