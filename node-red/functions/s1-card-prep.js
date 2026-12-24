// S1 Card Prep: display values only. The classifier in Tab 2 owns the shelf state.
var sc = global.get("shelfConfig") || {};
var dist = Number(msg.payload);
var min = global.get("shelf1MinDepth") == null ? 5 : global.get("shelf1MinDepth");
var max = global.get("shelf1MaxDepth") == null ? 30 : global.get("shelf1MaxDepth");
var range = max - min > 0 ? max - min : 25;
var pct = Math.max(0, Math.min(100, Math.round((1 - (dist - min) / range) * 100)));
if (dist <= min + 1 || pct >= 95) pct = 100;
else if (dist >= max - 1 || pct <= 5) pct = 0;
msg.payload = {
    distance: Math.round(dist * 100) / 100,
    pct: pct,
    state: pct >= 80 ? "FULL" : pct >= 20 ? "LOW" : "EMPTY",
    color: pct >= 80 ? "#4CAF50" : pct >= 20 ? "#FF9800" : "#F44336",
    barWidth: pct + "%",
    shelfId: sc.s1Id || "Shelf 1",
    drugName: sc.s1Drug || ""
};
return msg;
