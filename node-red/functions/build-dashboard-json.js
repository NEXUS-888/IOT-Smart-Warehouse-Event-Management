// GET /api/dashboard: everything the dashboard shows
function orNull(key) { var v = global.get(key); return v === undefined ? null : v; } // null = never reported
function or(key, fallback) { var v = global.get(key); return v == null ? fallback : v; }
// The health check runs every 5 s. Readings arrive in between, so times and status are taken live.
var seenAt = global.get("sensorSeen") || {};
var sensorHealth = (global.get("sensorHealth") || []).map(function (s) {
    var seen = seenAt[s.key] || s.lastSeen;
    return Object.assign({}, s, { lastSeen: seen, status: !seen ? "NO_DATA" : Date.now() - seen > s.timeout ? "OFFLINE" : "ONLINE" });
});
var boxes = global.get("shelfBoxes") || {};
var pending = global.get("alertPending");
var response = {
    health: {
        score: or("healthScore", 100),
        rating: global.get("healthRating") || "Unknown",
        deductions: global.get("healthDeductions") || []
    },
    environment: {
        temperature: {
            value: orNull("tempValue"),
            state: global.get("tempState") || "SAFE",
            warningLimit: or("tempWarningLimit", 30),
            criticalLimit: or("tempCriticalLimit", 32)
        },
        humidity: {
            value: orNull("humValue"),
            state: global.get("humState") || "SAFE",
            warningLimit: or("humWarningLimit", 70),
            criticalLimit: or("humCriticalLimit", 80)
        }
    },
    inventory: {
        shelf1: {
            state: global.get("shelf1State") || "FULL",
            pct: global.get("shelf1Pct") == null ? 100 : global.get("shelf1Pct"),
            distance: orNull("shelf1Value"),
            minDepth: or("shelf1MinDepth", 5),
            maxDepth: or("shelf1MaxDepth", 30),
            settled: or("shelf1Settled", true),
            boxes: boxes.SHELF_1 || 0
        },
        shelf2: {
            state: global.get("shelf2State") || "FULL",
            pct: global.get("shelf2Pct") == null ? 100 : global.get("shelf2Pct"),
            distance: orNull("shelf2Value"),
            minDepth: or("shelf2MinDepth", 5),
            maxDepth: or("shelf2MaxDepth", 30),
            settled: or("shelf2Settled", true),
            boxes: boxes.SHELF_2 || 0
        }
    },
    incidents: global.get("incidents") || [],
    eventLog: global.get("eventLog") || [],
    sensorHealth: sensorHealth,
    tamperHistory: global.get("tamperHistory") || [],
    operatingMode: global.get("operatingMode") || "NORMAL",
    bleWhitelist: global.get("bleWhitelist") || [],
    detectedDevices: (global.get("detectedDevices") || []).map(function(d) {
        return Object.assign({}, d, { active: Date.now() - (d.lastSeen || 0) <= 15000 });
    }),
    bleState: global.get("bleState") || null,
    activePick: global.get("activePick") || null,
    activePicks: global.get("activePicks") || (global.get("activePick") ? [global.get("activePick")] : []),
    led: global.get("lastSentLedState") || "SAFE",
    pendingMovements: (global.get("pendingMovements") || []).map(function (m) {
        return { shelf: m.shelf, occurredAt: m.occurredAt, task: m.tasks[0] || null };
    }),
    lastDecision: global.get("lastDecision") || null,
    decisionStats: global.get("decisionStats") || {},
    workerStats: global.get("workerStats") || {},
    shelfStats: global.get("shelfStats") || {},
    shelfConfig: global.get("shelfConfig") || { s1Id: "Shelf 1", s2Id: "Shelf 2" },
    mktTemp: orNull("mktTemp"),
    vaccinePotencyPct: global.get("vaccinePotencyPct") == null ? 100 : global.get("vaccinePotencyPct"),
    batchInfo: {
        shelf1: global.get("shelf1Batch") || { batchId: "BATCH-V2026", expDays: 14, drug: "Insulin Vaccine" },
        shelf2: global.get("shelf2Batch") || { batchId: "BATCH-N2026", expDays: 180, drug: "Controlled Narcotics" }
    },
    reorderPOs: global.get("reorderPOs") || [],
    alertEmail: {
        recipients: (global.get("alertRecipients") || []).map(function (r) { return { id: r.id, address: r.masked }; }),
        pending: pending && pending.expiresAt > Date.now() ? { address: pending.masked, expiresAt: pending.expiresAt, triesLeft: pending.triesLeft } : null,
        delivery: global.get("alertDelivery") || null
    },
    timestamp: Date.now()
};
msg.payload = response;
return msg;
