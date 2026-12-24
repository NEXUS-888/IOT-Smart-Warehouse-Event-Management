// Decision Engine
// A distance sensor only knows that something moved. This node decides whether the movement was
// legitimate, from the facts that the Evidence Window collected. The first rule that fits wins.
const event = msg.payload || {};
const now = Date.now();
const LABEL = { SHELF_1: "Shelf 1 (Vaccines)", SHELF_2: "Shelf 2 (Narcotics)", TEMPERATURE: "Temperature", HUMIDITY: "Humidity", BLE_SCANNER: "BLE scanner", SENSOR_NODE: "The sensor node" };
const label = LABEL[event.source] || event.source;

const isActive = (i) => i.status === "OPEN" || i.status === "ACKNOWLEDGED";
const matches = (type) => (i) => isActive(i) && i.type === type && i.source === event.source;
const incidents = () => global.get("incidents") || [];
const passthrough = () => { msg.topic = "passthrough"; return msg; }; // refreshes health score and LED

function openIncident(fields) {
    const counter = (global.get("incidentCounter") || 0) + 1;
    global.set("incidentCounter", counter);
    const incident = Object.assign({
        id: "INC-" + String(counter).padStart(4, "0"), status: "OPEN",
        openedAt: now, acknowledgedAt: null, resolvedAt: null, resolutionNotes: null,
        source: event.source, eventData: event.data
    }, fields);
    global.set("incidents", [incident].concat(incidents()).slice(0, 100));
    msg.payload = incident;
    msg.topic = "incident";
    return msg;
}
function openOnce(fields) {
    return incidents().some(matches(fields.type)) ? passthrough() : openIncident(Object.assign({ evidenceScore: 100 }, fields));
}
function resolve(type, note) {
    const list = incidents();
    list.filter(matches(type)).forEach((i) => Object.assign(i, { status: "RESOLVED", resolvedAt: now, resolutionNotes: note }));
    global.set("incidents", list);
    return passthrough();
}

// ---------------------------------------------------------------- sensors and climate
switch (event.eventType) {
    case "INVENTORY_DECREASE": break; // decided below
    case "SENSOR_OFFLINE": return openOnce({
        type: "SENSOR_OFFLINE", severity: "HIGH", details: label + " has stopped reporting.",
        recommendation: "Check the wiring and power of this sensor."
    });
    case "SENSOR_RECOVERED": return resolve("SENSOR_OFFLINE", "Sensor telemetry recovered.");
    case "NODE_OFFLINE": return openOnce({
        type: "NODE_OFFLINE", severity: "HIGH", details: "The sensor node has stopped sending. Shelves and climate are not monitored.",
        recommendation: "Check the power and Wi-Fi of the ESP32."
    });
    case "NODE_RECOVERED": return resolve("NODE_OFFLINE", "The sensor node is sending again.");
    case "SUSTAINED_ENVIRONMENTAL_RISK": return openOnce({
        type: "SPOILAGE_RISK", severity: "CRITICAL",
        details: label + " has stayed at a critical level for " + Math.round(((event.data || {}).durationMs || 0) / 1000) + " s.",
        recommendation: "Inspect cooling and move temperature-sensitive stock."
    });
    case "ENVIRONMENT_RECOVERY": return resolve("SPOILAGE_RISK", label + " returned below the critical limit.");
    default: return passthrough();
}

// ---------------------------------------------------------------- who moved the stock, and were they allowed to?
const f = msg.facts;
const { task, worker } = f;
const data = event.data || {};
const tooMany = Boolean(task && data.boxes && data.boxes > task.expectedCount);
const unchecked = f.afterOutage ? "The stock moved while the shelf sensor was silent, so badges could not be checked." : "The badge scanner is not reporting, so badges could not be checked.";

