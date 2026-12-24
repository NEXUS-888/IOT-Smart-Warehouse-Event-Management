// BLE Heartbeat (every 5 s)
// 1. Keeps the "BLE Beacon Nearby" switch active. Real badges are refreshed by real scans only.
// 2. Drops expired pick tasks.
// 3. Flags a junior worker lingering at the narcotics shelf without a task.
var now = Date.now();
var picks = global.get("activePicks") || [];
var live = picks.filter(function (p) { return !(p.expiresAt && now > p.expiresAt); });
if (live.length !== picks.length) {
    global.set("activePicks", live);
    global.set("activePick", live[0] || null);
}

var bleState = global.get("bleState");
if (!bleState || !bleState.active || bleState.source !== "SIMULATOR") return null;
bleState.lastSeen = now;
global.set("bleState", bleState);

// One scanner cannot tell shelves apart, so the location comes from the simulator form
if (global.get("simShelf") !== "SHELF_2") return null;
var worker = (global.get("bleWhitelist") || []).find(function (w) { return w.workerId === bleState.workerId; });
if (!worker || worker.role !== "JUNIOR") return null;
var hasTask = live.some(function (p) { return p.workerId === worker.workerId && (p.targetShelf === "SHELF_2" || p.targetShelf === "ALL"); });
var dwell = now - (bleState.firstSeen || now);
if (hasTask || dwell < 10000 || now - (global.get("lastClearanceWarn") || 0) < 30000) return null;

global.set("lastClearanceWarn", now);
var counter = (global.get("incidentCounter") || 0) + 1;
global.set("incidentCounter", counter);
var shelfName = (global.get("shelfConfig") || {}).s2Id || "Shelf 2";
var incidents = global.get("incidents") || [];
incidents.unshift({
    id: "INC-" + String(counter).padStart(4, "0"),
    type: "ROLE_CLEARANCE_WARNING",
    severity: "HIGH",
    status: "OPEN",
    openedAt: now, acknowledgedAt: null, resolvedAt: null, resolutionNotes: null,
    source: "SHELF_2",
    evidenceScore: 90,
    recommendation: "Verify why " + worker.workerId + " is in the controlled substances zone.",
    details: "Junior worker " + worker.workerId + " has been near " + shelfName + " for " + Math.round(dwell / 1000) + " s without a task.",
    eventData: { workerId: worker.workerId, role: worker.role, shelf: "SHELF_2" }
});
global.set("incidents", incidents.slice(0, 100));
return null;
