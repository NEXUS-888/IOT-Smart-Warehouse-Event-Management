// BLE Receiver
// Matches scanned devices against the registered workers. Keeps a 15 s rolling list of
// nearby devices (detectedDevices) and the strongest registered worker (bleState).
// msg.scanStartedAt tells the Evidence Window whether the scan began after a stock movement.
var WINDOW_MS = 15000;
var data;
try { data = typeof msg.payload === "string" ? JSON.parse(msg.payload) : msg.payload; }
catch (e) { node.warn("Invalid BLE JSON: " + e.message); return null; }
if (!data || typeof data !== "object") return null;

// The broker is public, so accept well-formed entries only
var devices = (Array.isArray(data.devices) ? data.devices : (data.mac ? [data] : [])).filter(function (d) {
    return d && typeof d.mac === "string" && /^[0-9A-Z:_-]{2,32}$/i.test(d.mac);
}).slice(0, 50).map(function (d) {
    var rssi = Number(d.rssi);
    return { mac: d.mac.toUpperCase(), name: typeof d.name === "string" ? d.name.slice(0, 40) : "", rssi: isFinite(rssi) && rssi < 0 ? rssi : -100 };
});
var whitelist = global.get("bleWhitelist") || [];
var now = Date.now();
var seenAt = global.get("sensorSeen") || {};
seenAt.ble = now;
global.set("sensorSeen", seenAt);
var scanSeconds = Number(data.scanTime);
msg.scanStartedAt = now - (scanSeconds >= 0 && scanSeconds <= 30 ? scanSeconds : 3) * 1000;

function registeredWorker(mac) {
    return whitelist.find(function (w) { return (w.mac || "").toUpperCase() === mac; });
}
function describe(mac, name) {
    if (name && name !== "Unknown") return name;
    var firstByte = parseInt(mac.slice(0, 2), 16);
    if (isNaN(firstByte)) return "Unknown device";
    if ((firstByte & 0x02) !== 0) return "Private phone/watch"; // locally administered = randomised address
    var ouis = { "30:B6:84": "Espressif ESP32", "30:92:95": "Apple device", "28:04:24": "Motorola device", "30:B6:4F": "Samsung device", "98:D6:F7": "Samsung device" };
    return ouis[mac.slice(0, 8)] || "Unknown brand";
}

var seen = global.get("rawDetectedDevices") || {};
devices.forEach(function (d) { seen[d.mac] = { mac: d.mac, name: describe(d.mac, d.name), rssi: d.rssi, lastSeen: now }; });
var detected = [];
Object.keys(seen).forEach(function (mac) {
    var d = seen[mac];
    if (now - d.lastSeen >= WINDOW_MS) { delete seen[mac]; return; }
    var worker = registeredWorker(mac);
    d.registered = !!worker;
    d.workerId = worker ? worker.workerId : null;
    if (worker && worker.customName) d.name = worker.customName;
    detected.push(d);
});
global.set("rawDetectedDevices", seen);
global.set("detectedDevices", detected);

var best = null;
devices.forEach(function (d) {
    var worker = registeredWorker(d.mac);
    if (worker && (!best || d.rssi > best.rssi)) best = { rssi: d.rssi, workerId: worker.workerId };
});
var bleState = global.get("bleState") || {};
if (best) {
    // Exponential smoothing keeps the displayed signal strength steady
    var rolling = global.get("rollingRssi") || {};
    var smooth = Math.round(rolling[best.workerId] === undefined ? best.rssi : 0.4 * best.rssi + 0.6 * rolling[best.workerId]);
    rolling[best.workerId] = smooth;
    global.set("rollingRssi", rolling);
    var sameVisit = bleState.workerId === best.workerId && bleState.firstSeen && now - (bleState.lastSeen || 0) <= WINDOW_MS;
    global.set("bleState", {
        active: true, workerId: best.workerId, rssi: smooth, lastSeen: now,
        firstSeen: sameVisit ? bleState.firstSeen : now, source: "HARDWARE"
    });
    node.status({ fill: "green", shape: "dot", text: best.workerId + " RSSI:" + smooth });
} else if (bleState.source !== "SIMULATOR") {
    bleState.active = false; // lastSeen is kept: presence expires after the window
    global.set("bleState", bleState);
    node.status({ fill: "grey", shape: "ring", text: "No registered worker in range" });
}

msg.payload = detected;
msg.topic = "ble_detected";
msg.selectedMac = global.get("selectedBleMac");
return msg;