const RULES = [
    { result: "RESTRICTED_STOCK_MOVEMENT", severity: "CRITICAL", when: f.mode === "LOCKDOWN",
        details: () => "Stock removed from " + label + " during lockdown. " + (worker ? "Worker " + worker + " was detected nearby." : "No registered worker was detected."),
        advice: () => "Lockdown is active. Verify the shelf immediately." },
    { result: "MAINTENANCE_MOVEMENT", severity: "INFO", when: f.mode === "MAINTENANCE",
        details: () => "Stock movement on " + label + " during maintenance.",
        advice: () => "No action needed." },
    { result: "UNAUTHORIZED_SHELF_ACCESS", severity: "CRITICAL", when: worker && !f.hasAccess,
        details: () => "Stock removed from " + label + " while " + worker + " was nearby, who has no access to this shelf.",
        advice: () => "Investigate immediately: " + worker + " may not use " + label + "." },
    { result: "QUANTITY_MISMATCH", severity: "WARNING", when: f.assigneePresent && tooMany,
        details: () => "Worker " + worker + " took about " + data.boxes + " boxes from " + label + ". Task " + task.taskId + " allows " + task.expectedCount + ".",
        advice: () => "Count the stock and correct task " + task.taskId + "." },
    { result: "AUTHORIZED_PICK", severity: "INFO", when: f.assigneePresent,
        details: () => "Worker " + worker + " picked from " + label + " for task " + task.taskId + ".",
        advice: () => "Pick confirmed." },
    { result: "UNVERIFIED_PICK", severity: "WARNING", when: task && !f.presenceKnown,
        details: () => "Stock was taken from " + label + " while task " + task.taskId + " was open for " + task.workerId + ". " + unchecked,
        advice: () => "Ask " + task.workerId + " to confirm the pick, and check the badge scanner." },
    { result: "TASK_PERSONNEL_MISMATCH", severity: "WARNING", when: task,
        details: () => "Task " + task.taskId + " on " + label + " is assigned to " + task.workerId + ", but " + (worker ? worker + " was detected." : "no registered badge was detected."),
        advice: () => "Confirm who handled task " + task.taskId + "." },
    { result: "UNPLANNED_MOVEMENT", severity: "WARNING", when: worker,
        details: () => "Worker " + worker + " removed stock from " + label + " without an active task.",
        advice: () => "Ask " + worker + " to confirm the movement and raise a task for it." },
    { result: "POSSIBLE_UNAUTHORIZED_REMOVAL", severity: "CRITICAL", when: true,
        details: () => "Stock removed from " + label + " with no active task" + (f.presenceKnown ? " and no registered worker nearby." : ". " + unchecked),
        advice: () => "Count the stock on " + label + " immediately." }
];
const rule = RULES.find((r) => r.when);
const details = rule.details();

// ---------------------------------------------------------------- evidence score: how strongly the facts point to a problem
const evidence = [{ fact: "Stock was removed", points: 35 }];
const add = (applies, fact, points) => { if (applies) evidence.push({ fact: fact, points: points }); };
add(!task, "No task for this shelf", 25);
add(!worker && f.presenceKnown, "No registered badge nearby", 25);
add(!worker && !f.presenceKnown, "Badges could not be checked", 10);
add(worker && !f.hasAccess, "Worker without access", 25);
add(tooMany, "More boxes than the task allows", 15);
add(data.magnitude === "MAJOR_STOCK_CHANGE", "Large amount", 15);
let score = evidence.reduce((sum, e) => sum + e.points, 0);
if (f.mode === "LOCKDOWN" && score < 100) add(true, "Lockdown", 100 - score);
score = f.mode === "LOCKDOWN" ? 100 : score;

// ---------------------------------------------------------------- finish the task
let picks = global.get("activePicks") || [];
if (f.assigneePresent && (rule.result === "AUTHORIZED_PICK" || rule.result === "QUANTITY_MISMATCH")) {
    const current = picks.find((p) => p.taskId === task.taskId);
    if (current) {
        current.expectedCount = (current.expectedCount || 1) - (data.boxes || 1);
        if (current.expectedCount <= 0) picks = picks.filter((p) => p !== current);
        global.set("activePicks", picks);
        global.set("activePick", picks[0] || null);
    }
}

// ---------------------------------------------------------------- record it
const stats = global.get("decisionStats") || {};
stats[rule.result] = (stats[rule.result] || 0) + 1;
global.set("decisionStats", stats);
const decision = {
    at: now, shelf: event.source, mode: f.mode, result: rule.result, severity: rule.severity, details: details,
    task: task ? { taskId: task.taskId, workerId: task.workerId } : null,
    worker: worker, clearance: f.hasAccess, presenceKnown: f.presenceKnown,
    evidence: rule.severity === "INFO" ? [] : evidence, evidenceScore: rule.severity === "INFO" ? 0 : score,
    boxes: data.boxes || null, occurredAt: f.occurredAt, waitedMs: f.waitedMs,
    previousDistance: data.previousDistance, currentDistance: data.currentDistance
};
global.set("lastDecision", decision);
msg.decision = decision; // for the shift statistics

if (rule.severity !== "INFO") {
    return openIncident({ type: rule.result, severity: rule.severity, evidenceScore: score, recommendation: rule.advice(), details: details });
}
const eventCounter = (global.get("eventCounter") || 0) + 1;
global.set("eventCounter", eventCounter);
const entry = {
    time: new Date(now).toLocaleTimeString(), date: new Date(now).toLocaleDateString(), timestamp: now,
    eventId: "EVT-" + String(eventCounter).padStart(4, "0"), eventType: rule.result,
    source: event.source, severity: rule.severity, data: event.data
};
global.set("eventLog", [entry].concat(global.get("eventLog") || []).slice(0, 100));
msg.payload = { type: rule.result, severity: rule.severity, source: event.source, details: details };
return passthrough();
