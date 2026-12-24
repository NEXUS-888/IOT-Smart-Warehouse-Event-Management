// BLE Simulator Store (Manual Override)
// Tags state with source=SIMULATOR so real hardware can coexist
var isActive = msg.payload;
var worker = global.get("simWorker") || "W-104";
var existingBle = global.get("bleState") || {};
if (isActive) {
    var firstSeen = (existingBle.workerId === worker && existingBle.firstSeen) ? existingBle.firstSeen : Date.now();
    global.set("bleState", {
        active: true,
        workerId: worker,
        rssi: -45,
        firstSeen: firstSeen,
        lastSeen: Date.now(),
        source: "SIMULATOR"
    });
    node.status({fill:"green",shape:"dot",text:worker + " NEARBY (Simulated)"});
} else {
    global.set("bleState", { active: false, workerId: null, rssi: -100, firstSeen: 0, lastSeen: 0, source: "SIMULATOR" });
    node.status({fill:"red",shape:"ring",text:"No worker nearby (Simulated)"});
}
return msg;
