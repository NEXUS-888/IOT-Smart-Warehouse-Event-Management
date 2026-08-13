// ============================================================
// PHARMA VAULT — MISSION CONTROL APP.JS v2.0
// ============================================================

const API_BASE = window.WAREHOUSE_API_BASE || 'http://127.0.0.1:1880';
const API_KEY = window.WAREHOUSE_API_KEY || '';
const REFRESH_INTERVAL = 3000;
const MAX_CHART_POINTS = 20;

let isConnected = false;
let lastData = null;
let refreshController = null;

// Chart.js Instances
let envChart = null;
let inventoryChart = null;
const chartHistory = {
    labels: [],
    temp: [],
    hum: [],
    shelf1: [],
    shelf2: []
};

// ============================================================
// DATA FETCHING & API ACTION POSTING
// ============================================================
async function fetchDashboard() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(`${API_BASE}/api/dashboard`, {
            headers: API_KEY ? { 'x-api-key': API_KEY } : {},
            signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        isConnected = true;
        lastData = data;
        window.lastDashboardData = data;
        updateConnectionStatus(true);
        document.body.classList.remove('data-stale');
        try {
            updateUI(data);
        } catch (uiErr) {
            console.error('Error rendering UI components:', uiErr);
        }
    } catch (err) {
        if (err.name === 'AbortError') console.warn('Fetch request timed out (6s)');
        else console.error('Fetch error:', err);
        isConnected = false;
        updateConnectionStatus(false);
        document.body.classList.add('data-stale');
    }
}

async function postAction(payload) {
    const bodyStr = JSON.stringify(payload);
    try {
        // Use text/plain to bypass strict browser preflight OPTIONS blocks across origins
        const res = await fetch(`${API_BASE}/api/action`, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/plain;charset=UTF-8'
            },
            body: bodyStr
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const result = await res.json();
        if (result.success) {
            showToast(result.message || 'Action executed successfully!', 'success');
            fetchDashboard(); // Immediate refresh
            return true;
        } else {
            showToast(result.error || 'Action failed.', 'danger');
            return false;
        }
    } catch (err) {
        // Secondary attempt using application/json
        try {
            const res2 = await fetch(`${API_BASE}/api/action`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: bodyStr
            });
            const result2 = await res2.json();
            if (result2.success) {
                showToast(result2.message || 'Action executed successfully!', 'success');
                fetchDashboard();
                return true;
            } else {
                showToast(result2.error || 'Action failed.', 'danger');
                return false;
            }
        } catch (err2) {
            console.error('Action error:', err2);
            showToast('Failed to reach Node-RED server.', 'danger');
            return false;
        }
    }
}

// ============================================================
// UI UPDATE — MASTER DISPATCHER
// ============================================================
function updateUI(data) {
    if (!data) return;
    updateHeader(data);
    updateActiveTaskBanner(data.activePick, data.activePicks);
    updateHealthRing(data.health);
    updateEnvironment(data.environment);
    updateInventory(data.inventory);
    updateIncidents(data.incidents);
    updateSensorHealth(data.sensorHealth);
    updateEventTimeline(data.eventLog);
    updateTamperLog(data.tamperHistory);
    updateBLE(data.bleWhitelist, data.detectedDevices, data.shelfConfig);
    updateAnalytics(data.workerStats, data.shelfStats, data.shelfConfig);
    updatePotencyAndPOs(data);
    updateCharts(data);

    // Trigger siren if critical incident exists
    const hasCrit = (data.incidents || []).some(i => (i.status === 'OPEN' || i.status === 'ACKNOWLEDGED') && i.severity === 'CRITICAL');
    if (hasCrit) playAlarmSiren();
}

// ============================================================
// UI SECTIONS & COMPONENT RENDERERS
// ============================================================
function updateHeader(data) {
    const modeBadge = document.getElementById('mode-badge');
    const modeText = document.getElementById('mode-text');
    const lastUpdate = document.getElementById('last-update');

    const mode = (data.operatingMode || 'NORMAL').toUpperCase();
    if (modeBadge && modeText) {
        modeText.textContent = mode;
        modeBadge.className = `mode-badge ${mode.toLowerCase()}`;
    }

    if (lastUpdate) {
        const ts = data.timestamp ? new Date(data.timestamp) : new Date();
        lastUpdate.textContent = `Updated ${ts.toLocaleTimeString()}`;
    }
}

function updateActiveTaskBanner(activePick, activePicks) {
    const banner = document.getElementById('active-task-banner');
    const taskList = document.getElementById('task-banner-list');
    const taskBadgeCount = document.getElementById('task-badge-count');
    if (!banner) return;

    let picks = activePicks;
    if (!picks || !Array.isArray(picks) || picks.length === 0) {
        picks = (activePick && activePick.workerId) ? [activePick] : [];
    }

    if (picks.length > 0) {
        banner.style.display = 'flex';
        if (taskBadgeCount) taskBadgeCount.textContent = `ACTIVE PICK QUEUE (${picks.length})`;
        if (taskList) {
            taskList.innerHTML = picks.map(p => `
                <div class="active-task-pill">
                    <span>👷 <strong>${escapeHtml(p.workerId || 'Worker')}</strong> → 📦 <strong>${escapeHtml(p.targetShelf || p.shelfId)}</strong> (${p.expectedCount || 1}x)</span>
                    <span class="pill-del" onclick="postAction({ action: 'clear_pick', taskId: '${p.taskId}' })" title="Complete / Cancel this task">✕</span>
                </div>
            `).join('');
        }
    } else {
        banner.style.display = 'none';
    }
}

function updateHealthRing(health) {
    const scoreEl = document.getElementById('health-score');
    const ratingEl = document.getElementById('health-rating');
    const ringCircle = document.getElementById('health-ring-circle');
    const badgeEl = document.getElementById('health-badge');

    if (!health) return;
    const score = Math.max(0, Math.min(100, health.score ?? 100));
    const rating = health.rating || 'Good';

    if (scoreEl) scoreEl.textContent = score;
    if (ratingEl) ratingEl.textContent = rating;
    if (badgeEl) badgeEl.textContent = `${score}/100`;

    if (ringCircle) {
        const circumference = 2 * Math.PI * 80;
        const offset = circumference * (1 - score / 100);
        ringCircle.style.strokeDasharray = `${circumference}`;
        ringCircle.style.strokeDashoffset = `${offset}`;

        let color = '#10b981';
        if (score < 50) color = '#ef4444';
        else if (score < 80) color = '#f59e0b';
        ringCircle.setAttribute('stroke', color);
    }
}

function updateEnvironment(env) {
    if (!env) return;

    if (env.temperature) {
        const val = env.temperature.value != null ? env.temperature.value : 0;
        const state = env.temperature.state || 'SAFE';
        const valEl = document.getElementById('temp-value');
        const stateEl = document.getElementById('temp-state');
        const ringCircle = document.getElementById('temp-ring-circle');

        if (valEl) valEl.textContent = `${val.toFixed(1)}°C`;
        if (stateEl) {
            stateEl.textContent = state;
            stateEl.className = `env-status-badge ${state.toLowerCase()}`;
        }
        if (ringCircle) {
            const circumference = 2 * Math.PI * 38;
            const pct = Math.min(100, Math.max(0, (val / 50) * 100));
            ringCircle.style.strokeDashoffset = `${circumference * (1 - pct / 100)}`;
            let color = '#10b981';
            if (state === 'CRITICAL') color = '#ef4444';
            else if (state === 'WARNING') color = '#f59e0b';
            ringCircle.setAttribute('stroke', color);
        }
    }

    if (env.humidity) {
        const val = env.humidity.value != null ? env.humidity.value : 0;
        const state = env.humidity.state || 'SAFE';
        const valEl = document.getElementById('hum-value');
        const stateEl = document.getElementById('hum-state');
        const ringCircle = document.getElementById('hum-ring-circle');

        if (valEl) valEl.textContent = `${Math.round(val)}%`;
        if (stateEl) {
            stateEl.textContent = state;
            stateEl.className = `env-status-badge ${state.toLowerCase()}`;
        }
        if (ringCircle) {
            const circumference = 2 * Math.PI * 38;
            ringCircle.style.strokeDashoffset = `${circumference * (1 - val / 100)}`;
            let color = '#38bdf8';
            if (state === 'CRITICAL') color = '#ef4444';
            else if (state === 'WARNING') color = '#f59e0b';
            ringCircle.setAttribute('stroke', color);
        }
    }
}

function updateInventory(inv) {
    if (!inv) return;

    ['shelf1', 'shelf2'].forEach((shelfKey, idx) => {
        const data = inv[shelfKey];
        if (!data) return;
        const prefix = `shelf${idx + 1}`;
        const pct = data.pct != null ? data.pct : 100;
        const dist = data.distance != null ? data.distance : 0;
        const state = data.state || 'FULL';

        const fillEl = document.getElementById(`${prefix}-fill`);
        const pctEl = document.getElementById(`${prefix}-pct`);
        const distEl = document.getElementById(`${prefix}-distance`);
        const stateEl = document.getElementById(`${prefix}-state`);

        if (fillEl) {
            fillEl.style.height = `${pct}%`;
            fillEl.className = `shelf-fill ${state.toLowerCase()}`;
        }
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (distEl) distEl.textContent = `${dist} cm`;
        if (stateEl) {
            stateEl.textContent = state;
            stateEl.className = `status-badge ${state.toLowerCase()}`;
        }
    });
}

function updateIncidents(incidents) {
    const listEl = document.getElementById('incidents-list');
    const countEl = document.getElementById('incidents-count');
    if (!listEl) return;

    const activeList = (incidents || []).filter(i => i.status === 'OPEN' || i.status === 'ACKNOWLEDGED');
    if (countEl) countEl.textContent = activeList.length;

    if (activeList.length === 0) {
        listEl.innerHTML = `
            <div class="empty-state">
                <div class="empty-text">No active incidents. Systems secure.</div>
            </div>`;
        return;
    }

    listEl.innerHTML = activeList.map(inc => {
        const severity = (inc.severity || 'HIGH').toLowerCase();
        const timeAgo = formatRelativeTime(inc.openedAt || inc.timestamp);
        return `
            <div class="incident-item ${severity}">
                <div class="incident-item-header">
                    <span class="severity-badge ${severity}">${inc.severity || 'HIGH'}</span>
                    <span class="incident-id">${inc.id}</span>
                    <span class="incident-time">${timeAgo}</span>
                </div>
                <div class="incident-title">${inc.type ? inc.type.replace(/_/g, ' ') : 'SECURITY ANOMALY'}</div>
                <div class="incident-details">${inc.details || inc.recommendation || ''}</div>
                <div class="incident-actions">
                    ${inc.status === 'OPEN' ? `
                        <button class="btn btn-sm btn-action" onclick="postAction({ action: 'acknowledge_incident', incidentId: '${inc.id}' })">
                            👁️ Acknowledge
                        </button>
                    ` : '<span class="status-badge warning">ACKNOWLEDGED</span>'}
                    <button class="btn btn-sm btn-success" onclick="postAction({ action: 'resolve_incident', incidentId: '${inc.id}' })">
                        ✅ Resolve
                    </button>
                    <button class="btn btn-sm btn-ai" onclick="openAiForensicModal('${inc.id}')">
                        🤖 AI Forensic Report
                    </button>
                </div>
            </div>`;
    }).join('');
}

