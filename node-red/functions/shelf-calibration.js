// Shelf Calibration: stores the current distance as the "full" or "empty" level,
// then classifies the shelf again
var m = /^s([12])_(full|empty)$/.exec(msg.topic || "");
if (!m) return null;
var key = "shelf" + m[1];
var current = global.get(key + "Value");
if (current == null) {
    node.status({ fill: "red", shape: "ring", text: "Shelf " + m[1] + " has not reported yet" });
    return null;
}
var min = m[2] === "full" ? current : (global.get(key + "MinDepth") == null ? 5 : global.get(key + "MinDepth"));
var max = m[2] === "empty" ? current : (global.get(key + "MaxDepth") == null ? 30 : global.get(key + "MaxDepth"));
if (max <= min) {
    node.status({ fill: "red", shape: "ring", text: "Rejected: empty (" + max + ") must exceed full (" + min + ")" });
    return null;
}
global.set(key + "MinDepth", min);
global.set(key + "MaxDepth", max);
node.status({ fill: "green", shape: "dot", text: msg.topic + " = " + current + " cm" });
return { payload: current, topic: "recalculate", sensor: key };
