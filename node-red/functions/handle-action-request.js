// Handle Action Request: POST /api/action { "action": "...", ... }
// Outputs: 1 HTTP response, 2 engine refresh (health, LED), 3 simulated reading, 4 limit or calibration,
//          5 worker list for the Node-RED dashboard, 6 simulated badge scan, 7 alert e-mail settings
var body = msg.payload;
if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
}
if (!body || typeof body !== "object") body = {};
if (/_alert_email$/.test(String(body.action))) {
    msg.payload = body;
    return [null, null, null, null, null, null, msg];
}

var now = Date.now();
var SHELVES = ["SHELF_1", "SHELF_2"];
var out = { success: true, timestamp: now };
var reading = null, setting = null, workersMsg = null, scan = null;

function fail(reason) { out.success = false; out.error = reason; }
function list(key) { var v = global.get(key); return Array.isArray(v) ? v : []; }
function findWorker(id) {
    return list("bleWhitelist").find(function (w) { return String(w.workerId).toUpperCase() === String(id || "").toUpperCase(); });
}
function shelvesFrom(value, fallback) {
    if (typeof value === "string") value = value.split(",");
    if (!Array.isArray(value)) return fallback;
    return SHELVES.filter(function (s) { return value.some(function (v) { return String(v).trim().toUpperCase() === s; }); });
}
function mayUse(worker, shelf) {
    var shelves = worker.allowedShelves || SHELVES;
    return (shelf === "ALL" ? SHELVES : [shelf]).every(function (s) { return shelves.indexOf(s) !== -1; });
}
function badgeSeen() { // a simulated badge counts as a scan that starts and ends now
    global.set("simulatedScanAt", now);
    scan = { topic: "ble_detected", payload: [], scanStartedAt: now };
}
function savePicks(picks) {
    global.set("activePicks", picks);
    global.set("activePick", picks[0] || null);
    out.activePicks = picks;
}
function saveWorkers(workers) {
    global.set("bleWhitelist", workers);
    out.bleWhitelist = workers;
    workersMsg = { payload: JSON.parse(JSON.stringify(workers)), topic: "ble_whitelist" };
}
function setIncidentStatus(status, stamp, from) {
    var id = body.incidentId;
    var hits = list("incidents").filter(function (i) { return (!id || i.id === id) && from.indexOf(i.status) !== -1; });
    if (id && !hits.length) return fail("Incident " + id + " is not " + from.join(" or ").toLowerCase());
    hits.forEach(function (i) {
        i.status = status;
        i[stamp] = now;
        if (status === "RESOLVED") i.resolutionNotes = String(body.notes || "Resolved via dashboard.").slice(0, 300);
    });
    out.message = hits.length ? (status === "RESOLVED" ? "Resolved " : "Acknowledged ") + (id || hits.length + " incident(s)") : "Nothing to update";
}