function updateSensorHealth(sensors) {
    const gridEl = document.getElementById('sensor-health-grid');
    if (!gridEl) return;

    const list = sensors || [
        { sensor: 'Temperature Sensor', status: 'ONLINE' },
        { sensor: 'Humidity Sensor', status: 'ONLINE' },
        { sensor: 'Shelf 1 Ultrasonic', status: 'ONLINE' },
        { sensor: 'Shelf 2 Ultrasonic', status: 'ONLINE' },
        { sensor: 'BLE Scanner Host', status: 'ONLINE' }
    ];

    gridEl.innerHTML = list.map(s => {
        const online = (s.status || 'ONLINE') === 'ONLINE';
        return `
            <div class="sensor-health-item">
                <span class="sensor-dot ${online ? 'online' : 'offline'}"></span>
                <span class="sensor-name">${s.sensor || s.name}</span>
                <span class="status-badge ${online ? 'safe' : 'critical'}">${s.status || 'ONLINE'}</span>
            </div>`;
    }).join('');
}

function updateEventTimeline(events) {
    const listEl = document.getElementById('events-list');
    const countEl = document.getElementById('events-count');
    if (!listEl) return;

    const rawList = events || [];
    if (countEl) countEl.textContent = rawList.length;

    if (rawList.length === 0) {
        listEl.innerHTML = `<div class="empty-state"><div class="empty-text">No entries in log.</div></div>`;
        return;
    }

    // Sort strictly in descending order by eventId number or timestamp so newest is ALWAYS on top
    const sortedList = [...rawList].sort((a, b) => {
        const idA = parseInt((a.eventId || '').replace('EVT-', ''), 10) || a.timestamp || 0;
        const idB = parseInt((b.eventId || '').replace('EVT-', ''), 10) || b.timestamp || 0;
        return idB - idA;
    });

    listEl.innerHTML = sortedList.map(evt => {
        const severity = (evt.severity || 'INFO').toLowerCase();
        const type = (evt.eventType || evt.type || 'EVENT').replace(/_/g, ' ');
        const time = evt.time || (evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : '--:--');
        const idBadge = evt.eventId ? `<span style="opacity: 0.85; font-family: var(--font-mono); font-size: 11px; margin-right: 6px;">[${evt.eventId}]</span>` : '';
        return `
            <div class="timeline-item ${severity}">
                <div class="timeline-meta">
                    <span class="timeline-time">${time}</span>
                    <span class="timeline-source">${evt.source || 'SYSTEM'}</span>
                </div>
                <div class="timeline-type">${idBadge}${type}</div>
            </div>`;
    }).join('');
}

function updateTamperLog(tamperHistory) {
    const bodyEl = document.getElementById('tamper-body');
    const countEl = document.getElementById('tamper-count');
    if (!bodyEl) return;

    const list = tamperHistory || [];
    if (countEl) countEl.textContent = list.length;

    if (list.length === 0) {
        bodyEl.innerHTML = `<tr><td colspan="6" class="empty-cell">No anomalies logged.</td></tr>`;
        return;
    }

    bodyEl.innerHTML = list.slice(0, 10).map(t => `
        <tr>
            <td>${t.time || 'Now'}</td>
            <td><strong>${t.shelf || t.source || 'Shelf'}</strong></td>
            <td>${t.previous != null ? t.previous + ' cm' : '—'}</td>
            <td>${t.current != null ? t.current + ' cm' : '—'}</td>
            <td>${t.delta ? (t.delta > 0 ? '+' : '') + t.delta + ' cm' : '—'}</td>
            <td><span class="status-badge ${(t.severity || 'HIGH').toLowerCase()}">${t.severity || 'HIGH'}</span></td>
        </tr>
    `).join('');
}

function updateBLE(whitelist, detectedDevices, shelfConfig) {
    const listEl = document.getElementById('ble-list');
    const countEl = document.getElementById('ble-count');
    if (!listEl) return;

    const wl = whitelist || [];
    const detected = detectedDevices || [];
    if (countEl) countEl.textContent = detected.length || wl.length;

    const sc = shelfConfig || { s1Id: 'Shelf 1', s1Drug: 'Vaccines', s2Id: 'Shelf 2', s2Drug: 'Narcotics' };
    const s1Label = `${sc.s1Id || 'Shelf 1'}: ${sc.s1Drug || 'Vaccines'}`;
    const s2Label = `${sc.s2Id || 'Shelf 2'}: ${sc.s2Drug || 'Narcotics'}`;

    if (wl.length === 0 && detected.length === 0) {
        listEl.innerHTML = `<div class="empty-state"><div class="empty-text">No active beacons...</div></div>`;
        return;
    }

    // Render registered workers with explicit multi-shelf clearances & direct toggle/revoke buttons
    let html = wl.map(w => {
        const shelves = w.allowedShelves || (w.role === 'JUNIOR' ? ['SHELF_1'] : ['SHELF_1', 'SHELF_2']);
        const hasS1 = shelves.includes('SHELF_1');
        const hasS2 = shelves.includes('SHELF_2');

        const s1Btn = hasS1
            ? `<button class="perm-toggle-btn granted" onclick="toggleShelfAccess('${w.workerId}', 'SHELF_1')" title="Click to Revoke ${escapeHtml(s1Label)} access">🟢 ${escapeHtml(s1Label)} (Granted)</button>`
            : `<button class="perm-toggle-btn denied" onclick="toggleShelfAccess('${w.workerId}', 'SHELF_1')" title="Click to Grant ${escapeHtml(s1Label)} access">🚫 ${escapeHtml(s1Label)} (Revoked)</button>`;

        const s2Btn = hasS2
            ? `<button class="perm-toggle-btn granted" onclick="toggleShelfAccess('${w.workerId}', 'SHELF_2')" title="Click to Revoke ${escapeHtml(s2Label)} access">🟢 ${escapeHtml(s2Label)} (Granted)</button>`
            : `<button class="perm-toggle-btn denied" onclick="toggleShelfAccess('${w.workerId}', 'SHELF_2')" title="Click to Grant ${escapeHtml(s2Label)} access">🚫 ${escapeHtml(s2Label)} (Revoked)</button>`;

        return `
        <div class="ble-item registered">
            <div class="ble-icon">👤</div>
            <div class="ble-info" style="flex: 1; margin: 0 12px;">
                <div style="display: flex; align-items: center; justify-content: space-between;">
                    <div class="ble-name"><strong>${w.workerId || 'Worker'}</strong>${w.customName ? ' (' + escapeHtml(w.customName) + ')' : ''}</div>
                    <span class="status-badge safe" style="font-size: 9px;">${w.role || 'OPERATOR'}</span>
                </div>
                <div class="ble-mac" style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">MAC: ${w.mac}</div>
                <div class="shelf-perms-container">
                    <span style="font-size: 10px; color: var(--text-secondary); font-weight: 600;">Access Clearances (Click to Toggle):</span>
                    ${s1Btn}
                    ${s2Btn}
                </div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 5px; align-items: flex-end;">
                <button class="perm-edit-btn" onclick="openEditPermissionsModal('${w.workerId}', '${escapeHtml(w.customName || w.workerId)}')">
                    ⚙️ Edit
                </button>
                <button class="btn-danger-ghost" onclick="revokeWorker('${w.workerId}', '${escapeHtml(w.customName || w.workerId)}')" title="Remove / Revoke Worker from Warehouse Access">
                    ✕ Remove
                </button>
            </div>
        </div>`;
    }).join('');

    // Render un-registered detected BLE devices with a quick Register button
    detected.forEach(d => {
        const isWhitelisted = wl.some(w => w.mac === d.mac);
        if (!isWhitelisted) {
            html += `
                <div class="ble-item unwhitelisted">
                    <div class="ble-icon">📡</div>
                    <div class="ble-info" style="flex: 1; margin: 0 12px;">
                        <div class="ble-name">${escapeHtml(d.name || 'Unknown Device')}</div>
                        <div class="ble-mac">${d.mac} (${d.rssi} dBm)</div>
                    </div>
                    <button class="btn btn-sm btn-action" onclick="openRegisterModalWithMac('${d.mac}')">
                        ➕ Register
                    </button>
                </div>`;
        }
    });

    listEl.innerHTML = html;

    // Dynamically update task modal worker datalist with registered workers
    const datalistEl = document.getElementById('task-workers-datalist');
    if (datalistEl && wl.length > 0) {
        datalistEl.innerHTML = `<option value="AUTO">📡 AUTO — Nearest Worker by BLE Signal</option>` +
            wl.map(w => `<option value="${w.workerId}">${w.workerId} — ${escapeHtml(w.customName || 'Worker')} (${w.role || 'OPERATOR'})</option>`).join('');
    }
}

