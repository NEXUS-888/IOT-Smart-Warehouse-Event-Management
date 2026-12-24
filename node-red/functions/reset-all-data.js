// Reset All Data: clears logs, incidents, tasks, statistics and orders.
// Registered workers, limits, calibration and alert addresses are settings, so they are kept.
["incidents", "eventLog", "tamperHistory", "sensorHealth", "activePicks", "reorderPOs", "tempHistory", "pendingMovements"].forEach(function (k) { global.set(k, []); });
["workerStats", "shelfStats", "decisionStats", "prevSensorHealthStates", "alertSentAt"].forEach(function (k) { global.set(k, {}); });
["eventCounter", "incidentCounter", "taskCounter", "poCounter"].forEach(function (k) { global.set(k, 0); });
["activePick", "lastDecision", "tempCriticalSince", "humCriticalSince", "mktTemp"].forEach(function (k) { global.set(k, null); });
["tempPersistFired", "humPersistFired", "nodeSilent"].forEach(function (k) { global.set(k, false); });
["tempState", "humState"].forEach(function (k) { global.set(k, "SAFE"); });
global.set("vaccinePotencyPct", 100);
node.status({ fill: "green", shape: "dot", text: "All data reset" });
return [
    { payload: "System data and incident history reset." },
    { payload: { eventType: "SYSTEM_TRIGGER" }, topic: "passthrough" },
    { payload: [] }
];
