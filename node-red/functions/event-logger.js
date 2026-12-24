// Centralized Event Logger
// Stores all events in chronological order (newest first)
// Timeline is NEVER severity-sorted, only chronological
var event = msg.payload;
if (!event || !event.eventId) return null;
var log = global.get("eventLog") || [];
log.unshift({
    time: new Date(event.timestamp).toLocaleTimeString(),
    date: new Date(event.timestamp).toLocaleDateString(),
    timestamp: event.timestamp,
    eventId: event.eventId,
    eventType: event.eventType,
    source: event.source,
    severity: event.severity,
    data: event.data
});
log = log.slice(0, 100);
log.sort(function(a, b) {
    var numA = parseInt((a.eventId || "").replace(/\D/g, "") || 0, 10);
    var numB = parseInt((b.eventId || "").replace(/\D/g, "") || 0, 10);
    return numB - numA;
});
global.set("eventLog", log);
msg.payload = log;
msg.topic = "timeline";
return msg;