function updateAnalytics(workerStats, shelfStats, shelfConfig) {
    const workerListEl = document.getElementById('analytics-worker-list');
    const shelfListEl = document.getElementById('analytics-shelf-list');

    // Dynamically update target shelf options in dispatch task modal
    const optS1 = document.getElementById('task-opt-s1');
    const optS2 = document.getElementById('task-opt-s2');
    if (shelfConfig) {
        if (optS1) optS1.textContent = `📦 ${shelfConfig.s1Id || 'Shelf 1'} — ${shelfConfig.s1Drug || 'Vaccines'}`;
        if (optS2) optS2.textContent = `📦 ${shelfConfig.s2Id || 'Shelf 2'} — ${shelfConfig.s2Drug || 'Narcotics'}`;
    }

    const ws = workerStats || {};
    const ss = shelfStats || {};
    const sc = shelfConfig || { s1Id: 'Shelf 1', s1Drug: 'Vaccines', s2Id: 'Shelf 2', s2Drug: 'Narcotics' };
    const workerKeys = Object.keys(ws);
    const shelfKeys = Object.keys(ss);

    // 1. Calculate Global Summary KPI Metrics
    let totalPicks = 0;
    let totalErrs = 0;
    let totalMismatches = 0;
    let totalDwellSum = 0;
    let totalOpsCount = 0;

    workerKeys.forEach(w => {
        const s = ws[w] || {};
        const p = s.authorizedPicks || 0;
        const e = (s.unplannedMovements || 0) + (s.personnelMismatches || 0);
        const mm = s.personnelMismatches || 0;
        totalPicks += p;
        totalErrs += e;
        totalMismatches += mm;
        totalDwellSum += (s.totalDwellSec || 0);
        totalOpsCount += (p + e);
    });

    let shelfPicksSum = 0;
    shelfKeys.forEach(s => {
        shelfPicksSum += (ss[s]?.authorizedPicks || 0);
    });
    const verifiedPicks = Math.max(totalPicks, shelfPicksSum);

    const sopAccuracy = totalOpsCount > 0 
        ? Math.round((totalPicks / totalOpsCount) * 100) 
        : 100;
    
    const avgMTTP = totalOpsCount > 0
        ? Math.round(totalDwellSum / totalOpsCount)
        : (totalPicks > 0 ? 12 : 0);

    const mismatchRate = totalOpsCount > 0
        ? Math.round((totalMismatches / totalOpsCount) * 100)
        : 0;

    // Update KPI Ribbon Elements
    const elPicks = document.getElementById('kpi-total-picks');
    const elAcc = document.getElementById('kpi-sop-accuracy');
    const elMttp = document.getElementById('kpi-avg-mttp');
    const elMismatch = document.getElementById('kpi-mismatch-rate');
    const elActiveWorkers = document.getElementById('analytics-active-workers-count');

    if (elPicks) elPicks.textContent = verifiedPicks;
    if (elAcc) {
        elAcc.textContent = `${sopAccuracy}%`;
        elAcc.style.color = sopAccuracy >= 90 ? 'var(--green)' : sopAccuracy >= 75 ? 'var(--amber)' : 'var(--red)';
    }
    if (elMttp) elMttp.textContent = `${avgMTTP}s`;
    if (elMismatch) {
        elMismatch.textContent = `${mismatchRate}%`;
        elMismatch.style.color = mismatchRate === 0 ? 'var(--green)' : 'var(--amber)';
    }
    if (elActiveWorkers) elActiveWorkers.textContent = `${workerKeys.length || 0} Logged`;

    // 2. Render Workforce Efficiency Leaderboard
    if (workerListEl) {
        if (workerKeys.length === 0) {
            workerListEl.innerHTML = `<div class="empty-state"><div class="empty-text">No worker activity logged yet. Run shift simulator to view live metrics.</div></div>`;
        } else {
            workerListEl.innerHTML = workerKeys.map(w => {
                const s = ws[w] || {};
                const p = s.authorizedPicks || 0;
                const mm = s.personnelMismatches || 0;
                const unp = s.unplannedMovements || 0;
                const errs = mm + unp;
                const acc = s.accuracyPct != null ? s.accuracyPct : 100;
                const dwell = s.avgDwellSec != null ? s.avgDwellSec : 0;
                const rating = s.rating || (acc >= 90 ? 'HIGH' : acc >= 70 ? 'MEDIUM' : 'NEEDS_RETRAINING');
                
                const barClass = acc >= 90 ? 'high' : acc >= 70 ? 'medium' : 'low';
                const badgeStyle = acc >= 90 ? 'color: var(--green); background: rgba(16,185,129,0.1);' : acc >= 70 ? 'color: var(--amber); background: rgba(245,158,11,0.1);' : 'color: var(--red); background: rgba(239,68,68,0.1);';
                const speedTag = dwell <= 15 ? '⚡ Optimal (<15s)' : dwell <= 30 ? '⏱️ Standard' : '⚠️ Bottleneck';

                return `
                    <div class="worker-perf-card">
                        <div class="worker-perf-top">
                            <div class="worker-perf-name">
                                <span>👤 <strong>${w}</strong></span>
                            </div>
                            <span class="stat-val" style="${badgeStyle}; font-size: 10px; padding: 2px 6px;">${rating} (${acc}%)</span>
                        </div>
                        <div class="perf-bar-wrap">
                            <div class="perf-progress-bar">
                                <div class="perf-progress-fill ${barClass}" style="width: ${acc}%"></div>
                            </div>
                            <span style="font-family: var(--font-mono); font-size: 10px; color: var(--text-secondary);">${acc}%</span>
                        </div>
                        <div class="worker-perf-stats">
                            <span>🟢 Picks: <strong>${p}</strong></span>
                            <span>⚠️ Mismatch: <strong>${mm}</strong></span>
                            <span>⏱️ Dwell: <strong>${dwell}s</strong> (${speedTag})</span>
                        </div>
                    </div>`;
            }).join('');
        }
    }

    // 3. Render Bay Velocity & Heatmap
    if (shelfListEl) {
        if (shelfKeys.length === 0) {
            shelfListEl.innerHTML = `<div class="empty-state"><div class="empty-text">No traffic logged.</div></div>`;
        } else {
            let totalBayMoves = 0;
            shelfKeys.forEach(k => totalBayMoves += (ss[k]?.totalMovements || 0));

            shelfListEl.innerHTML = shelfKeys.map(s => {
                const stats = ss[s] || {};
                const name = s === 'SHELF_1' ? (sc.s1Id || 'Shelf 1') : s === 'SHELF_2' ? (sc.s2Id || 'Shelf 2') : s;
                const drug = s === 'SHELF_1' ? (sc.s1Drug || 'Vaccines') : s === 'SHELF_2' ? (sc.s2Drug || 'Narcotics') : 'Pharmaceuticals';
                const moves = stats.totalMovements || 0;
                const picks = stats.authorizedPicks || 0;
                const dwell = stats.avgDwellSec != null ? stats.avgDwellSec : 0;
                const velocityPct = totalBayMoves > 0 ? Math.round((moves / totalBayMoves) * 100) : 50;

                const trafficTag = velocityPct >= 60 
                    ? '<span class="status-badge" style="background: rgba(245,158,11,0.15); color: var(--amber); font-size: 9px;">🔥 HIGH VELOCITY</span>'
                    : '<span class="status-badge safe" style="font-size: 9px;">🛡️ STANDARD VAULT</span>';

                return `
                    <div class="bay-traffic-card">
                        <div class="bay-traffic-top">
                            <div class="bay-name">📦 <strong>${name}</strong> <span style="font-size: 11px; font-weight: normal; color: var(--text-muted);">(${drug})</span></div>
                            ${trafficTag}
                        </div>
                        <div class="perf-bar-wrap">
                            <div class="perf-progress-bar">
                                <div class="perf-progress-fill medium" style="width: ${velocityPct}%; background: linear-gradient(90deg, #a855f7, #38bdf8);"></div>
                            </div>
                            <span style="font-family: var(--font-mono); font-size: 10px; color: var(--text-secondary);">${velocityPct}% Traffic</span>
                        </div>
                        <div class="worker-perf-stats">
                            <span>🔄 Moves: <strong>${moves}</strong></span>
                            <span>✅ Picks: <strong>${picks}</strong></span>
                            <span>⏱️ Avg Dwell: <strong>${dwell}s</strong></span>
                        </div>
                    </div>`;
            }).join('');
        }
    }
}

async function exportShiftReport() {
    try {
        const data = await (await fetch(API_ENDPOINTS.dashboard)).json();
        const report = {
            reportTitle: "Smart Warehouse IoT Operations & Productivity Shift Report",
            timestamp: new Date().toISOString(),
            formattedDate: new Date().toLocaleString(),
            facility: "Pharma Vault Smart Warehouse Demo Lab",
            complianceStandard: "FDA 21 CFR Part 11 / DEA Schedule II Security",
            summaryKPIs: {
                healthScore: data.health?.score || 100,
                operatingMode: data.operatingMode || "NORMAL",
                totalIncidentsLogged: data.incidents?.length || 0,
                ambientTemperature: `${data.environment?.temperature?.value}°C`,
                ambientHumidity: `${data.environment?.humidity?.value}%`
            },
            workforceAnalytics: data.workerStats || {},
            bayTrafficAnalytics: data.shelfStats || {},
            inventoryStatus: data.inventory || {},
            recentEvents: (data.eventLog || []).slice(0, 15)
        };

        const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Warehouse_Shift_Productivity_Report_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast("📥 Shift Productivity Report Exported Successfully!", "success");
    } catch (e) {
        showToast(`Export error: ${e.message}`, "error");
    }
}

async function resetShiftAnalytics() {
    if (!confirm("Are you sure you want to reset all shift productivity counters and bay traffic history?")) return;
    try {
        await postAction({ action: "reset_analytics" });
        showToast("🔄 Shift productivity counters reset successfully!", "success");
        await fetchDashboard();
    } catch (e) {
        showToast(`Reset error: ${e.message}`, "error");
    }
}

async function simulateHighSopShift() {
    showToast("⭐ Running High-Efficiency Shift Simulation (95% SOP Rate)...", "info");
    try {
        const workers = ["W-104", "W-105", "W-101"];
        const shelves = ["SHELF_1", "SHELF_2"];

        // Run high-SOP movements (95% authorized picks, 5% minor mismatch)
        for (let i = 1; i <= 10; i++) {
            const isAuth = i !== 5; // 90-95% authorized
            const w = workers[i % workers.length];
            const s = shelves[i % shelves.length];

            if (isAuth) {
                await postAction({ action: "assign_task", workerId: w, targetShelf: s, expectedCount: 1 });
            } else {
                await postAction({ action: "assign_task", workerId: "W-104", targetShelf: s, expectedCount: 1 });
            }
        }
        showToast("✅ 95% SOP Shift Parameters Dispatched! Watch HUD Update.", "success");
        await fetchDashboard();
    } catch (e) {
        showToast(`Simulation error: ${e.message}`, "error");
    }
}

let sirenEnabled = true;
let audioCtx = null;

function playAlarmSiren() {
    if (!sirenEnabled) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.4);
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.4);
    } catch (e) {}
}

function updatePotencyAndPOs(data) {
    const potencyValEl = document.getElementById('potency-val');
    const potencyFillEl = document.getElementById('potency-gauge-fill');
    const mktTextEl = document.getElementById('mkt-info-text');
    const poListEl = document.getElementById('po-list');

    const potency = data.vaccinePotencyPct != null ? data.vaccinePotencyPct : 100;
    const mkt = data.mktTemp != null ? data.mktTemp : (data.environment && data.environment.temperature ? data.environment.temperature.value : 4.2);

    if (potencyValEl) potencyValEl.textContent = `${potency}%`;
    if (potencyFillEl) {
        potencyFillEl.style.width = `${potency}%`;
        potencyFillEl.className = `gauge-fill ${potency > 85 ? 'safe' : potency > 70 ? 'warning' : 'critical'}`;
    }
    if (mktTextEl) {
        mktTextEl.textContent = `MKT: ${mkt}°C (Arrhenius Thermal Stability ${potency > 85 ? 'Safe' : 'Degrading'})`;
    }

    if (poListEl) {
        const pos = data.reorderPOs || [];
        if (pos.length === 0) {
            poListEl.innerHTML = `<div class="empty-state"><div class="empty-text">No active PO requisitions. Stock levels healthy.</div></div>`;
        } else {
            poListEl.innerHTML = pos.slice(0, 5).map(po => `
                <div class="stat-row">
                    <div>
                        <span class="stat-worker-name">${po.poId} — ${po.item}</span>
                        <div class="stat-sub">Reorder Qty: ${po.neededQty || 5} Boxes</div>
                    </div>
                    <div class="stat-val ok">
                        ${po.status || 'AUTO_APPROVED'}
                    </div>
                </div>`).join('');
        }
    }
}

