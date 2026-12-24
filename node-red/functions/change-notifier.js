// Change Notifier
// Tells open dashboards that something happened, so they do not have to wait for their next poll.
// The signal is only a number. The data itself still has to be fetched through the API Gate.
if (msg.topic !== "health") return null;
const at = (key) => (global.get(key) || {}).at;
const picture = JSON.stringify([
    global.get("eventCounter"), global.get("incidentCounter"), global.get("taskCounter"), global.get("operatingMode"),
    at("lastDecision"), (global.get("pendingMovements") || []).length, (global.get("activePicks") || []).length,
    (global.get("incidents") || []).map((i) => i.status[0]).join(""),
    (global.get("bleWhitelist") || []).map((w) => w.workerId + (w.allowedShelves || []).length).join(),
    at("alertDelivery"), (global.get("alertDelivery") || {}).state, (global.get("alertRecipients") || []).length
]);
if (picture === global.get("lastPicture")) return null;
global.set("lastPicture", picture);
const number = (global.get("changeNumber") || 0) + 1;
global.set("changeNumber", number);
return { payload: String(number) };
