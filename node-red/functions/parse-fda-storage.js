// OpenFDA Parser: reads the storage temperature from a drug label.
// Outputs: 1 warning limit, 2 critical limit, 3 notification
var results = msg.payload && msg.payload.results;
if (!results || !results.length) return [null, null, { payload: "OpenFDA: drug not found or no storage information." }];
var text = [].concat(results[0].storage_and_handling || []).join(" ").replace(/[º˚]/g, "°").replace(/[–—]/g, "-");

var UNIT = "\\s*(?:°|degrees?)?\\s*(C|F)(?:elsius|ahrenheit)?\\b";
function limits(pattern) {
    var re = new RegExp(pattern, "gi"), m, found = [];
    while ((m = re.exec(text))) found.push({ value: parseFloat(m[1]), unit: m[2].toUpperCase() });
    return found;
}
// "20° to 25°C", "36°F to 46°F", "between 15 and 30 degrees C"; otherwise "below 30°C"
var found = limits("\\d+(?:\\.\\d+)?\\s*(?:°|degrees?)?\\s*[CF]?\\s*(?:to|-|and)\\s*(\\d+(?:\\.\\d+)?)" + UNIT);
if (!found.length) found = limits("(?:at|below|under|exceed(?:ing)?|above|up to)\\s*(\\d+(?:\\.\\d+)?)" + UNIT);
var best = found.find(function (f) { return f.unit === "C"; }) || found[0];
if (!best) return [null, null, { payload: "OpenFDA: the label does not state a storage temperature." }];

var warn = best.unit === "C" ? best.value : Math.round((best.value - 32) * 5 / 9);
return [
    { payload: warn, topic: "twarn" },
    { payload: warn + 2, topic: "tcrit" },
    { payload: "OpenFDA: warning at " + warn + "°C, critical at " + (warn + 2) + "°C" }
];
