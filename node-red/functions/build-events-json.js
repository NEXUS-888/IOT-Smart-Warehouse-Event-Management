// GET /api/events
const events = global.get("eventLog") || [];
msg.payload = { events: events, count: events.length };
return msg;