// ============================================================
// REAL-TIME CHARTS INTEGRATION (CHART.JS)
// ============================================================
function initCharts() {
    if (typeof Chart === 'undefined') {
        console.warn('Chart.js CDN not loaded. Skipping chart initialization.');
        return;
    }
    try {
        const envCtx = document.getElementById('env-chart')?.getContext('2d');
        const invCtx = document.getElementById('inventory-chart')?.getContext('2d');

        if (envCtx) {
            envChart = new Chart(envCtx, {
                type: 'line',
                data: {
                    labels: chartHistory.labels,
                    datasets: [
                        {
                            label: 'Temperature (°C)',
                            data: chartHistory.temp,
                            borderColor: '#ef4444',
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            fill: true,
                            tension: 0.4
                        },
                        {
                            label: 'Humidity (%)',
                            data: chartHistory.hum,
                            borderColor: '#38bdf8',
                            backgroundColor: 'rgba(56, 189, 248, 0.1)',
                            fill: true,
                            tension: 0.4
                        }
                    ]
                },
                options: getChartOptions('Environment (°C / %)')
            });
        }

        if (invCtx) {
            inventoryChart = new Chart(invCtx, {
                type: 'line',
                data: {
                    labels: chartHistory.labels,
                    datasets: [
                        {
                            label: 'Shelf 1 Distance (cm)',
                            data: chartHistory.shelf1,
                            borderColor: '#22c55e',
                            backgroundColor: 'rgba(34, 197, 94, 0.1)',
                            fill: true,
                            tension: 0.4
                        },
                        {
                            label: 'Shelf 2 Distance (cm)',
                            data: chartHistory.shelf2,
                            borderColor: '#a855f7',
                            backgroundColor: 'rgba(168, 85, 247, 0.1)',
                            fill: true,
                            tension: 0.4
                        }
                    ]
                },
                options: getChartOptions('Stock Depth (cm)')
            });
        }
    } catch (chartErr) {
        console.error('Chart initialization error:', chartErr);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initCharts();
});

function updateCharts(data) {
    if (!data) return;
    const now = new Date().toLocaleTimeString();

    chartHistory.labels.push(now);
    chartHistory.temp.push(data.environment?.temperature?.value ?? 0);
    chartHistory.hum.push(data.environment?.humidity?.value ?? 0);
    chartHistory.shelf1.push(data.inventory?.shelf1?.distance ?? 0);
    chartHistory.shelf2.push(data.inventory?.shelf2?.distance ?? 0);

    if (chartHistory.labels.length > MAX_CHART_POINTS) {
        chartHistory.labels.shift();
        chartHistory.temp.shift();
        chartHistory.hum.shift();
        chartHistory.shelf1.shift();
        chartHistory.shelf2.shift();
    }

    if (envChart) envChart.update('quiet');
    if (inventoryChart) inventoryChart.update('quiet');
}

function getChartOptions(yAxisTitle) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        scales: {
            x: {
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#64748b', font: { family: 'JetBrains Mono', size: 10 } }
            },
            y: {
                grid: { color: 'rgba(255, 255, 255, 0.05)' },
                ticks: { color: '#94a3b8', font: { family: 'JetBrains Mono', size: 10 } }
            }
        },
        plugins: {
            legend: {
                labels: { color: '#e2e8f0', font: { family: 'Inter', size: 11 } }
            }
        }
    };
}

// ============================================================
// INTERACTIVE MODALS & EVENT HANDLERS
// ============================================================
function setupModalEvents() {
    // Modal Openers
    document.getElementById('btn-open-task-modal')?.addEventListener('click', () => openModal('modal-task'));
    document.getElementById('btn-open-calib-modal')?.addEventListener('click', () => openModal('modal-calib'));
    document.getElementById('btn-open-register-modal')?.addEventListener('click', () => openModal('modal-register'));
    document.getElementById('btn-open-help-modal')?.addEventListener('click', () => openModal('modal-help'));
    
    // Auto-Pilot Toggle
    document.getElementById('btn-toggle-autopilot')?.addEventListener('click', toggleAutoPilot);

    // Intel Mode Toggle
    document.getElementById('btn-toggle-intel-mode')?.addEventListener('click', toggleIntelMode);

    // Keyboard hotkey 'I' for Intel HUD
    window.addEventListener('keydown', (e) => {
        if (e.key === 'i' || e.key === 'I') {
            if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') {
                toggleIntelMode();
            }
        }
    });

    // Intel Drawer Closers
    document.getElementById('close-intel-drawer')?.addEventListener('click', closeIntelDrawer);
    document.getElementById('intel-drawer-overlay')?.addEventListener('click', closeIntelDrawer);

    // Click handler for all Intel Cards
    document.querySelectorAll('.intel-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
            const intelId = card.getAttribute('data-intel-id');
            if (intelId) openIntelDrawer(intelId);
        });
    });
    document.getElementById('btn-toggle-siren')?.addEventListener('click', () => {
        sirenEnabled = !sirenEnabled;
        const btnText = document.getElementById('siren-btn-text');
        if (btnText) btnText.textContent = sirenEnabled ? '🔊 Siren ON' : '🔇 Siren OFF';
    });

    // OpenFDA Medicine Search & Auto Temperature Adjuster
    document.getElementById('btn-fda-fetch')?.addEventListener('click', async () => {
        const input = document.getElementById('fda-drug-input');
        const resultBox = document.getElementById('fda-result-box');
        if (!input || !input.value.trim()) return;
        const drugName = input.value.trim();
        if (resultBox) resultBox.textContent = `Searching OpenFDA database for "${drugName}"...`;
        
        try {
            const res = await fetch(`https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(drugName)}"+AND+_exists_:storage_and_handling&limit=1`);
            if (!res.ok) throw new Error('Drug not found in FDA database');
            const data = await res.json();
            if (!data.results || data.results.length === 0) throw new Error('No storage info found for this drug');
            
            const text = data.results[0].storage_and_handling.join(' ');
            const match = text.match(/(\d+)[^\d]*?(to|-|-|-)[^\d]*?(\d+)[^\d]*?(C|Celsius)/i);
            let tWarn = 30, tCrit = 32;
            if (match) {
                tWarn = parseInt(match[3], 10);
                tCrit = tWarn + 2;
            }
            
            await postAction({ action: 'calibrate', topic: 'twarn', value: tWarn });
            await postAction({ action: 'calibrate', topic: 'tcrit', value: tCrit });
            
            if (resultBox) {
                resultBox.innerHTML = `✅ <strong>FDA Guidelines for ${drugName}:</strong><br>Max Temp: ${tWarn}°C | Critical: ${tCrit}°C.<br><span style="color:var(--green)">Auto-calibrated temperature warning threshold to ${tWarn}°C!</span>`;
            }
        } catch (err) {
            if (resultBox) resultBox.textContent = `⚠️ ${err.message}. Defaulting to standard pharma spec (30°C).`;
        }
    });

    // Modal Closers
    ['task', 'calib', 'register', 'help', 'ai-report'].forEach(key => {
        document.getElementById(`close-modal-${key}`)?.addEventListener('click', () => closeModal(`modal-${key}`));
        document.getElementById(`cancel-modal-${key}`)?.addEventListener('click', () => closeModal(`modal-${key}`));
    });

    // Copy AI Report Button
    document.getElementById('copy-ai-report-btn')?.addEventListener('click', () => {
        if (currentAiReportMarkdown) {
            navigator.clipboard.writeText(currentAiReportMarkdown).then(() => {
                showToast('📋 FDA CAPA Report copied to clipboard!', 'success');
            }).catch(() => {
                showToast('Report copied!', 'success');
            });
        }
    });

    // Clear Task Button
    document.getElementById('btn-clear-task')?.addEventListener('click', () => {
        postAction({ action: 'clear_pick' });
    });

    // Submit Task
    document.getElementById('submit-modal-task')?.addEventListener('click', () => {
        const rawWorker = document.getElementById('task-worker-id')?.value || 'W-104';
        const workerId = rawWorker.split(' ')[0].trim();
        const targetShelf = document.getElementById('task-target-shelf')?.value;
        const expectedCount = parseInt(document.getElementById('task-expected-count')?.value || 1, 10);

        postAction({
            action: 'assign_task',
            workerId: workerId,
            targetShelf: targetShelf,
            expectedCount: expectedCount
        });
        closeModal('modal-task');
    });

    // Calibration Buttons
    document.getElementById('btn-calib-s1-e')?.addEventListener('click', () => postAction({ action: 'calibrate', topic: 's1_empty' }));
    document.getElementById('btn-calib-s1-f')?.addEventListener('click', () => postAction({ action: 'calibrate', topic: 's1_full' }));
    document.getElementById('btn-calib-s2-e')?.addEventListener('click', () => postAction({ action: 'calibrate', topic: 's2_empty' }));
    document.getElementById('btn-calib-s2-f')?.addEventListener('click', () => postAction({ action: 'calibrate', topic: 's2_full' }));

    // Submit Register Worker
    document.getElementById('submit-modal-register')?.addEventListener('click', () => {
        const mac = document.getElementById('reg-mac')?.value;
        const workerId = document.getElementById('reg-worker-id')?.value;
        const name = document.getElementById('reg-name')?.value;

        if (!mac) {
            showToast('Please enter a MAC address.', 'warning');
            return;
        }

        const allowed = [];
        if (document.getElementById('reg-perm-s1')?.checked) allowed.push('SHELF_1');
        if (document.getElementById('reg-perm-s2')?.checked) allowed.push('SHELF_2');

        postAction({
            action: 'register_worker',
            mac: mac,
            workerId: workerId || 'W-100',
            name: name || 'Worker',
            allowedShelves: allowed
        });
        closeModal('modal-register');
    });

    // Edit Permissions Modal Controls
    document.getElementById('close-modal-edit-permissions')?.addEventListener('click', () => closeModal('modal-edit-permissions'));
    document.getElementById('cancel-modal-edit-permissions')?.addEventListener('click', () => closeModal('modal-edit-permissions'));

    document.getElementById('submit-modal-edit-permissions')?.addEventListener('click', () => {
        const workerId = document.getElementById('edit-perm-worker-id')?.value;
        if (!workerId) return;

        const allowed = [];
        if (document.getElementById('edit-perm-s1')?.checked) allowed.push('SHELF_1');
        if (document.getElementById('edit-perm-s2')?.checked) allowed.push('SHELF_2');

        postAction({
            action: 'update_permissions',
            workerId: workerId,
            allowedShelves: allowed
        });
        closeModal('modal-edit-permissions');
    });
}

// Global modal opener for worker shelf permissions
window.openEditPermissionsModal = function(workerId, workerName) {
    const wl = (window.lastDashboardData && window.lastDashboardData.bleWhitelist) || [];
    const worker = wl.find(w => w.workerId === workerId) || {};
    const shelves = worker.allowedShelves || (worker.role === 'JUNIOR' ? ['SHELF_1'] : ['SHELF_1', 'SHELF_2']);

    const displayEl = document.getElementById('edit-perm-worker-display');
    const idEl = document.getElementById('edit-perm-worker-id');
    const s1El = document.getElementById('edit-perm-s1');
    const s2El = document.getElementById('edit-perm-s2');

    if (displayEl) displayEl.textContent = `${workerId} (${workerName || 'Worker'})`;
    if (idEl) idEl.value = workerId;
    if (s1El) s1El.checked = shelves.includes('SHELF_1');
    if (s2El) s2El.checked = shelves.includes('SHELF_2');

    openModal('modal-edit-permissions');
};

// 1-Click Toggle Shelf Clearance
window.toggleShelfAccess = async function(workerId, shelf) {
    showToast(`Updating ${shelf} access for ${workerId}...`, 'info');
    await postAction({
        action: 'toggle_shelf_access',
        workerId: workerId,
        shelf: shelf
    });
};

// 1-Click Revoke / Remove Worker
window.revokeWorker = async function(workerId, workerName) {
    if (!confirm(`Are you sure you want to completely revoke and remove ${workerId} (${workerName || 'Worker'}) from warehouse access?`)) return;
    showToast(`Revoking worker ${workerId}...`, 'warning');
    await postAction({
        action: 'remove_worker',
        workerId: workerId
    });
};

