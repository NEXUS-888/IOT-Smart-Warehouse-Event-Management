// LED Controller: the only place that decides what the status light shows
//   on1    red            a critical incident is open, or the climate is critical
//   check  red and green  a movement waits for a badge scan
//   on2    green          everything is fine
// Sent on change and repeated every 10 s, because anyone on the public broker can overwrite the topic.
const REPEAT_MS = 10000;
const EQUIPMENT = ["SENSOR_OFFLINE", "NODE_OFFLINE"]; // faults of the system, not of the warehouse
const alarm = global.get("tempState") === "CRITICAL" || global.get("humState") === "CRITICAL" ||
    (global.get("incidents") || []).some((i) => i.status !== "RESOLVED" && (i.severity === "CRITICAL" || i.severity === "HIGH") && EQUIPMENT.indexOf(i.type) === -1);
const state = alarm ? "ALERT" : (global.get("pendingMovements") || []).length ? "CHECK" : "SAFE";
const look = { ALERT: ["on1", "red"], CHECK: ["check", "yellow"], SAFE: ["on2", "green"] }[state];

node.status({ fill: look[1], shape: "dot", text: state });
if (global.get("lastSentLedState") === state && Date.now() - (global.get("lastLedAt") || 0) < REPEAT_MS) return null;
global.set("lastSentLedState", state);
global.set("lastLedAt", Date.now());
return { payload: look[0], topic: "bkl/LED" };
