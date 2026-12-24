// Operating Mode Store
if (["NORMAL", "MAINTENANCE", "LOCKDOWN"].indexOf(msg.payload) === -1) return null;
global.set("operatingMode", msg.payload);
node.status({ fill: msg.payload === "LOCKDOWN" ? "red" : msg.payload === "MAINTENANCE" ? "yellow" : "green", shape: "dot", text: msg.payload });
return { payload: { eventType: "SYSTEM_TRIGGER" }, topic: "passthrough" };