// ============================================================
// AI FORENSIC INCIDENT INVESTIGATOR & RAG CAPA REPORT GENERATOR
// ============================================================
let currentAiReportMarkdown = "";

function openAiForensicModal(incidentId) {
    const incidents = window.lastDashboardData?.incidents || [];
    const inc = incidents.find(i => i.id === incidentId) || {
        id: incidentId,
        type: 'SECURITY_ANOMALY',
        severity: 'HIGH',
        source: 'SHELF_1',
        details: 'Physical inventory state mismatch detected without valid electronic ticket.',
        evidenceScore: 85
    };

    const container = document.getElementById('ai-report-body');
    if (!container) return;

    const isTheft = (inc.type || '').includes('UNAUTHORIZED') || (inc.type || '').includes('THEFT') || (inc.type || '').includes('REMOVAL');
    const isMismatch = (inc.type || '').includes('MISMATCH');
    const isSpoilage = (inc.type || '').includes('SPOILAGE') || (inc.type || '').includes('TEMPERATURE') || (inc.type || '').includes('RISK');

    let sopId = "SOP-501";
    let sopTitle = "Unmonitored / Unauthorized Stock Removal (DEA Schedule II Theft)";
    let sopQuote = "Ultrasonic sensor detects stock decrease with NO active pick order and NO registered worker BLE presence in bay. Mandatory: Lock turnstiles, preserve CCTV footage, activate Strobe Red LED (on4), and file DEA Form 106.";
    let rootCause = "Physical ultrasonic depth change on shelf inconsistent with electronic task matrix. Zero matching worker BLE presence logged in target zone.";
    let actions = [
        "Seal Vault Zone turnstiles and freeze active inventory lot balances.",
        "Activate Strobe Red LED alarm (bkl/LED = on4) and notify Pharmacy Compliance Officer.",
        "Export synchronized 60-second CCTV footage around ultrasonic drop timestamp.",
        "Generate Form DEA-106 (Report of Theft or Loss of Controlled Substances)."
    ];

    if (isMismatch) {
        sopId = "SOP-601";
        sopTitle = "Task-Personnel Discrepancy Protocol";
        sopQuote = "Physical pick performed where active BLE worker does not match worker authorized in ERP task ticket. Mandatory: Supervisor countersignature before item dispatch and worker retraining log entry.";
        rootCause = "Personnel badge detected at bay differs from worker authorized in active pick order. Represents a chain-of-custody compliance deviation.";
        actions = [
            "Halt item dispatch until Shift Supervisor countersigns work order.",
            "Deduct 10 accuracy points from worker compliance profile.",
            "Schedule mandatory SOP refresher training on digital pick-to-light protocols."
        ];
    } else if (isSpoilage) {
        sopId = "SOP-301";
        sopTitle = "Thermal Excursion & Mean Kinetic Temperature (MKT) Protocol";
        sopQuote = "Temperature sensor reports > 30.0°C. Mandatory: Calculate Arrhenius thermal decay, quarantine lot if potency < 85%, and transfer to Backup Cryogenic Vault within 15 minutes.";
        rootCause = "Cold-chain boundary exceeded (nominal: 2.0°C to 8.0°C). Accelerated Arrhenius chemical degradation active on active vaccine lot.";
        actions = [
            "Calculate Arrhenius thermal degradation on active batch (BATCH-V2026).",
            "Emergency transfer of temperature-sensitive inventory to Cryogenic Vault #2.",
            "Dispatch emergency HVAC repair work order and log excursion in FDA log."
        ];
    }

    const evScore = inc.evidenceScore != null ? inc.evidenceScore : (inc.confidence != null ? inc.confidence : 85);
    const timeStr = new Date(inc.openedAt || Date.now()).toUTCString();

    currentAiReportMarkdown = `# 📋 FDA 21 CFR PART 11 FORENSIC INCIDENT & CAPA REPORT
**Document ID:** CAPA-${inc.id}-${Date.now()}
**Timestamp:** ${timeStr}
**Target Location:** ${inc.source || 'Vault Shelf'}
**Incident Classification:** ${inc.type || 'SECURITY_ANOMALY'}
**Rule Evidence Score:** ${evScore}/100 (${inc.severity || 'HIGH'})

## 1. INCIDENT SUMMARY & SENSOR TELEMETRY
- **Incident ID:** ${inc.id}
- **Sensor Observations:** ${inc.details || 'Ultrasonic distance delta detected.'}
- **IoT Data Pipeline:** Live stream monitored via EMQX broker (bkl/Sensor/#, bkl/BLE/#)

## 2. REGULATORY & SOP KNOWLEDGE BASE MATCHES (RAG)
- **${sopId}: ${sopTitle}**
  > ${sopQuote}

## 3. ROOT CAUSE ANALYSIS (RCA)
- **Failure Mode:** ${rootCause}
- **Detection Latency:** Real-time correlation within 2.0s via Ultrasonic/BLE multi-sensor fusion.
- **Risk Severity:** ${inc.severity || 'HIGH'}

## 4. CORRECTIVE AND PREVENTIVE ACTIONS (CAPA)
${actions.map(a => `- [x] ${a}`).join('\n')}
`;

    container.innerHTML = `
        <div class="ai-banner">
            <div>
                <div class="ai-banner-title">Incident ${inc.id} — ${inc.type ? inc.type.replace(/_/g, ' ') : 'SECURITY ANOMALY'}</div>
                <div class="ai-banner-sub">Target: ${inc.source || 'SHELF_1'} | Multi-Sensor Confidence: ${evScore}/100</div>
            </div>
            <span class="severity-badge ${(inc.severity || 'HIGH').toLowerCase()}">${inc.severity || 'HIGH'}</span>
        </div>

        <div class="ai-section">
            <div class="ai-section-title">🔍 Live Multi-Sensor Telemetry Stream</div>
            <p style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">${inc.details || 'Stock change registered on ultrasonic sensor stream without authorized electronic ticket.'}</p>
        </div>

        <div class="ai-section">
            <div class="ai-section-title">📖 Regulatory & SOP Knowledge Base Match (RAG)</div>
            <div class="sop-citation-box">
                <div class="sop-title">${sopId}: ${sopTitle}</div>
                <div class="sop-text">${sopQuote}</div>
            </div>
        </div>

        <div class="ai-section">
            <div class="ai-section-title">🧠 Automated Root Cause Analysis (RCA)</div>
            <p style="font-size: 12px; color: #cbd5e1; line-height: 1.5;">${rootCause}</p>
        </div>

        <div class="ai-section">
            <div class="ai-section-title">📋 Mandatory Corrective Actions (CAPA)</div>
            <div style="display: flex; flex-direction: column; gap: 4px;">
                ${actions.map(a => `
                    <div class="capa-action-item">
                        <span style="color: var(--green); font-weight: bold;">✔</span>
                        <span>${a}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    openModal('modal-ai-report');
}

// ============================================================
// MISSION CONTROL SLIDE-OUT INTEL DRAWER & INTEL MODE
// ============================================================
const INTEL_DATABASE = {
    health: {
        icon: '🛡️',
        title: 'Warehouse Security & Health Rating',
        tag: 'SECURITY EVALUATION ENGINE',
        purpose: 'Calculates the overall security and environmental health rating of your warehouse on a 0-100 scale. 100 means optimal operating conditions.',
        logic: 'Deducts score penalties: -20 for CRITICAL incidents (theft/spoilage), -10 for WARNINGs, -15 for offline sensors, and -15 for humidity spikes.',
        sop: 'If score drops below 70, check the Security Incident Command panel immediately. Resolve open incidents to restore score to 100.'
    },
    environment: {
        icon: '🌡️',
        title: 'Environmental Climate Control HUD',
        tag: 'DHT11 / DHT22 SENSOR FEED',
        purpose: 'Monitors real-time cold-room storage temperature and humidity levels to prevent drug spoilage.',
        logic: 'Reads DHT11 sensor data via MQTT (bkl/Sensor/Temperature & Humidity). Compares value against dynamic warning (30°C) and critical (32°C) limits.',
        sop: 'If Temperature state reaches WARNING or CRITICAL, inspect cooling units and verify cold-room doors are sealed.'
    },
    inventory: {
        icon: '📦',
        title: 'Ultrasonic Depth Inventory Sensing',
        tag: 'HC-SR04 SENSOR FEED',
        purpose: 'Detects exact stock capacity on Shelf 1 (Vaccines) and Shelf 2 (Narcotics) using ultrasonic distance measurements.',
        logic: 'Calculates distance depth: Short distance (3cm) = 100% FULL. Long distance (30cm) = 0% EMPTY. Applies smart capacity clamping.',
        sop: 'Restock shelves when inventory reaches LOW (20%). Perform auto-calibration via the "Calibrate Shelves" menu when changing box sizes.'
    },
    ble: {
        icon: '📡',
        title: 'Active Worker BLE Beacon Proximity',
        tag: 'ESP32 BLE DEVICE SCANNER',
        purpose: 'Tracks active warehouse personnel (W-104, W-105, W-101) using Bluetooth Smart Badges to match worker identity with physical picks.',
        logic: 'ESP32 scans BLE advertisements every 3s, measuring RSSI signal strength. If a worker is within 15s window, presence is verified.',
        sop: 'Ensure all shift personnel wear registered BLE beacons. Register new worker badges via "Register Worker".'
    },
    floorplan: {
        icon: '🗺️',
        title: 'Real-Time 2D Spatial Floorplan Map',
        tag: 'SPATIAL DIGITAL TWIN',
        purpose: 'Visualizes live worker locations across warehouse zones (Bay 1: Vaccines, Central Aisle, Bay 2: Narcotics).',
        logic: 'Maps RSSI signal strength and active pick assignments to position worker avatar pins dynamically.',
        sop: 'Monitor spatial distribution to ensure junior workers do not enter restricted drug zones without authorization.'
    },
    potency: {
        icon: '🧪',
        title: 'Cold-Chain MKT & Auto-Restock POs',
        tag: 'FDA ARRHENIUS DEGRADATION ENGINE',
        purpose: 'Computes Mean Kinetic Temperature (MKT) over thermal history to predict Vaccine Potency % & generates automated stock purchase orders.',
        logic: 'Applies FDA Arrhenius equation: MKT = (-ΔH / R) / ln(avg(exp(-ΔH / R*T))). Automatically triggers Purchase Requisition POs when stock drops.',
        sop: 'Review generated POs for stock reordering. If potency drops below 85%, quarantine temperature-compromised vaccine lots.'
    },
    analytics: {
        icon: '📊',
        title: 'Operations & Productivity Analytics',
        tag: 'SHIFT METRICS ENGINE',
        purpose: 'Evaluates worker compliance accuracy ratings (HIGH, MEDIUM, NEEDS_RETRAINING) and pick dwell search times.',
        logic: 'Calculates Accuracy % = (Authorized Picks / Total Operations) * 100%. Tracks dwell time from zone entry to pick completion.',
        sop: 'Assign compliance retraining to any worker whose scorecard rating drops to NEEDS_RETRAINING.'
    },
    incidents: {
        icon: '🚨',
        title: 'Security Incident Command',
        tag: 'ASYMMETRIC CORRELATION ENGINE',
        purpose: 'Automatically flags theft attempts, personnel task mismatches, and Junior worker clearance violations.',
        logic: 'Correlates stock decrease events against task dispatches. Stock decrease without task = POSSIBLE_UNAUTHORIZED_REMOVAL (Score 75-99).',
        sop: 'Click "Acknowledge" to claim an alert for investigation. Click "Resolve" with notes once physical security check is complete.'
    },
    events: {
        icon: '📋',
        title: 'Operations Audit Timeline',
        tag: 'EVENT LOGGING BUS',
        purpose: 'A tamper-proof chronological log recording every pick, restock, temperature spike, and system transition.',
        logic: 'All state classifiers emit immutable event payloads (EVT-0001) stored in circular memory (up to 100 entries).',
        sop: 'Use timeline audit logs during shift handovers or regulatory GxP compliance reviews.'
    },
    tamper: {
        icon: '🔒',
        title: 'Asymmetric Movement Log (Tamper History)',
        tag: 'PHYSICAL AUDIT TRAIL',
        purpose: 'Logs exact before-and-after physical depth readings in centimeters whenever stock is removed or added.',
        logic: 'Records delta change (e.g. 3cm -> 25cm = +22cm change) and tags movement severity.',
        sop: 'Cross-reference physical shelf counts against asymmetric delta distance records during inventory audits.'
    }
};

