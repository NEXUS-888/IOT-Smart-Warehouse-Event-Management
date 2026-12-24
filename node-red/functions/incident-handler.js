// Incident Acknowledge / Resolve Handler (Node-RED dashboard buttons)
// Acts on the first incident of the severity-sorted queue, which is the one shown on the card.
var action = msg.payload;
var incidents = global.get("incidents") || [];
if (action !== "acknowledge" && action !== "resolve") return null;

var RANK = { CRITICAL: 0, HIGH: 1, WARNING: 2, MEDIUM: 2, LOW: 3, INFO: 4 };
function rank(i) { return RANK[i.severity] === undefined ? 4 : RANK[i.severity]; }
function queue() {
    return incidents.filter(function (i) { return i.status === "OPEN" || i.status === "ACKNOWLEDGED"; })
        .sort(function (a, b) { return rank(a) - rank(b); });
}
var target = queue().find(function (i) { return action === "resolve" || i.status === "OPEN"; });
if (target && action === "acknowledge") {
    target.status = "ACKNOWLEDGED";
    target.acknowledgedAt = Date.now();
} else if (target) {
    target.status = "RESOLVED";
    target.resolvedAt = Date.now();
    target.resolutionNotes = "Resolved via dashboard.";
}
global.set("incidents", incidents);

var active = queue();
msg.payload = active;
msg.topic = "active_queue";
var mgmtMsg = { payload: active[0] || { status: "RESOLVED" } };

var trigMsg = { payload: { eventType: "SYSTEM_TRIGGER" }, topic: "passthrough" };
return [msg, mgmtMsg, trigMsg]; // the trigger refreshes health score and LED
