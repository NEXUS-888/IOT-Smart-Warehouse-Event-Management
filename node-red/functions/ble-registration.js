// BLE Worker Registration Handler
function sameMac(a, b) { return String(a || "").toUpperCase() === String(b || "").toUpperCase(); }
var action = "";
var mac = "";
if (msg.payload && typeof msg.payload === "object" && msg.payload.action) {
    action = msg.payload.action;
    mac = msg.payload.mac || "";
} else if (msg.payload === "register" || msg.topic === "ble_register") {
    action = "register";
}

var whitelist = global.get("bleWhitelist") || [];

if (action === "select") {
    global.set("selectedBleMac", mac);
    node.status({fill: "blue", shape: "dot", text: "Selected: " + mac});
    return null;
}

if (action === "register") {
    mac = String(global.get("selectedBleMac") || "").toUpperCase();
    var workerId = String(global.get("bleRegWorker") || ("W-" + (100 + whitelist.length + 1))).trim();
    var customName = String(global.get("bleRegName") || "").slice(0, 40);
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(workerId)) {
        node.status({ fill: "red", shape: "ring", text: "Worker ID may only contain letters, digits, - and _" });
        return null;
    }
    
    // Auto-detect nearby BLE tag if none manually selected
    if (!mac) {
        var detected = global.get("detectedDevices") || [];
        var unreg = detected.filter(function(d) {
            return (Date.now() - (d.lastSeen || 0)) <= 30000 && !whitelist.some(function(w) { return sameMac(w.mac, d.mac); });
        });
        if (unreg.length > 0) {
            unreg.sort(function(a, b) { return (b.rssi || -100) - (a.rssi || -100); });
            mac = unreg[0].mac;
        } else {
            // Generate unique virtual MAC for the worker ID
            var cleanId = String(workerId).replace(/[^A-Za-z0-9]/g, "").toUpperCase();
            mac = "TAG:" + (cleanId.length >= 4 ? cleanId : ("W" + cleanId.padStart(3, "0")));
        }
    }

    var role = (workerId === "W-105" || customName.toLowerCase().indexOf("junior") !== -1) ? "JUNIOR" : 
               (workerId === "W-101" || customName.toLowerCase().indexOf("manager") !== -1) ? "ADMIN" : "OPERATOR";
    
    var allowedShelves = (role === "JUNIOR") ? ["SHELF_1"] : ["SHELF_1", "SHELF_2"];

    // Update existing or add new worker
    whitelist = whitelist.filter(function(w) { return !sameMac(w.mac, mac) && w.workerId !== workerId; });
    whitelist.push({
        mac: mac,
        workerId: workerId,
        customName: customName || ("Worker " + workerId),
        role: role,
        allowedShelves: allowedShelves,
        registeredAt: Date.now()
    });

    global.set("bleWhitelist", whitelist);
    global.set("selectedBleMac", null);
    node.status({fill: "green", shape: "dot", text: "Registered: " + workerId + " (" + (customName || mac) + ")"});
}

// Clone whitelist and output to template
msg.payload = JSON.parse(JSON.stringify(whitelist));
msg.topic = "ble_whitelist";
return msg;
