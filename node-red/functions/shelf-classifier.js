// Shelf Classifier
// Turns the distance to the stock into a fill level (near = full, far = empty) and reports real changes.
//
// A single reading proves nothing: a hand in front of the sensor looks like stock. A change counts when
//   removal   two readings in a row agree
//   restock   the readings agree for 5 s, because added stock stays and a hand does not
// Changes are measured against the last confirmed level, so stock that is taken a little at a time is noticed.
const CHANGE_CM = 5;     // smaller differences are sensor noise
const AGREE_CM = 3;
const RESTOCK_MS = 5000;
const OUTAGE_MS = 15000; // after a longer silence nobody knows when the stock moved
const SHELF = {
    shelf1: { source: "SHELF_1", item: "Vaccines (Insulin)" },
    shelf2: { source: "SHELF_2", item: "Controlled Narcotics" }
}[msg.sensor];
const KEY = msg.sensor;
const now = Date.now();
const value = Number(msg.payload);
const recheck = msg.topic === "recalculate"; // the calibration changed, this is not a new reading
const stored = (name, fallback) => (global.get(KEY + name) == null ? fallback : global.get(KEY + name));

const min = stored("MinDepth", 5), max = stored("MaxDepth", 30);
const range = max - min > 0 ? max - min : 25;
const baseline = stored("PrevDistance", null);
const change = baseline === null ? 0 : value - baseline;
const moved = Math.abs(change) >= CHANGE_CM;

// ---------------------------------------------------------------- has the reading settled?
let candidate = stored("Candidate", null);
let settled = true;
if (!recheck) {
    if (!moved) {
        candidate = null;
    } else {
        const agrees = candidate && Math.abs(value - candidate.value) <= AGREE_CM && (candidate.value > baseline) === (change > 0);
        if (!agrees) candidate = { value: value, since: now, afterOutage: (msg.gapMs || 0) > OUTAGE_MS };
        settled = msg.topic === "simulated" || Boolean(agrees && (change > 0 || now - candidate.since >= RESTOCK_MS));
    }
    global.set(KEY + "Candidate", settled ? null : candidate);
    global.set(KEY + "Settled", settled);
}
if (!settled) return null;

// ---------------------------------------------------------------- fill level
let pct = Math.max(0, Math.min(100, Math.round((1 - (value - min) / range) * 100)));
if (value <= min + 1 || pct >= 95) pct = 100;
else if (value >= max - 1 || pct <= 5) pct = 0;
const state = pct >= 80 ? "FULL" : pct >= 20 ? "LOW" : "EMPTY";
const before = stored("State", "FULL");
global.set(KEY + "State", state);
global.set(KEY + "Pct", pct);

// ---------------------------------------------------------------- one open order while the shelf is below full
const perShelf = (global.get("shelfBoxes") || {})[SHELF.source] || 0; // 0 = unknown
const needed = Math.max(1, Math.round((100 - pct) / 100 * (perShelf || 10)));
const orders = global.get("reorderPOs") || [];
const open = orders.find((o) => o.shelf === SHELF.source && o.status !== "FULFILLED");
if (state === "FULL") {
    if (open) { open.status = "FULFILLED"; open.fulfilledAt = now; }
} else if (open) {
    open.neededQty = Math.max(open.neededQty, needed);
} else {
    const poCounter = (global.get("poCounter") || 0) + 1;
    global.set("poCounter", poCounter);
    orders.unshift({ poId: "PO-" + String(poCounter).padStart(4, "0"), shelf: SHELF.source, item: SHELF.item, neededQty: needed, generatedAt: now, status: "AUTO_APPROVED" });
}
global.set("reorderPOs", orders.slice(0, 20));

// ---------------------------------------------------------------- events
let counter = global.get("eventCounter") || 0;
const events = [];
function emit(type, severity, data) {
    counter++;
    events.push({ payload: { eventId: "EVT-" + String(counter).padStart(4, "0"), eventType: type, source: SHELF.source, timestamp: now, severity: severity, data: data } });
}
if (state !== before) {
    const data = { previousState: before, currentState: state, distance: value, pct: pct };
    if (before === "EMPTY") emit("SHELF_RESTOCKED", "INFO", data);
    else emit("INVENTORY_STATE_CHANGE", state === "EMPTY" ? "HIGH" : state === "LOW" ? "MEDIUM" : "INFO", data);
}
if (baseline === null) {
    global.set(KEY + "PrevDistance", value);
} else if (moved && !recheck) {
    const delta = Math.round(Math.abs(change) * 100) / 100;
    const magnitude = delta < 10 ? "MINOR_STOCK_CHANGE" : delta <= 20 ? "SIGNIFICANT_STOCK_CHANGE" : "MAJOR_STOCK_CHANGE";
    const removed = change > 0;
    emit(removed ? "INVENTORY_DECREASE" : "INVENTORY_INCREASE",
        !removed ? "INFO" : magnitude === "MAJOR_STOCK_CHANGE" ? "HIGH" : magnitude === "SIGNIFICANT_STOCK_CHANGE" ? "MEDIUM" : "LOW",
        {
            previousDistance: baseline, currentDistance: value, delta: delta, magnitude: magnitude, isDecrease: removed, pct: pct,
            boxes: perShelf ? Math.max(1, Math.round(delta / range * perShelf)) : null,
            occurredAt: candidate.since, afterOutage: candidate.afterOutage
        });
    global.set(KEY + "PrevDistance", value);
}
global.set("eventCounter", counter);
return events.length ? [events] : null;
