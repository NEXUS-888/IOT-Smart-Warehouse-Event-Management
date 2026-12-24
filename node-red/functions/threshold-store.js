// Threshold Store: saves a climate limit, then classifies the current reading again
const LIMITS = {
    twarn: ["tempWarningLimit", "temperature", "tempValue"], tcrit: ["tempCriticalLimit", "temperature", "tempValue"],
    hwarn: ["humWarningLimit", "humidity", "humValue"], hcrit: ["humCriticalLimit", "humidity", "humValue"]
};
const target = LIMITS[msg.topic];
const value = parseFloat(msg.payload);
if (!target || !isFinite(value)) return null;
global.set(target[0], value);
node.status({ text: msg.topic + ": " + value });
const current = global.get(target[2]);
return current == null ? null : { payload: current, topic: "recalculate", sensor: target[1] };
