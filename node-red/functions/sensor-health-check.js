// Sensor Health Check (every 5 s)
// Reports a sensor that stops or starts sending. When all of them stop together, the cause is the
// node itself (power or Wi-Fi), so that is one problem and not five.
// Outputs: 1 status list for the Node-RED dashboard, 2 events
const SENSORS = [
    { key: "temperature", label: "Temperature Sensor", source: "TEMPERATURE", timeout: 15000 },
    { key: "humidity", label: "Humidity Sensor", source: "HUMIDITY", timeout: 15000 },
    { key: "shelf1", label: "Shelf 1 Ultrasonic", source: "SHELF_1", timeout: 10000 },
    { key: "shelf2", label: "Shelf 2 Ultrasonic", source: "SHELF_2", timeout: 10000 },
    { key: "ble", label: "BLE Scanner", source: "BLE_SCANNER", timeout: 30000 }
];
const NODE_SILENT_MS = 10000;
const now = Date.now();
const running = now - (global.get("engineStartedAt") || 0); // after a start, sensors get their full time to report
const seen = global.get("sensorSeen") || {};
const before = global.get("prevSensorHealthStates") || {};
let counter = global.get("eventCounter") || 0;
const events = [];
function emit(type, source, severity, data) {
    counter++;
    events.push({ payload: { eventId: "EVT-" + String(counter).padStart(4, "0"), eventType: type, source: source, timestamp: now, severity: severity, data: data } });
}

const newest = Math.max(0, ...SENSORS.map((s) => seen[s.key] || 0));
const silent = newest > 0 && now - newest > NODE_SILENT_MS;
if (silent !== Boolean(global.get("nodeSilent")) && (!silent || running > NODE_SILENT_MS)) {
    global.set("nodeSilent", silent);
    emit(silent ? "NODE_OFFLINE" : "NODE_RECOVERED", "SENSOR_NODE", silent ? "HIGH" : "INFO", { lastSeen: newest });
}

const list = SENSORS.map((s) => {
    const lastSeen = seen[s.key] || null;
    const status = !lastSeen ? "NO_DATA" : now - lastSeen > s.timeout ? "OFFLINE" : "ONLINE";
    const tooEarly = status === "OFFLINE" && running <= s.timeout;
    if (!silent && !tooEarly) {
        if (status === "OFFLINE" && before[s.key] !== "OFFLINE") emit("SENSOR_OFFLINE", s.source, "HIGH", { sensor: s.label, lastSeen: lastSeen, offlineTimeoutMs: s.timeout });
        if (status === "ONLINE" && before[s.key] === "OFFLINE") emit("SENSOR_RECOVERED", s.source, "INFO", { sensor: s.label, recoveredAt: now });
        before[s.key] = status;
    }
    const since = lastSeen ? now - lastSeen : null;
    return { sensor: s.label, key: s.key, status: status, lastSeen: lastSeen, timeSinceMs: since, timeSinceS: since === null ? null : Math.round(since / 1000), timeout: s.timeout };
});
global.set("prevSensorHealthStates", before);
global.set("eventCounter", counter);
global.set("sensorHealth", list);
return [{ payload: list, topic: "sensor_health" }, events.length ? events : null];
