// GET /api/incidents
const incidents = global.get("incidents") || [];
msg.payload = { active: incidents.filter((i) => i.status !== "RESOLVED"), total: incidents.length, all: incidents };
return msg;