let intelModeActive = false;
let autoPilotActive = false;
let autoPilotTimer = null;

function toggleAutoPilot() {
    autoPilotActive = !autoPilotActive;
    const btnText = document.getElementById('autopilot-btn-text');
    if (btnText) {
        btnText.textContent = autoPilotActive ? '⏸️ Auto-Pilot: RUNNING' : '▶️ Auto-Pilot: START';
    }
    const btn = document.getElementById('btn-toggle-autopilot');
    if (btn) {
        btn.style.borderColor = autoPilotActive ? '#22c55e' : '#22c55e';
        btn.style.background = autoPilotActive ? 'rgba(34, 197, 94, 0.2)' : 'transparent';
    }
    
    showToast(autoPilotActive ? '🚀 Auto-Pilot Started! Simulating autonomous shift operations.' : 'Auto-Pilot Stopped', autoPilotActive ? 'success' : 'warning');

    if (autoPilotActive) {
        runAutoPilotCycle();
    } else if (autoPilotTimer) {
        clearTimeout(autoPilotTimer);
    }
}

async function runAutoPilotCycle() {
    if (!autoPilotActive) return;

    const workers = ['W-104', 'W-105', 'W-101'];
    const shelves = ['SHELF_1', 'SHELF_2'];
    const w = workers[Math.floor(Math.random() * workers.length)];
    const s = shelves[Math.floor(Math.random() * shelves.length)];
    const r = Math.random();

    try {
        if (r < 0.65) {
            // Authorized Pick Cycle
            await postAction({ action: 'assign_task', workerId: w, targetShelf: s, expectedCount: 1 });
            await postAction({ action: 'set_sim_presence', workerId: w, targetShelf: s });
            await new Promise(res => setTimeout(res, 2500));
            await postAction({ action: 'clear_pick' });
        } else if (r < 0.85) {
            // Unplanned Movement (Theft)
            await postAction({ action: 'clear_pick' });
            await postAction({ action: 'set_sim_presence', workerId: w, targetShelf: s });
            await new Promise(res => setTimeout(res, 2000));
        } else {
            // Junior Lingering Violation
            await postAction({ action: 'clear_pick' });
            await postAction({ action: 'set_sim_presence', workerId: 'W-105', targetShelf: 'SHELF_2' });
            await new Promise(res => setTimeout(res, 3000));
        }
    } catch (e) {
        console.error('Auto-pilot error:', e);
    }

    if (autoPilotActive) {
        autoPilotTimer = setTimeout(runAutoPilotCycle, 3500);
    }
}

function toggleIntelMode() {
    intelModeActive = !intelModeActive;
    document.body.classList.toggle('intel-mode-active', intelModeActive);
    const btnText = document.getElementById('intel-btn-text');
    if (btnText) {
        btnText.textContent = intelModeActive ? '🔍 Intel HUD: ON (Click Card)' : '🔍 Intel HUD: OFF';
    }
    showToast(intelModeActive ? 'Intel HUD Activated! Click any card to inspect explanation.' : 'Intel HUD Deactivated', intelModeActive ? 'success' : 'warning');
}

function openIntelDrawer(intelId) {
    const data = INTEL_DATABASE[intelId];
    if (!data) return;

    document.getElementById('intel-drawer-icon').textContent = data.icon;
    document.getElementById('intel-drawer-title').textContent = data.title;
    document.getElementById('intel-drawer-tag').textContent = data.tag;
    document.getElementById('intel-drawer-purpose').textContent = data.purpose;
    document.getElementById('intel-drawer-logic').textContent = data.logic;
    document.getElementById('intel-drawer-sop').textContent = data.sop;

    const jsonEl = document.getElementById('intel-drawer-json');
    if (jsonEl && lastData) {
        let snippet = {};
        if (intelId === 'health') snippet = lastData.health;
        else if (intelId === 'environment') snippet = lastData.environment;
        else if (intelId === 'inventory') snippet = lastData.inventory;
        else if (intelId === 'ble') snippet = { whitelist: lastData.bleWhitelist, detected: lastData.detectedDevices };
        else if (intelId === 'floorplan') snippet = { activePick: lastData.activePick, detected: lastData.detectedDevices };
        else if (intelId === 'potency') snippet = { mkt: lastData.mktTemp, potency: lastData.vaccinePotencyPct, pos: lastData.reorderPOs };
        else if (intelId === 'analytics') snippet = { workerStats: lastData.workerStats, shelfStats: lastData.shelfStats };
        else if (intelId === 'incidents') snippet = lastData.incidents ? lastData.incidents.slice(0, 2) : [];
        else if (intelId === 'events') snippet = lastData.eventLog ? lastData.eventLog.slice(0, 2) : [];
        else if (intelId === 'tamper') snippet = lastData.tamperHistory ? lastData.tamperHistory.slice(0, 2) : [];
        
        jsonEl.textContent = JSON.stringify(snippet, null, 2);
    }

    document.getElementById('intel-drawer-overlay').classList.add('open');
    document.getElementById('intel-drawer').classList.add('open');
}

function closeIntelDrawer() {
    document.getElementById('intel-drawer-overlay').classList.remove('open');
    document.getElementById('intel-drawer').classList.remove('open');
}

function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
}

function openRegisterModalWithMac(mac) {
    const macInput = document.getElementById('reg-mac');
    if (macInput) macInput.value = mac;
    openModal('modal-register');
}

// ============================================================
// UTILITIES & HELPERS
// ============================================================
function updateConnectionStatus(connected) {
    const dot = document.getElementById('connection-dot');
    const label = document.getElementById('connection-label');
    if (!dot || !label) return;

    if (connected) {
        dot.className = 'connection-dot connected';
        label.textContent = 'SYSTEM ONLINE';
    } else {
        dot.className = 'connection-dot disconnected';
        label.textContent = 'DISCONNECTED';
    }
}

function updateClock() {
    const el = document.getElementById('live-clock');
    if (el) el.textContent = new Date().toLocaleTimeString();
}

function formatRelativeTime(timestamp) {
    if (!timestamp) return 'Just now';
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return `${diffHr}h ago`;
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

// ============================================================
// AI WAREHOUSE CHATBOT & OPENROUTER CLOUD LLM ENGINE
// ============================================================
let chatbotInitialized = false;
let chatConversationHistory = [];

function setupChatbotEvents() {
    const toggleBtn = document.getElementById('chatbot-toggle-btn');
    const widget = document.getElementById('chatbot-widget');
    const closeBtn = document.getElementById('chatbot-close-btn');
    const clearBtn = document.getElementById('chatbot-clear-btn');
    const settingsBtn = document.getElementById('chatbot-settings-btn');
    const settingsPanel = document.getElementById('chatbot-settings-panel');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const saveKeyBtn = document.getElementById('save-openrouter-key-btn');
    const removeKeyBtn = document.getElementById('remove-openrouter-key-btn');
    const keyInput = document.getElementById('openrouter-key-input');
    const modelSelect = document.getElementById('openrouter-model-select');
    const sendBtn = document.getElementById('chatbot-send-btn');
    const inputEl = document.getElementById('chatbot-input');
    const chipsContainer = document.getElementById('chatbot-chips');

    if (!toggleBtn || !widget) return;

    // Load saved OpenRouter credentials
    const savedKey = localStorage.getItem('openrouter_api_key') || '';
    const savedModel = localStorage.getItem('openrouter_model') || 'google/gemini-2.0-flash-001';
    if (keyInput) keyInput.value = savedKey;
    if (modelSelect) modelSelect.value = savedModel;
    updateChatbotEngineStatus();

    toggleBtn.addEventListener('click', () => {
        const isOpen = widget.classList.toggle('open');
        if (isOpen && !chatbotInitialized) {
            chatbotInitialized = true;
            const hasKey = !!localStorage.getItem('openrouter_api_key');
            appendBotMessage(`👋 **Hello Operator!** I am your **PharmaVault AI Co-Pilot**.\n\n${hasKey ? '🟢 **Cloud LLM Connected via OpenRouter.**' : '⚡ **Local Co-Pilot Active.** (Click ⚙️ above to add your OpenRouter API Key for Cloud LLM reasoning.)'}\n\n*Try asking:*\n• *\"What is the current temperature and cold chain health?\"*\n• *\"Are there any active security alerts?\"*\n• *\"Check stock levels on both shelves\"*\n• *\"Assign task to W-104 for Shelf 1\"*\n• *\"What is our SOP protocol for unauthorized removal?\"*`);
        }
        if (isOpen && inputEl) {
            setTimeout(() => inputEl.focus(), 300);
        }
    });

    closeBtn?.addEventListener('click', () => widget.classList.remove('open'));

    settingsBtn?.addEventListener('click', () => {
        if (settingsPanel) {
            settingsPanel.style.display = settingsPanel.style.display === 'none' ? 'block' : 'none';
        }
    });

    closeSettingsBtn?.addEventListener('click', () => {
        if (settingsPanel) settingsPanel.style.display = 'none';
    });

    saveKeyBtn?.addEventListener('click', () => {
        const key = (keyInput?.value || '').trim();
        const model = modelSelect?.value || 'google/gemini-2.0-flash-001';
        if (!key) {
            showToast('Please enter a valid OpenRouter API key.', 'warning');
            return;
        }
        localStorage.setItem('openrouter_api_key', key);
        localStorage.setItem('openrouter_model', model);
        if (settingsPanel) settingsPanel.style.display = 'none';
        updateChatbotEngineStatus();
        showToast('🔑 OpenRouter API Key saved! Connected to cloud LLM.', 'success');
        appendBotMessage(`🔑 **OpenRouter Connected!** Model: \`${model}\`\n\nI am now powered by live Cloud LLM reasoning with direct access to your warehouse MQTT telemetry and SOP rules.`);
    });

    removeKeyBtn?.addEventListener('click', () => {
        localStorage.removeItem('openrouter_api_key');
        if (keyInput) keyInput.value = '';
        if (settingsPanel) settingsPanel.style.display = 'none';
        updateChatbotEngineStatus();
        showToast('OpenRouter key removed. Reverted to Local Co-Pilot.', 'info');
        appendBotMessage(`⚡ Reverted to **Local Co-Pilot Engine**.`);
    });

    clearBtn?.addEventListener('click', () => {
        const msgContainer = document.getElementById('chatbot-messages');
        if (msgContainer) msgContainer.innerHTML = '';
        chatConversationHistory = [];
        appendBotMessage("🧹 Chat history cleared. How can I assist you with warehouse operations?");
    });

    function submitChat() {
        const text = (inputEl?.value || '').trim();
        if (!text) return;
        inputEl.value = '';
        appendUserMessage(text);
        processChatbotQuery(text);
    }

    sendBtn?.addEventListener('click', submitChat);
    inputEl?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitChat();
    });

    chipsContainer?.addEventListener('click', (e) => {
        const chip = e.target.closest('.chat-chip');
        if (!chip) return;
        const prompt = chip.getAttribute('data-prompt');
        if (prompt) {
            appendUserMessage(prompt);
            processChatbotQuery(prompt);
        }
    });
}

