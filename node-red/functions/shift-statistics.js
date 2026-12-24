// Shift Statistics: counts per worker and shelf, for every decision about a movement
const d = msg.decision;
if (!d) return null;
const authorized = d.result === "AUTHORIZED_PICK";

// Time between the badge arriving and the stock moving
const badge = global.get("bleState") || {};
const known = d.worker && badge.workerId === d.worker && badge.firstSeen;
const dwell = known ? Math.min(300, Math.max(1, Math.round((d.occurredAt - badge.firstSeen) / 1000))) : null;
function addDwell(s) {
    if (dwell === null) return;
    s.totalDwellSec = (s.totalDwellSec || 0) + dwell;
    s.dwellSamples = (s.dwellSamples || 0) + 1;
    s.avgDwellSec = Math.round(s.totalDwellSec / s.dwellSamples);
}

const shelves = global.get("shelfStats") || {};
["SHELF_1", "SHELF_2"].forEach((k) => {
    shelves[k] = shelves[k] || { totalMovements: 0, authorizedPicks: 0, totalDwellSec: 0, avgDwellSec: 0 };
});
shelves[d.shelf].totalMovements++;
if (authorized) shelves[d.shelf].authorizedPicks++;
addDwell(shelves[d.shelf]);
global.set("shelfStats", shelves);

if (d.worker && d.mode === "NORMAL") {
    const workers = global.get("workerStats") || {};
    const w = workers[d.worker] = workers[d.worker] || { authorizedPicks: 0, unplannedMovements: 0, personnelMismatches: 0, totalDwellSec: 0, avgDwellSec: 0 };
    if (authorized) w.authorizedPicks++;
    else if (d.result === "TASK_PERSONNEL_MISMATCH") w.personnelMismatches++;
    else w.unplannedMovements++;
    addDwell(w);
    w.accuracyPct = Math.round(100 * w.authorizedPicks / (w.authorizedPicks + w.unplannedMovements + w.personnelMismatches));
    w.rating = w.accuracyPct >= 90 ? "HIGH" : w.accuracyPct >= 70 ? "MEDIUM" : "NEEDS_RETRAINING";
    global.set("workerStats", workers);
}
return null;
