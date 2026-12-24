// Output Router: sends each result of the decision tab to its widget on the Node-RED dashboard.
// Outputs: health, recommendations, active queue, alerts, timeline, incident card
const PORTS = { health: 0, recommendations: 1, active_queue: 2, alerts: 3, timeline: 4 };
const out = [null, null, null, null, null, null];
if (PORTS[msg.topic] !== undefined) out[PORTS[msg.topic]] = msg;
// The management card always shows the head of the queue, which is what its buttons act on
if (msg.topic === "active_queue") out[5] = { payload: (msg.payload || [])[0] || { status: "RESOLVED" } };
return out;
