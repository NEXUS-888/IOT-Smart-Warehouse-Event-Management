// Pick Session Creator (Node-RED dashboard): adds a task to the concurrent pick queue
var worker = global.get("simWorker") || "W-104";
var shelf = global.get("simShelf") || "SHELF_1";
var record = (global.get("bleWhitelist") || []).find(function (w) { return w.workerId === worker; });
if (!record && worker !== "AUTO") return [null, { payload: "Worker " + worker + " is not registered." }];
var needed = shelf === "ALL" ? ["SHELF_1", "SHELF_2"] : [shelf];
if (record && !needed.every(function (s) { return (record.allowedShelves || needed).indexOf(s) !== -1; })) {
    return [null, { payload: worker + " has no access to this shelf. Allow it first." }];
}

var durMs = global.get("simPickDuration") == null ? 300000 : Number(global.get("simPickDuration"));
var permanent = durMs === 0;
var now = Date.now();
var counter = (global.get("taskCounter") || 0) + 1;
global.set("taskCounter", counter);
var task = {
    taskId: "PICK-" + String(counter).padStart(3, "0"),
    workerId: worker, shelfId: shelf, targetShelf: shelf,
    startedAt: now, assignedAt: now,
    expiresAt: permanent ? null : now + durMs, isPermanent: permanent,
    expectedCount: 1, status: "ACTIVE"
};
var picks = (global.get("activePicks") || []).concat([task]);
global.set("activePicks", picks);
global.set("activePick", picks[0]);
node.status({ fill: "green", shape: "dot", text: task.taskId + " " + worker + " → " + shelf + " (queue: " + picks.length + ")" });
var shelfName = { SHELF_1: "Shelf 1", SHELF_2: "Shelf 2", ALL: "all shelves" }[shelf] || shelf;
return [{ payload: task }, { payload: task.taskId + " queued: " + worker + " on " + shelfName + " (" + (permanent ? "no expiry" : Math.round(durMs / 60000) + " min") + ")" }];
