// Validate Readings
// First stop of every sensor message. The broker is public, so values outside the sensor's
// range are dropped. Also records when each sensor last reported.
// Messages with topic "simulated" (API) or "recalculate" (a limit changed) name their sensor in msg.sensor.
// Outputs: 1 temperature, 2 humidity, 3 shelf 1, 4 shelf 2
const SENSORS = {
    temperature: { topic: "bkl/Sensor/Temperature", max: 60, key: "tempValue" },
    humidity: { topic: "bkl/Sensor/Humidity", max: 100, key: "humValue" },
    shelf1: { topic: "bkl/Sensor/US1", max: 400, key: "shelf1Value" },
    shelf2: { topic: "bkl/Sensor/US2", max: 400, key: "shelf2Value" }
};
const names = Object.keys(SENSORS);
const name = msg.sensor || names.find((n) => SENSORS[n].topic === msg.topic);
const sensor = SENSORS[name];
const value = parseFloat(msg.payload);
if (!sensor || isNaN(value) || value < 0 || value > sensor.max) {
    node.warn("Ignored reading: " + String(name || msg.topic).slice(0, 40) + " = " + String(msg.payload).slice(0, 40));
    return null;
}
if (msg.topic !== "recalculate") {
    global.set(sensor.key, value);
}
if (msg.topic !== "recalculate" && msg.topic !== "simulated") { // only the real sensor proves that it works
    const seen = global.get("sensorSeen") || {};
    const now = Date.now();
    msg.gapMs = seen[name] ? now - seen[name] : 0; // how long the sensor was silent before this reading
    seen[name] = now;
    global.set("sensorSeen", seen);
}
msg.payload = value;
msg.sensor = name;
return names.map((n) => (n === name ? msg : null));
