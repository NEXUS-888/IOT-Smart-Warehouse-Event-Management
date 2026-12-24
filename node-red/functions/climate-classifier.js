// Climate Classifier
// Sorts temperature and humidity into SAFE, WARNING or CRITICAL and reports changes only.
// A level is left only when the reading is clearly below its limit (margin). Otherwise a value
// that hovers around the limit would restart the 20 s timer of the spoilage alarm again and again.
const CLIMATE = {
    temperature: { prefix: "temp", source: "TEMPERATURE", unit: "°C", warning: 30, critical: 32, margin: 0.5 },
    humidity: { prefix: "hum", source: "HUMIDITY", unit: "%", warning: 70, critical: 80, margin: 2 }
}[msg.sensor];
const STATES = ["SAFE", "WARNING", "CRITICAL"];
const SEVERITY = { SAFE: "INFO", WARNING: "MEDIUM", CRITICAL: "HIGH" };
const now = Date.now();
const value = Number(msg.payload);
const recheck = msg.topic === "recalculate"; // a limit changed, this is not a new reading

function limit(name, fallback) {
    const stored = global.get(CLIMATE.prefix + name);
    return stored == null ? fallback : Number(stored);
}
const warning = limit("WarningLimit", CLIMATE.warning);
const critical = limit("CriticalLimit", CLIMATE.critical);
const level = (v) => (v >= critical ? 2 : v >= warning ? 1 : 0);

const before = global.get(CLIMATE.prefix + "State") || "SAFE";
const previous = STATES.indexOf(before);
let next = level(value);
if (!recheck && next < previous) next = Math.min(previous, level(value + CLIMATE.margin));
const state = STATES[next];
global.set(CLIMATE.prefix + "State", state);

if (msg.sensor === "temperature" && !recheck) updateColdChain();

if (state === "CRITICAL" && before !== "CRITICAL") global.set(CLIMATE.prefix + "CriticalSince", now);
else if (state !== "CRITICAL") global.set(CLIMATE.prefix + "CriticalSince", null);

if (state === before) return null;
const counter = (global.get("eventCounter") || 0) + 1;
global.set("eventCounter", counter);
const recovered = before === "CRITICAL";
return { payload: {
    eventId: "EVT-" + String(counter).padStart(4, "0"),
    eventType: recovered ? "ENVIRONMENT_RECOVERY" : "ENVIRONMENT_STATE_CHANGE",
    source: CLIMATE.source,
    timestamp: now,
    severity: recovered ? "INFO" : SEVERITY[state],
    data: { previousState: before, currentState: state, value: value, unit: CLIMATE.unit }
} };

function updateColdChain() {
    // Mean kinetic temperature over the last 20 readings (USP <1079>):
    // MKT = (dH/R) / -ln(mean(exp(-dH / (R*T)))), with dH = 83.144 kJ/mol, so dH/R = 10000 K
    const EA_OVER_R = 10000;
    const history = global.get("tempHistory") || [];
    const last = history[history.length - 1];
    history.push({ t: value, time: now });
    if (history.length > 20) history.shift();
    global.set("tempHistory", history);
    const mean = history.reduce((sum, h) => sum + Math.exp(-EA_OVER_R / (h.t + 273.15)), 0) / history.length;
    global.set("mktTemp", Math.round((EA_OVER_R / -Math.log(mean) - 273.15) * 10) / 10);

    // Potency: Arrhenius loss while above the warning limit. The rate is accelerated (0.4 % per
    // second at 30 °C) so that a demo shows it. Lost potency never returns; a new batch resets it.
    let potency = global.get("vaccinePotencyPct") == null ? 100 : global.get("vaccinePotencyPct");
    if (state !== "SAFE" && last) {
        const seconds = Math.min(15, (now - last.time) / 1000);
        const rate = 0.4 * Math.exp(EA_OVER_R * (1 / 303.15 - 1 / (value + 273.15)));
        potency = Math.max(0, Math.round((potency - rate * seconds) * 100) / 100);
    }
    global.set("vaccinePotencyPct", potency);
}