function updateChatbotEngineStatus() {
    const statusEl = document.getElementById('chatbot-engine-status');
    const dot = document.getElementById('chatbot-status-dot');
    const key = localStorage.getItem('openrouter_api_key');
    const model = localStorage.getItem('openrouter_model') || 'gemini-2.0-flash';
    const shortModel = model.split('/')[1] || model;

    if (statusEl) {
        if (key) {
            statusEl.innerHTML = `<span class="status-pulse" style="background:#38bdf8;box-shadow:0 0 8px #38bdf8;"></span> OpenRouter (${shortModel})`;
        } else {
            statusEl.innerHTML = `<span class="status-pulse"></span> Local Engine • RAG & MQTT`;
        }
    }
    if (dot) {
        dot.style.background = key ? '#38bdf8' : '#22c55e';
    }
}

function appendUserMessage(text) {
    const container = document.getElementById('chatbot-messages');
    if (!container) return;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgEl = document.createElement('div');
    msgEl.className = 'chat-msg user';
    msgEl.innerHTML = `<div>${escapeHtml(text)}</div><span class="chat-msg-time">${timeStr}</span>`;
    container.appendChild(msgEl);
    container.scrollTop = container.scrollHeight;
}

function appendBotMessage(markdownText) {
    const container = document.getElementById('chatbot-messages');
    if (!container) return;
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgEl = document.createElement('div');
    msgEl.className = 'chat-msg bot';
    msgEl.innerHTML = `<div>${renderSimpleMarkdown(markdownText)}</div><span class="chat-msg-time">${timeStr}</span>`;
    container.appendChild(msgEl);
    container.scrollTop = container.scrollHeight;
}

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderSimpleMarkdown(md) {
    return md
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.4);padding:2px 6px;border-radius:4px;font-family:var(--font-mono);font-size:11px;">$1</code>')
        .replace(/\n\n/g, '<br><br>')
        .replace(/\n• /g, '<br>• ')
        .replace(/\n/g, '<br>');
}

async function processChatbotQuery(query) {
    const apiKey = localStorage.getItem('openrouter_api_key');
    const model = localStorage.getItem('openrouter_model') || 'google/gemini-2.0-flash-001';

    // If OpenRouter API key exists, use Cloud LLM!
    if (apiKey) {
        await handleOpenRouterChat(query, apiKey, model);
    } else {
        await handleLocalRuleMatching(query);
    }
}

// ------------------------------------------------------------
// CLOUD LLM (OPENROUTER) HANDLER WITH LIVE WAREHOUSE CONTEXT
// ------------------------------------------------------------
async function handleOpenRouterChat(userQuery, apiKey, model) {
    const data = lastData || window.lastDashboardData || {};
    const env = data.environment || {};
    const inv = data.inventory || {};
    const incs = (data.incidents || []).filter(i => i.status === 'OPEN' || i.status === 'ACKNOWLEDGED');

    const tempVal = env.temperature?.value != null ? Number(env.temperature.value).toFixed(1) : '25.0';
    const tempState = env.temperature?.state || 'SAFE';
    const humVal = env.humidity?.value != null ? Number(env.humidity.value).toFixed(0) : '55';
    const mktVal = data.mktTemp != null ? Number(data.mktTemp).toFixed(1) : tempVal;
    const potencyVal = data.vaccinePotencyPct != null ? data.vaccinePotencyPct : 100;

    // Show temporary thinking placeholder
    const container = document.getElementById('chatbot-messages');
    const thinkingEl = document.createElement('div');
    thinkingEl.className = 'chat-msg bot';
    thinkingEl.id = 'chatbot-thinking-indicator';
    thinkingEl.innerHTML = `<em>🤖 Consulting OpenRouter LLM (${model})...</em>`;
    container?.appendChild(thinkingEl);
    if (container) container.scrollTop = container.scrollHeight;

    // Construct live telemetry snapshot for LLM context
    const liveTelemetryContext = `
LIVE WAREHOUSE TELEMETRY SNAPSHOT (Real-Time IoT):
- Ambient Temperature: ${tempVal}°C (State: ${tempState}, Warning Ceiling: 30°C)
- Relative Humidity: ${humVal}% (State: ${env.humidity?.state || 'SAFE'})
- Mean Kinetic Temp (MKT): ${mktVal}°C
- Vaccine Potency: ${potencyVal}% (Batch BATCH-V2026)
- Shelf 1 (Vaccines): Capacity ${inv.shelf1?.pct != null ? inv.shelf1.pct : 100}%, Ultrasonic Depth: ${inv.shelf1?.distance != null ? inv.shelf1.distance : 3}cm, State: ${inv.shelf1?.state || 'FULL'}
- Shelf 2 (Narcotics): Capacity ${inv.shelf2?.pct != null ? inv.shelf2.pct : 100}%, Ultrasonic Depth: ${inv.shelf2?.distance != null ? inv.shelf2.distance : 3}cm, State: ${inv.shelf2?.state || 'FULL'}
- Operating Mode: ${data.operatingMode || 'NORMAL'}
- Active Incidents in Queue (${incs.length}):
${incs.map(i => `  * [${i.id}] Type: ${i.type}, Severity: ${i.severity}, Shelf: ${i.source}, Confidence: ${i.evidenceScore || 85}/100, Details: ${i.details}`).join('\n') || '  * None (All systems secure)'}
- Detected BLE Badges: ${(data.detectedDevices || []).map(d => `${d.workerId || d.name} (RSSI: ${d.rssi}dBm)`).join(', ') || 'W-104, W-105'}

PHARMACEUTICAL VAULT STANDARD OPERATING PROCEDURES (SOP KNOWLEDGE BASE):
- SOP-201: Cold-Chain Boundaries (2.0°C to 8.0°C for Vaccines. Excursion warning >30.0°C, Critical >32.0°C).
- SOP-301: Thermal Excursions (Calculate Arrhenius MKT degradation. Quarantine lot if potency <85%. Transfer to Backup Cryogenic Vault #2 within 15 mins).
- SOP-401: Authorized Pick Execution (Requires ERP task ticket + BLE RSSI > -70dBm verification).
- SOP-501: Unmonitored / Unauthorized Removal (Physical depth drop with NO task or BLE badge = Possible Theft. Lock turnstiles, activate Strobe Red LED (on4), preserve CCTV, file DEA Form 106).
- SOP-601: Task-Personnel Discrepancy (Wrong worker badge detected during pick. Requires Supervisor countersignature and accuracy penalty).
- SOP-701: Emergency Lockdown (Zero stock movements permitted. Any movement is flagged as RESTRICTED_STOCK_MOVEMENT breach).

ACTION DISPATCH SYNTAX:
If the user asks to assign a task, clear task, or set mode, you may include one of these actionable tags at the very end of your response:
- [ACTION: ASSIGN_TASK <workerId> <targetShelf> <count>] (e.g. [ACTION: ASSIGN_TASK W-104 SHELF_1 1])
- [ACTION: CLEAR_PICK]
- [ACTION: SET_MODE LOCKDOWN]
- [ACTION: SET_MODE NORMAL]
`;

    const systemMessage = {
        role: "system",
        content: `You are the PharmaVault AI Co-Pilot, an intelligent, authoritative assistant for an autonomous pharmaceutical storage warehouse. You have real-time access to live IoT sensor feeds, ultrasonic stock depth, BLE proximity tracking, and official SOP protocols.\n\nAnswer the operator's questions accurately, concisely, and professionally using the live snapshot below.\n\n${liveTelemetryContext}`
    };

    chatConversationHistory.push({ role: "user", content: userQuery });
    // Keep last 8 messages for context
    const messages = [systemMessage, ...chatConversationHistory.slice(-8)];

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": window.location.origin || "http://127.0.0.1:1880",
                "X-Title": "PharmaVault Smart Warehouse"
            },
            body: JSON.stringify({
                model: model,
                messages: messages,
                temperature: 0.3,
                max_tokens: 600
            })
        });

        thinkingEl.remove();

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            const errMsg = errData.error?.message || `HTTP ${response.status} ${response.statusText}`;
            appendBotMessage(`⚠️ **OpenRouter API Error:** ${errMsg}\n\n*Falling back to local rule-matching engine...*`);
            await handleLocalRuleMatching(userQuery);
            return;
        }

        const resData = await response.json();
        let aiReply = resData.choices?.[0]?.message?.content || "No response generated.";

        // Check and execute action tags
        if (aiReply.includes('[ACTION: ASSIGN_TASK')) {
            const match = aiReply.match(/\[ACTION:\s*ASSIGN_TASK\s+([^\s]+)\s+([^\s]+)\s*(\d+)?\]/i);
            if (match) {
                const w = match[1];
                const s = match[2];
                const c = parseInt(match[3] || 1, 10);
                postAction({ action: 'assign_task', workerId: w, targetShelf: s, expectedCount: c });
                showToast(`⚡ AI Auto-Dispatched: ${w} → ${s} (${c} box)`, 'success');
            }
            aiReply = aiReply.replace(/\[ACTION:[^\]]+\]/g, '').trim();
        } else if (aiReply.includes('[ACTION: CLEAR_PICK]')) {
            postAction({ action: 'clear_pick' });
            showToast('✅ AI Cleared Active Pick', 'info');
            aiReply = aiReply.replace(/\[ACTION:[^\]]+\]/g, '').trim();
        } else if (aiReply.includes('[ACTION: SET_MODE')) {
            const match = aiReply.match(/\[ACTION:\s*SET_MODE\s+([^\s]+)\]/i);
            if (match) {
                const m = match[1];
                postAction({ action: 'set_mode', mode: m });
                showToast(`🔒 AI Switched Mode to ${m}`, 'warning');
            }
            aiReply = aiReply.replace(/\[ACTION:[^\]]+\]/g, '').trim();
        }

        chatConversationHistory.push({ role: "assistant", content: aiReply });
        appendBotMessage(aiReply);

    } catch (err) {
        thinkingEl.remove();
        appendBotMessage(`⚠️ **Connection Error:** Could not reach OpenRouter (${err.message}). Using local rule engine.`);
        await handleLocalRuleMatching(userQuery);
    }
}