var actions = {
    assign_task: function () {
        var workerId = body.workerId, shelf = body.targetShelf || "SHELF_1";
        var count = body.expectedCount === undefined ? 1 : Number(body.expectedCount);
        if (SHELVES.concat("ALL").indexOf(shelf) === -1) return fail("Unknown shelf: " + shelf);
        if (!Number.isInteger(count) || count < 1 || count > 100) return fail("Quantity must be a whole number from 1 to 100");
        if (workerId === "AUTO") {
            var nearest = list("detectedDevices").concat([global.get("bleState") || {}]).filter(function (d) {
                var candidate = d.workerId && findWorker(d.workerId);
                return candidate && mayUse(candidate, shelf) && now - (d.lastSeen || 0) <= 15000;
            }).sort(function (a, b) { return b.rssi - a.rssi; })[0];
            if (!nearest) return fail("No worker with access is in range. Choose a worker manually.");
            workerId = nearest.workerId;
        }
        var worker = findWorker(workerId);
        if (!worker) return fail("Worker " + (workerId || "(none)") + " is not registered");
        if (!mayUse(worker, shelf)) return fail(worker.workerId + " has no access to " + ({ SHELF_1: "Shelf 1", SHELF_2: "Shelf 2", ALL: "both shelves" })[shelf] + ". Allow it first.");
        var counter = (global.get("taskCounter") || 0) + 1;
        global.set("taskCounter", counter);
        var task = {
            taskId: "PICK-" + String(counter).padStart(3, "0"), workerId: worker.workerId,
            targetShelf: shelf, shelfId: shelf, expectedCount: count,
            assignedAt: now, startedAt: now, isPermanent: true, status: "ACTIVE"
        };
        savePicks(list("activePicks").concat([task]));
        out.activePick = task;
        out.message = task.taskId + ": " + task.workerId + " to " + shelf + " (qty " + count + ")";
    },
    clear_pick: function () {
        var filters = [["taskId", body.taskId], ["targetShelf", body.targetShelf], ["workerId", body.workerId]].filter(function (f) { return f[1]; });
        var before = list("activePicks");
        savePicks(before.filter(function (p) {
            return filters.length && !filters.every(function (f) { return p[f[0]] === f[1]; });
        }));
        out.message = "Cleared " + (before.length - out.activePicks.length) + " task(s)";
    },
    set_mode: function () {
        var mode = String(body.mode || "").toUpperCase();
        if (["NORMAL", "MAINTENANCE", "LOCKDOWN"].indexOf(mode) === -1) return fail("Mode must be NORMAL, MAINTENANCE or LOCKDOWN");
        global.set("operatingMode", mode);
        out.operatingMode = mode;
        out.message = "Operating mode set to " + mode;
    },
    calibrate: function () {
        var topic = body.topic;
        if (["twarn", "tcrit", "hwarn", "hcrit"].indexOf(topic) !== -1) {
            var limit = parseFloat(body.value);
            if (!isFinite(limit)) return fail("A numeric value is required");
            setting = { topic: topic, payload: limit };
            out.message = { twarn: "Temperature warning", tcrit: "Temperature critical", hwarn: "Humidity warning", hcrit: "Humidity critical" }[topic] + " limit set to " + limit;
            return;
        }
        var m = /^s([12])_(full|empty)$/.exec(topic || "");
        if (!m) return fail("Unknown calibration topic: " + topic);
        var key = "shelf" + m[1];
        var distance = global.get(key + "Value");
        if (distance == null) return fail("Shelf " + m[1] + " has not reported a distance yet");
        var min = m[2] === "full" ? distance : (global.get(key + "MinDepth") == null ? 5 : global.get(key + "MinDepth"));
        var max = m[2] === "empty" ? distance : (global.get(key + "MaxDepth") == null ? 30 : global.get(key + "MaxDepth"));
        if (max <= min) return fail("The empty distance (" + max + " cm) must be greater than the full distance (" + min + " cm)");
        setting = { topic: topic, payload: "" };
        out.message = "Shelf " + m[1] + " " + m[2] + " level set to " + distance + " cm";
    },
    set_boxes: function () {
        var boxes = Number(body.boxes);
        if (SHELVES.indexOf(body.shelf) === -1) return fail("Unknown shelf: " + body.shelf);
        if (body.boxes === "" || !Number.isInteger(boxes) || boxes < 0 || boxes > 50) return fail("Boxes must be a whole number from 0 to 50");
        var counts = global.get("shelfBoxes") || {};
        counts[body.shelf] = boxes;
        global.set("shelfBoxes", counts);
        out.message = boxes ? "A full shelf holds " + boxes + " boxes. Picks are checked against the task quantity." : "Quantities are not checked on this shelf";
    },
    set_sim_presence: function () {
        badgeSeen();
        if (body.active === false) {
            var current = global.get("bleState") || {};
            if (current.source === "API") global.set("bleState", { active: false, workerId: null, rssi: -100, lastSeen: 0 });
            out.message = "Simulated presence cleared";
            return;
        }
        var worker = findWorker(body.workerId);
        if (!worker) { scan = null; return fail("Worker " + (body.workerId || "(none)") + " is not registered"); }
        global.set("bleState", { active: true, workerId: worker.workerId, rssi: -45, firstSeen: now, lastSeen: now, source: "API" });
        out.message = worker.workerId + " simulated nearby for 15 s";
    },
    simulate_distance: function () {
        var cm = parseFloat(body.distance);
        if (SHELVES.indexOf(body.shelf) === -1) return fail("Unknown shelf: " + body.shelf);
        if (!isFinite(cm) || cm < 0 || cm > 400) return fail("Distance must be between 0 and 400 cm");
        reading = { payload: cm, topic: "simulated", sensor: body.shelf === "SHELF_1" ? "shelf1" : "shelf2" };
        out.message = body.shelf + " simulated at " + cm + " cm";
    },
    register_worker: function () {
        var mac = String(body.mac || "").trim().toUpperCase();
        var id = String(body.workerId || "W-" + (100 + list("bleWhitelist").length + 1)).trim();
        if (!/^[0-9A-Z:_-]{2,32}$/.test(mac)) return fail("A valid MAC address is required");
        if (!/^[A-Za-z0-9_-]{1,20}$/.test(id)) return fail("Worker ID may only contain letters, digits, - and _");
        var role = ["JUNIOR", "OPERATOR", "SENIOR", "ADMIN"].indexOf(body.role) !== -1 ? body.role : (id === "W-105" ? "JUNIOR" : "OPERATOR");
        var worker = {
            mac: mac, workerId: id, customName: String(body.name || body.customName || "Worker " + id).slice(0, 40), role: role,
            allowedShelves: shelvesFrom(body.allowedShelves, role === "JUNIOR" ? ["SHELF_1"] : SHELVES.slice()), addedAt: now
        };
        saveWorkers(list("bleWhitelist").filter(function (w) { return String(w.mac).toUpperCase() !== mac && w.workerId !== id; }).concat([worker]));
        out.message = "Registered " + id + " with access to " + (worker.allowedShelves.join(", ") || "no shelves");
    },
    update_permissions: function () {
        var worker = findWorker(body.workerId);
        if (!worker) return fail("Worker not found");
        var shelves = shelvesFrom(body.allowedShelves, null);
        if (!shelves) return fail("allowedShelves is required");
        worker.allowedShelves = shelves;
        saveWorkers(list("bleWhitelist"));
        out.message = worker.workerId + " may now access " + (shelves.join(", ") || "no shelves");
    },
    toggle_shelf_access: function () {
        var worker = findWorker(body.workerId);
        if (!worker) return fail("Worker not found");
        if (SHELVES.indexOf(body.shelf) === -1) return fail("Unknown shelf: " + body.shelf);
        var shelves = worker.allowedShelves || SHELVES.slice();
        var granted = shelves.indexOf(body.shelf) === -1;
        worker.allowedShelves = SHELVES.filter(function (s) { return s === body.shelf ? granted : shelves.indexOf(s) !== -1; });
        saveWorkers(list("bleWhitelist"));
        out.message = (granted ? "Granted " : "Revoked ") + body.shelf + " for " + worker.workerId;
    },
    remove_worker: function () {
        var mac = String(body.mac || "").toUpperCase();
        var worker = body.workerId ? findWorker(body.workerId) : list("bleWhitelist").find(function (w) { return mac && String(w.mac).toUpperCase() === mac; });
        if (!worker) return fail("Worker not found");
        saveWorkers(list("bleWhitelist").filter(function (w) { return w !== worker; }));
        savePicks(list("activePicks").filter(function (p) { return p.workerId !== worker.workerId; }));
        out.message = "Removed " + worker.workerId;
    },
    acknowledge_incident: function () { setIncidentStatus("ACKNOWLEDGED", "acknowledgedAt", ["OPEN"]); },
    resolve_incident: function () { setIncidentStatus("RESOLVED", "resolvedAt", ["OPEN", "ACKNOWLEDGED"]); },
    reset_analytics: function () {
        global.set("workerStats", {});
        global.set("shelfStats", {});
        global.set("decisionStats", {});
        out.message = "Shift analytics reset. Incidents and logs were kept.";
    },
    start_new_batch: function () {
        global.set("vaccinePotencyPct", 100);
        global.set("tempHistory", []);
        out.message = "New vaccine batch started at 100 % potency";
    }
};
actions.complete_pick = actions.clear_pick;
actions.revoke_worker = actions.remove_worker;
actions.acknowledge = actions.acknowledge_incident;
actions.resolve = actions.resolve_incident;

var action = String(body.action || "");
if (Object.prototype.hasOwnProperty.call(actions, action)) actions[action]();
else fail("Unknown action: " + (action || "(empty)"));

msg.payload = out;
msg.statusCode = out.success ? 200 : 400;
return [msg, { payload: { eventType: "SYSTEM_TRIGGER" }, topic: "passthrough" }, reading, setting, workersMsg, scan];
