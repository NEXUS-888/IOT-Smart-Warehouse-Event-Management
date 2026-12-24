// Worker permission toggle and removal (Node-RED dashboard)
var request = msg.payload || {};
var whitelist = global.get("bleWhitelist") || [];
var worker = whitelist.find(function (w) {
    return request.workerId ? w.workerId === request.workerId : request.mac && w.mac === request.mac;
});
if (worker && request.action === "toggle_shelf_access") {
    var shelf = request.shelf || "SHELF_2";
    var shelves = worker.allowedShelves || ["SHELF_1", "SHELF_2"];
    var had = shelves.indexOf(shelf) !== -1;
    worker.allowedShelves = had ? shelves.filter(function (s) { return s !== shelf; }) : shelves.concat([shelf]);
    node.status({ fill: had ? "yellow" : "green", shape: "dot", text: (had ? "Revoked " : "Granted ") + shelf + " for " + worker.workerId });
} else if (worker && request.action === "remove") {
    whitelist = whitelist.filter(function (w) { return w !== worker; });
    node.status({ fill: "red", shape: "ring", text: "Removed " + worker.workerId });
}
global.set("bleWhitelist", whitelist);
msg.payload = JSON.parse(JSON.stringify(whitelist));
return msg;