// ------------------------------------------------------------
// LOCAL HIGH-SPEED RULE MATCHING ENGINE (FALLBACK / OFFLINE)
// ------------------------------------------------------------
async function handleLocalRuleMatching(query) {
    const q = query.toLowerCase();
    const data = lastData || window.lastDashboardData || {};
    const env = data.environment || {};
    const inv = data.inventory || {};
    const incs = data.incidents || [];
    const activeIncs = incs.filter(i => i.status === 'OPEN' || i.status === 'ACKNOWLEDGED');

    const tempVal = env.temperature?.value != null ? Number(env.temperature.value).toFixed(1) : '25.0';
    const tempState = env.temperature?.state || 'SAFE';
    const humVal = env.humidity?.value != null ? Number(env.humidity.value).toFixed(0) : '55';
    const mktVal = data.mktTemp != null ? Number(data.mktTemp).toFixed(1) : tempVal;
    const potencyVal = data.vaccinePotencyPct != null ? data.vaccinePotencyPct : 100;

    await new Promise(r => setTimeout(r, 300));

    // 1. CLIMATE / TEMPERATURE / HUMIDITY / POTENCY
    if (q.includes('temp') || q.includes('climate') || q.includes('heat') || q.includes('spoil') || q.includes('humidity') || q.includes('potency') || q.includes('mkt')) {
        let statusIcon = tempState === 'CRITICAL' ? '🚨 CRITICAL' : tempState === 'WARNING' ? '⚠️ WARNING' : '✅ SAFE';

        appendBotMessage(`🌡️ **Environmental Climate & Cold-Chain Report:**\n\n• **Ambient Temperature:** \`${tempVal}°C\` (${statusIcon})\n• **Relative Humidity:** \`${humVal}%\`\n• **Mean Kinetic Temp (MKT):** \`${mktVal}°C\`\n• **Vaccine Potency Rating:** \`${potencyVal}%\` (Lot BATCH-V2026)\n\n*Regulatory Note:* Nominal storage limits are 2°C to 8°C for insulin vaccines (SOP-201). Warning ceiling is set to 30°C.`);
        return;
    }

    // 2. ACTIVE INCIDENTS / SECURITY / THEFT ALARMS
    if (q.includes('incident') || q.includes('alert') || q.includes('security') || q.includes('theft') || q.includes('breach') || q.includes('alarm')) {
        if (activeIncs.length === 0) {
            appendBotMessage(`🛡️ **Security Status: All Systems Secure**\n\nThere are currently **0 active incidents** in the queue. Health score is optimal (100%).`);
        } else {
            const incList = activeIncs.map(i => {
                const conf = i.evidenceScore != null ? i.evidenceScore : (i.confidence != null ? i.confidence : 85);
                return `• **[${i.id}]** \`${i.type}\` (${i.severity}) on ${i.source || 'Vault'}\n  *Details:* ${i.details || 'Stock delta deviation.'}\n  *Multi-Sensor Confidence:* \`${conf}/100\``;
            }).join('\n\n');

            appendBotMessage(`🚨 **Active Security Incidents (${activeIncs.length}):**\n\n${incList}\n\n*Recommended Action:* Use the **🤖 AI Forensic Report** button on the incident card to view RAG regulatory citations and export the FDA CAPA report.`);
        }
        return;
    }

    // 3. INVENTORY / STOCK LEVELS / SHELF CAPACITY
    if (q.includes('stock') || q.includes('shelf') || q.includes('shelves') || q.includes('inventory') || q.includes('capacity') || q.includes('distance')) {
        const s1 = inv.shelf1 || { pct: 100, distance: 3, state: 'FULL' };
        const s2 = inv.shelf2 || { pct: 100, distance: 3, state: 'FULL' };
        const sc = data.shelfConfig || { s1Id: 'Shelf 1', s2Id: 'Shelf 2' };

        appendBotMessage(`📦 **Live Inventory & Ultrasonic Depth Stream:**\n\n• **${sc.s1Id || 'Shelf 1 (Vaccines)'}:**\n  - Capacity: \`${s1.pct}%\` (${s1.state || 'FULL'})\n  - Ultrasonic Depth: \`${s1.distance} cm\`\n  - Active Batch: \`BATCH-V2026\`\n\n• **${sc.s2Id || 'Shelf 2 (Narcotics)'}:**\n  - Capacity: \`${s2.pct}%\` (${s2.state || 'FULL'})\n  - Ultrasonic Depth: \`${s2.distance} cm\`\n  - Active Batch: \`BATCH-N2026\``);
        return;
    }

    // 4. TASK DISPATCHING (NATURAL LANGUAGE COMMAND EXECUTION)
    if (q.includes('assign') || q.includes('dispatch') || (q.includes('pick') && (q.includes('w-') || q.includes('shelf')))) {
        let workerId = 'W-104';
        if (q.includes('w-105') || q.includes('junior')) workerId = 'W-105';
        else if (q.includes('w-101') || q.includes('admin')) workerId = 'W-101';

        let targetShelf = 'SHELF_1';
        if (q.includes('shelf 2') || q.includes('narcotics') || q.includes('bay 2')) targetShelf = 'SHELF_2';

        const matchQty = q.match(/(\d+)\s*(box|boxes|item|items|unit|units)?/);
        const count = matchQty ? parseInt(matchQty[1], 10) : 1;

        try {
            await postAction({ action: 'assign_task', workerId: workerId, targetShelf: targetShelf, expectedCount: count });
            appendBotMessage(`⚡ **Task Dispatched Successfully!**\n\n• **Assigned Worker:** \`${workerId}\`\n• **Target Location:** \`${targetShelf}\`\n• **Expected Quantity:** \`${count} box(es)\`\n\nPick-to-light indicators and BLE correlation tracking are now active for this ticket.`);
        } catch (err) {
            appendBotMessage(`⚠️ Failed to dispatch task: ${err.message}`);
        }
        return;
    }

    // 5. CLEAR TASK / RESET PICK
    if (q.includes('clear task') || q.includes('clear pick') || q.includes('reset task') || q.includes('finish pick')) {
        try {
            await postAction({ action: 'clear_pick' });
            appendBotMessage(`✅ **Active Pick Cleared.** System state returned to standby idle.`);
        } catch (err) {
            appendBotMessage(`⚠️ Could not clear task: ${err.message}`);
        }
        return;
    }

    // 6. OPERATING MODE SWITCHING
    if (q.includes('lockdown')) {
        try {
            await postAction({ action: 'set_mode', mode: 'LOCKDOWN' });
            appendBotMessage(`🔒 **LOCKDOWN Mode Activated!** All shelf movements are now strictly forbidden and monitored as security violations.`);
        } catch (err) {
            appendBotMessage(`⚠️ Mode switch error: ${err.message}`);
        }
        return;
    }

    if (q.includes('normal mode')) {
        try {
            await postAction({ action: 'set_mode', mode: 'NORMAL' });
            appendBotMessage(`🟢 **Operating Mode Restored to NORMAL.**`);
        } catch (err) {
            appendBotMessage(`⚠️ Mode switch error: ${err.message}`);
        }
        return;
    }

    // 7. SOP & REGULATORY KNOWLEDGE RETRIEVAL (RAG)
    if (q.includes('sop') || q.includes('protocol') || q.includes('rule') || q.includes('guideline') || q.includes('dea') || q.includes('fda')) {
        if (q.includes('theft') || q.includes('removal') || q.includes('unauthorized')) {
            appendBotMessage(`📖 **SOP-501: Unmonitored / Unauthorized Stock Removal (DEA Schedule II)**\n\n*Trigger:* Ultrasonic distance delta ≥ 5cm without active task or BLE badge presence.\n\n*Mandatory Actions:*\n1. Lock Vault Zone turnstiles immediately.\n2. Activate Strobe Red LED (\`bkl/LED = on4\`).\n3. Export synchronized 60-second CCTV footage.\n4. File Form DEA-106 (Report of Theft of Controlled Substances).`);
        } else if (q.includes('mismatch') || q.includes('junior') || q.includes('worker')) {
            appendBotMessage(`📖 **SOP-601: Task-Personnel Discrepancy Protocol**\n\n*Trigger:* Pick performed by a worker badge not authorized on the electronic ticket.\n\n*Mandatory Actions:*\n1. Halt item dispatch until Supervisor countersigns work order.\n2. Deduct 10 points from worker accuracy rating.\n3. Log deviation in shift GxP audit log.`);
        } else if (q.includes('temp') || q.includes('excursion') || q.includes('heat')) {
            appendBotMessage(`📖 **SOP-301: Thermal Excursion & MKT Degradation Protocol**\n\n*Trigger:* Ambient temperature > 30.0°C for ≥ 30 seconds.\n\n*Mandatory Actions:*\n1. Calculate Arrhenius degradation on active vaccine lot.\n2. If potency < 85%, quarantine lot.\n3. Emergency transfer to Backup Cryogenic Vault #2 within 15 minutes.`);
        } else {
            appendBotMessage(`📖 **Warehouse Standard Operating Procedures (SOP Manual):**\n\n• **SOP-201:** Cold-Chain Boundaries (2°C to 8°C for Vaccines)\n• **SOP-301:** Thermal Excursions & Arrhenius Potency Decay\n• **SOP-401:** Authorized Pick Execution & BLE Proximity Checks\n• **SOP-501:** Unmonitored Stock Removal & DEA Schedule II Theft\n• **SOP-601:** Personnel Badge Discrepancies\n• **SOP-701:** Emergency Lockdown Quarantine`);
        }
        return;
    }

    // 8. DEFAULT / GENERAL HELP
    appendBotMessage(`🤖 I can assist you with real-time operations. Here is what you can ask me:\n\n• **\"What is the temperature in the vaccine bay?\"** (Live Climate)\n• **\"Check for any active theft alerts\"** (Incident Triage)\n• **\"What is the stock percentage on Shelf 2?\"** (Inventory)\n• **\"Assign worker W-104 to Shelf 1\"** (Natural Language Dispatch)\n• **\"What is our SOP protocol for temperature excursions?\"** (RAG Knowledge)\n\n*(💡 Tip: Click ⚙️ to add your OpenRouter API Key for free-form Cloud LLM reasoning!)*`);
}

document.addEventListener('DOMContentLoaded', () => {
    // 1. Clock & Modals first
    try { updateClock(); setInterval(updateClock, 1000); } catch (e) {}
    try { setupModalEvents(); } catch (e) {}
    try { setupChatbotEvents(); } catch (e) {}

    // Attach Analytics HUD Buttons
    const btnHighSop = document.getElementById('btn-high-sop-shift');
    const btnExp = document.getElementById('btn-export-analytics');
    const btnRst = document.getElementById('btn-reset-analytics');
    if (btnHighSop) btnHighSop.addEventListener('click', simulateHighSopShift);
    if (btnExp) btnExp.addEventListener('click', exportShiftReport);
    if (btnRst) btnRst.addEventListener('click', resetShiftAnalytics);

    // 2. Fetch telemetry data
    try { fetchDashboard(); } catch (e) {}
    setInterval(fetchDashboard, REFRESH_INTERVAL);

    // 3. Init Charts defensively
    try { initCharts(); } catch (e) {}
});

