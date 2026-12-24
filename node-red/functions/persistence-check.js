// Persistence Check
// A short spike is not an incident. Reports a risk once the climate has stayed critical for 20 s.
const LIMIT_MS = 20000; // short, so that a demo shows it
const now = Date.now();
let counter = global.get("eventCounter") || 0;
const events = [];
[["temp", "TEMPERATURE", "Temperature"], ["hum", "HUMIDITY", "Humidity"]].forEach(([prefix, source, sensor]) => {
    const since = global.get(prefix + "CriticalSince");
    const reported = prefix + "PersistFired";
    if (!since) return global.set(reported, false);
    if (now - since <= LIMIT_MS || global.get(reported)) return;
    global.set(reported, true);
    counter++;
    events.push({ payload: {
        eventId: "EVT-" + String(counter).padStart(4, "0"), eventType: "SUSTAINED_ENVIRONMENTAL_RISK",
        source: source, timestamp: now, severity: "CRITICAL", data: { durationMs: now - since, sensor: sensor }
    } });
});
global.set("eventCounter", counter);
return events.length ? [events] : null;
