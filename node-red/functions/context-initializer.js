// Startup Initialization
// Sets sensible defaults for all global context variables
// Only sets values that are currently undefined (preserves persisted state)
var defaults = {
    operatingMode: "NORMAL",
    tempWarningLimit: 30,
    tempCriticalLimit: 32,
    humWarningLimit: 70,
    humCriticalLimit: 80,
    tempState: "SAFE",
    humState: "SAFE",
    shelf1State: "FULL",
    shelf2State: "FULL",
    shelf1Pct: 100,
    shelf2Pct: 100,
    shelf1MinDepth: 5,
    shelf1MaxDepth: 30,
    shelf2MinDepth: 5,
    shelf2MaxDepth: 30,
    vaccinePotencyPct: 100,
    incidents: [],
    eventLog: [],
    tamperHistory: [],
    eventCounter: 0,
    incidentCounter: 0,
    taskCounter: 0,
    sensorHealth: [],
    prevSensorHealthStates: {},
    healthScore: 100,
    healthRating: "Excellent",
    simWorker: "W-104",
    simShelf: "SHELF_1",
    bleState: { active: false, workerId: null, rssi: -100, lastSeen: 0 },
    bleWhitelist: [
        { mac: "AA:BB:CC:DD:EE:01", workerId: "W-104", customName: "Senior Operator", role: "SENIOR", allowedShelves: ["SHELF_1", "SHELF_2"] },
        { mac: "AA:BB:CC:DD:EE:02", workerId: "W-105", customName: "Junior Operator", role: "JUNIOR", allowedShelves: ["SHELF_1"] },
        { mac: "AA:BB:CC:DD:EE:03", workerId: "W-101", customName: "Store Manager", role: "ADMIN", allowedShelves: ["SHELF_1", "SHELF_2"] }
    ],
    detectedDevices: [],
    selectedBleMac: null,
    bleRegWorker: "W-104",
    bleRegName: "",
    shelfConfig: { s1Id: "Shelf 1", s1Drug: "Vaccines", s2Id: "Shelf 2", s2Drug: "Narcotics" },
    activePick: null,
    activePicks: [],
    workerStats: {},
    reorderPOs: [],
    sensorSeen: {},
    shelfBoxes: {},
    alertRecipients: [],
    shelfStats: {}
};
global.set("lastLedAt", 0); // send the LED state again after a restart
// What the saved state says about time is outdated, because nobody measured while Node-RED was off
global.set("engineStartedAt", Date.now());
["temp", "hum"].forEach(function (s) { if (global.get(s + "CriticalSince")) global.set(s + "CriticalSince", Date.now()); });
global.set("pendingMovements", []);
global.set("alertPending", null);
global.set("lastPicture", null);
["shelf1", "shelf2"].forEach(function (s) { global.set(s + "Candidate", null); });
var keys = Object.keys(defaults);
var initialized = [];
for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (global.get(k) === undefined) {
        global.set(k, defaults[k]);
        initialized.push(k);
    }
}
if (initialized.length > 0) {
    node.log("Initialized " + initialized.length + " context variables: " + initialized.join(", "));
} else {
    node.log("All context variables already initialized (persisted state detected).");
}
