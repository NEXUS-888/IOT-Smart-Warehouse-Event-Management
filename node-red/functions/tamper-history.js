// Movement History: keeps the last 20 stock movements for the audit table.
// Receives the event log (newest first) whenever an event is added.
var event = Array.isArray(msg.payload) ? msg.payload[0] : msg.payload;
var MOVEMENTS = ["INVENTORY_DECREASE", "INVENTORY_INCREASE", "AUTHORIZED_PICK", "MAINTENANCE_MOVEMENT"];
if (!event || MOVEMENTS.indexOf(event.eventType) === -1) return null;
var d = event.data || {};
var known = d.previousDistance != null && d.currentDistance != null;
var names = global.get("shelfConfig") || {};
var history = global.get("tamperHistory") || [];
history.unshift({
    time: event.time,
    shelf: { SHELF_1: names.s1Id || "Shelf 1", SHELF_2: names.s2Id || "Shelf 2" }[event.source] || event.source,
    previous: known ? d.previousDistance : null,
    current: known ? d.currentDistance : null,
    delta: known ? Math.round((d.currentDistance - d.previousDistance) * 100) / 100 : null,
    eventType: event.eventType,
    status: d.magnitude || event.eventType,
    severity: event.severity || "INFO"
});
global.set("tamperHistory", history.slice(0, 20));
msg.payload = history.slice(0, 20);
return msg;
