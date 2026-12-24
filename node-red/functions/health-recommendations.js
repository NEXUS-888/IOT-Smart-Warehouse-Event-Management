// Warehouse Health Score Calculator
// Reads current states from global context
// Computes health, recommendations, and active alerts summary
var tempState = global.get("tempState") || "SAFE";
var humState = global.get("humState") || "SAFE";
var shelf1State = global.get("shelf1State") || "FULL";
var shelf2State = global.get("shelf2State") || "FULL";
var sc = global.get("shelfConfig") || { s1Id: "Shelf 1", s2Id: "Shelf 2" };
var tempValue = global.get("tempValue");
var humValue = global.get("humValue");
var shelf1Pct = global.get("shelf1Pct") == null ? 100 : global.get("shelf1Pct"); // 0 is a real value: empty
var shelf2Pct = global.get("shelf2Pct") == null ? 100 : global.get("shelf2Pct");
var shelf1Value = global.get("shelf1Value");
var shelf2Value = global.get("shelf2Value");
var incidents = global.get("incidents") || [];
var activeIncs = incidents.filter(function(i) { return i.status === "OPEN" || i.status === "ACKNOWLEDGED"; });

// Health Score computation
var health = 100;
var deductions = [];
if (tempState === "CRITICAL") { health -= 20; deductions.push("Temperature Critical: -20"); }
else if (tempState === "WARNING") { health -= 10; deductions.push("Temperature Warning: -10"); }
if (humState === "CRITICAL") { health -= 20; deductions.push("Humidity Critical: -20"); }
else if (humState === "WARNING") { health -= 10; deductions.push("Humidity Warning: -10"); }
if (shelf1State === "EMPTY") { health -= 10; deductions.push("Shelf 1 Empty: -10"); }
else if (shelf1State === "LOW") { health -= 5; deductions.push("Shelf 1 Low Stock: -5"); }
if (shelf2State === "EMPTY") { health -= 10; deductions.push("Shelf 2 Empty: -10"); }
else if (shelf2State === "LOW") { health -= 5; deductions.push("Shelf 2 Low Stock: -5"); }
// Sensors that do not report. A silent node is one problem, not five.
var offline = (global.get("sensorHealth") || []).filter(function (s) { return s.status === "OFFLINE"; });
if (global.get("nodeSilent")) {
    health -= 40;
    deductions.push("Sensor node offline: -40");
} else {
    offline.forEach(function (s) {
        health -= 15;
        deductions.push(s.sensor + " Offline: -15");
    });
}
// Active critical incidents
var critCount = activeIncs.filter(function(i) { return i.severity === "CRITICAL"; }).length;
if (critCount > 0) { health -= critCount * 15; deductions.push("Critical Incidents (" + critCount + "): -" + (critCount * 15)); }
health = Math.max(0, health);

var healthRating, healthColor;
if (health >= 80) { healthRating = "Excellent"; healthColor = "#4CAF50"; }
else if (health >= 50) { healthRating = "Warning"; healthColor = "#FF9800"; }
else { healthRating = "Critical"; healthColor = "#F44336"; }
global.set("healthScore", health);
global.set("healthRating", healthRating);
global.set("healthDeductions", deductions);

// Recommendations
var recommendations = [];
if (tempState === "CRITICAL") recommendations.push({ action: "Check Cooling System Immediately", priority: "CRITICAL", icon: "❄️" });
if (tempState === "WARNING") recommendations.push({ action: "Monitor Temperature Trends", priority: "MEDIUM", icon: "🌡️" });
if (humState === "CRITICAL") recommendations.push({ action: "Inspect Ventilation System", priority: "CRITICAL", icon: "💨" });
if (humState === "WARNING") recommendations.push({ action: "Check Dehumidifiers", priority: "MEDIUM", icon: "💧" });
if (shelf1State === "EMPTY") recommendations.push({ action: "Restock Shelf 1 Immediately", priority: "HIGH", icon: "📦" });
if (shelf2State === "EMPTY") recommendations.push({ action: "Restock Shelf 2 Immediately", priority: "HIGH", icon: "📦" });
if (shelf1State === "LOW") recommendations.push({ action: "Plan Shelf 1 Restocking", priority: "LOW", icon: "📋" });
if (shelf2State === "LOW") recommendations.push({ action: "Plan Shelf 2 Restocking", priority: "LOW", icon: "📋" });
activeIncs.forEach(function(i) {
    if (i.recommendation) recommendations.push({ action: i.recommendation, priority: i.severity, icon: "⚠️" });
});
if (recommendations.length === 0) recommendations.push({ action: "All Systems Normal", priority: "INFO", icon: "✅" });
var RANK = { CRITICAL: 0, HIGH: 1, WARNING: 2, MEDIUM: 2, LOW: 3, INFO: 4 };
function rank(s) { return RANK[s] === undefined ? 4 : RANK[s]; }
recommendations.sort(function(a,b) { return rank(a.priority) - rank(b.priority); });

// Active Incident Queue (severity sorted, OPEN and ACKNOWLEDGED only)
activeIncs.sort(function(a,b) { return rank(a.severity) - rank(b.severity); });

// Build output messages
var healthMsg = { payload: { score: health, rating: healthRating, color: healthColor, deductions: deductions,
    tempState: tempState, humState: humState, shelf1State: shelf1State, shelf2State: shelf2State,
    tempValue: tempValue, humValue: humValue, shelf1Pct: shelf1Pct, shelf2Pct: shelf2Pct,
    shelf1Value: shelf1Value, shelf2Value: shelf2Value, activeIncidents: activeIncs.length
}, topic: "health" };
var recommendMsg = { payload: recommendations, topic: "recommendations" };
var activeQMsg = { payload: activeIncs, topic: "active_queue" };
var alertMsg = { payload: { tempState: tempState, tempValue: tempValue, humState: humState, humValue: humValue,
    shelf1State: shelf1State, shelf1Pct: shelf1Pct, shelf1Value: shelf1Value, s1Id: sc.s1Id,
    shelf2State: shelf2State, shelf2Pct: shelf2Pct, shelf2Value: shelf2Value, s2Id: sc.s2Id,
    healthScore: health, healthRating: healthRating, healthColor: healthColor
}, topic: "alerts" };

// Send all on output 1 sequentially
return [[healthMsg, recommendMsg, activeQMsg, alertMsg]];
