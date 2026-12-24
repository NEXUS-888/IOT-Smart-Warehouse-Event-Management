/**
 * Dashboard: polls the API, renders the panels and sends actions.
 * Data comes from Node-RED ("live") or from the engine running in this page ("demo").
 */
(function () {
    'use strict';
    const { html, shelfName, sentence, RULES } = Core;
    const $ = (id) => document.getElementById(id);
    const POLL_MS = { live: 3000, demo: 2000 };
    const HISTORY = 120;
    const SHELVES = [['SHELF_1', 'shelf1'], ['SHELF_2', 'shelf2']];

    const { store, wait } = Client;

    const state = {
        data: null, online: null, failure: '', latency: null,
        history: { temperature: [], humidity: [], shelf1: [], shelf2: [] },
        sound: false, knownCritical: null, tab: 'events', running: null, autorun: false, report: '', onConfirm: null
    };

    // ------------------------------------------------------------ data
    /** One request at a time. A call during a running request makes it load once more. */
    function refresh() {
        state.again = Boolean(state.loading);
        state.loading = state.loading || (async () => {
            try {
                do { state.again = false; await load(); } while (state.again);
            } finally { state.loading = null; }
        })();
        return state.loading;
    }
    async function load() {
        const started = performance.now();
        try {
            state.data = await Client.snapshot();
            state.latency = Math.round(performance.now() - started);
            state.online = true;
            record(state.data);
        } catch (error) {
            state.online = false;
            state.failure = error.message;
        }
        render();
    }

    function record(d) {
        const push = (name, v) => {
            if (v === null || v === undefined) return;
            state.history[name].push({ t: Date.now(), v: Number(v) });
            if (state.history[name].length > HISTORY) state.history[name].shift();
        };
        const online = (key) => !(d.sensorHealth || []).some((s) => s.key === key && s.status === 'OFFLINE');
        if (online('temperature')) push('temperature', d.environment.temperature.value);
        if (online('humidity')) push('humidity', d.environment.humidity.value);
        SHELVES.forEach(([, key]) => { if (d.inventory[key].distance !== null && online(key)) push(key, d.inventory[key].pct); });
    }

    /** Sends an action, shows the outcome and refreshes. */
    async function act(payload, { quiet = false } = {}) {
        const result = await Client.send(payload);
        if (!result.ok) toast(result.error, 'bad');
        else if (!quiet) toast(result.message, 'good');
        await refresh();
        return result;
    }

    // ------------------------------------------------------------ rendering helpers
    const cache = new WeakMap();
    /** Replaces markup only when it changed, so focus and hover survive a refresh. */
    function put(id, markup) {
        const el = $(id), text = String(markup);
        if (cache.get(el) === text) return;
        const focused = el.contains(document.activeElement) ? document.activeElement.dataset.key : null;
        el.innerHTML = text;
        cache.set(el, text);
        if (focused) el.querySelector(`[data-key="${CSS.escape(focused)}"]`)?.focus();
    }
    const LEVEL = { SAFE: 'good', FULL: 'good', ONLINE: 'good', INFO: 'good', WARNING: 'warn', MEDIUM: 'warn', LOW: 'warn', NO_DATA: 'idle', EMPTY: 'bad', HIGH: 'bad', CRITICAL: 'bad', OFFLINE: 'bad' };
    const ICON = { good: 'M3 8.5l3.2 3L13 4.8', warn: 'M8 3v6M8 12v.6', bad: 'M4 4l8 8M12 4l-8 8', idle: 'M4 8h8' };
    const mark = (level) => html`<svg class="mark ${level}" viewBox="0 0 16 16" aria-hidden="true"><path d="${ICON[level]}" /></svg>`;
    const tag = (code, text) => html`<span class="tag ${LEVEL[code] || 'idle'}">${mark(LEVEL[code] || 'idle')}${text || sentence(code)}</span>`;
    const ago = (t) => {
        const s = Math.max(0, Math.round((Date.now() - t) / 1000));
        return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : `${Math.floor(s / 3600)} h ago`;
    };
    const cm = (v) => (v === null || v === undefined ? 'no reading' : `${Number(v).toFixed(1)} cm`);
    const drug = (n) => { const c = (state.data || {}).shelfConfig || {}; return n === 1 ? c.s1Drug || 'Vaccines' : c.s2Drug || 'Narcotics'; };
    const empty = (text) => html`<p class="empty">${text}</p>`;

    // ------------------------------------------------------------ panels
    function render() {
        renderConnection();
        document.body.classList.toggle('stale', state.online === false);
        const d = state.data;
        if (!d) return;
        renderInstruments(d);
        renderDecision(d);
        renderIncidents(d);
        renderWorkers(d);
        renderTasks(d);
        renderCold(d);
        renderShift(d);
        renderLog(d);
        renderSystem(d);
        renderForms(d);
        renderAlerts(d);
        document.querySelectorAll('#mode-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === d.operatingMode)));
        document.body.dataset.mode = d.operatingMode;
        soundAlarm(d);
    }

    function renderConnection() {
        const demo = Client.isDemo;
        const el = $('connection');
        el.textContent = demo ? 'Demo data' : state.online ? `Connected, ${state.latency} ms` : state.online === false ? 'Not connected' : 'Connecting';
        el.className = `link status ${state.online ? (demo ? 'demo' : 'good') : state.online === false ? 'bad' : ''}`;
        const notice = $('notice');
        notice.hidden = !(demo || state.online === false);
        put('notice', state.online === false
            ? html`<span>${state.failure}</span><button type="button" class="link" data-do="retry">Try again</button><button type="button" class="link" data-do="open" data-dialog="dialog-connection">Connection settings</button>${!demo && location.protocol !== 'file:' && html`<button type="button" class="link" data-do="use-demo">Open the demo</button>`}`
            : html`<span>Demo: the sensors are simulated, and the project's Node-RED engine runs in this page. Nothing is sent to a server.</span>`);
        $('connection-info').textContent = demo ? 'Showing demo data.' : `Reading from ${Client.connection.base}.`;
        $('scenario-note').textContent = demo ? 'Each button plays a sequence of task, badge and sensor events.' : 'These send simulated events to the connected engine. They replace the tasks of that shelf and appear in its records.';
        $('twin-link').href = 'digital-twin.html' + (new URL(location.href).searchParams.has('demo') ? '?demo' : '');
    }

    const charts = {};
    function renderInstruments(d) {
        const env = d.environment;
        if (!charts.temperature) buildInstruments();
        const fill = (key, value, unit, level, foot) => {
            put(`value-${key}`, value === null || value === undefined ? html`<span class="none">No data</span>` : html`${value}<small>${unit}</small>`);
            put(`tag-${key}`, level);
            put(`foot-${key}`, foot);
        };
        const offline = (key) => (d.sensorHealth || []).some((s) => s.key === key && s.status === 'OFFLINE');
        const level = (key, code) => (offline(key) ? tag('OFFLINE') : tag(code));

        const reasons = d.health.deductions || [];
        const score = d.health.score;
        fill('health', score, '/100', tag(score >= 80 ? 'SAFE' : score >= 50 ? 'WARNING' : 'CRITICAL', score >= 80 ? 'Good' : score >= 50 ? 'Attention' : 'Critical'),
            reasons.length ? html`<ul class="reasons">${reasons.map((r) => html`<li>${r}</li>`)}</ul>` : 'No deductions');

        const t = env.temperature, h = env.humidity;
        fill('temperature', t.value === null ? null : t.value.toFixed(1), '°C', t.value === null ? tag('NO_DATA') : level('temperature', t.state), `Warning ${t.warningLimit} °C, critical ${t.criticalLimit} °C`);
        fill('humidity', h.value === null ? null : Math.round(h.value), '%', h.value === null ? tag('NO_DATA') : level('humidity', h.state), `Warning ${h.warningLimit} %, critical ${h.criticalLimit} %`);
        SHELVES.forEach(([, key], i) => {
            const s = d.inventory[key];
            const none = s.distance === null;
            fill(key, none ? null : s.pct, '%', none ? tag('NO_DATA') : level(key, s.state), html`<span class="boxes" aria-hidden="true">${Array.from({ length: 10 }, (_, n) => html`<i class="${n < Math.round((none ? 0 : s.pct) / 10) ? 'on' : ''}"></i>`)}</span>${drug(i + 1)}, ${none ? 'no reading' : `${cm(s.distance)} to stock`}`);
        });
        Object.keys(charts).forEach((key) => charts[key].update(state.history[key]));
    }

    function buildInstruments() {
        const tile = (key, title) => html`
            <article class="tile" id="tile-${key}">
                <header><h3>${title}</h3><span id="tag-${key}"></span></header>
                <p class="reading" id="value-${key}"></p>
                ${key !== 'health' && html`<div id="chart-${key}"></div>`}
                <footer id="foot-${key}"></footer>
            </article>`;
        put('instruments', html`${[['health', 'Warehouse health'], ['temperature', 'Temperature'], ['humidity', 'Humidity'], ['shelf1', 'Shelf 1 stock'], ['shelf2', 'Shelf 2 stock']].map(([k, t]) => tile(k, t))}`);
        const limitsOf = (name) => () => {
            const e = state.data.environment[name];
            return [{ value: e.warningLimit, kind: 'warn' }, { value: e.criticalLimit, kind: 'bad' }];
        };
        const around = (values, limits) => [Math.floor(Math.min(...values, ...limits) - 2), Math.ceil(Math.max(...values, ...limits) + 2)];
        const host = (key) => $(`chart-${key}`);
        charts.temperature = new TimeChart(host('temperature'), { label: 'Temperature', unit: '°C', digits: 1, domain: around, limits: limitsOf('temperature') });
        charts.humidity = new TimeChart(host('humidity'), { label: 'Humidity', unit: '%', digits: 0, domain: () => [0, 100], limits: limitsOf('humidity') });
        SHELVES.forEach(([, key], i) => { charts[key] = new TimeChart(host(key), { label: `Shelf ${i + 1} stock level`, unit: '%', digits: 0, domain: () => [0, 100] }); });
    }

    function renderDecision(d) {
        const last = d.lastDecision;
        const waiting = (d.pendingMovements || [])[0];
        const checking = waiting && html`<p class="checking">Stock left ${shelfName(waiting.shelf)}. Checking badges: a scan that began after the movement decides.</p>`;
        if (!last) {
            put('decision', checking || empty('No stock has moved yet. Run a scenario above to see how the engine decides.'));
        } else {
            const ok = last.severity === 'INFO';
            const taskOk = last.task && last.worker === last.task.workerId;
            const step = (level, label, value) => html`<li>${mark(level)}<span>${label}</span><b>${value}</b></li>`;
            const badge = last.worker ? `${last.worker}, ${last.clearance ? 'has access' : 'no access'}` : last.presenceKnown === false ? 'Could not be checked' : 'None nearby';
            const sum = (last.evidence || []).map((e) => `${e.fact.toLowerCase()} ${e.points}`).join(', ');
            put('decision', html`${checking}
                <div class="verdict ${LEVEL[last.severity] || 'idle'}">
                    <p class="verdict-title">${sentence(last.result)}</p>
                    <p>${last.details}</p>
                    <p class="verdict-meta"><time>${new Date(last.at).toLocaleTimeString()}</time>${last.waitedMs >= 2500 && html`<span>Decided after ${Math.round(last.waitedMs / 1000)} s, when the badges were known</span>`}${!ok && html`<span>Evidence score ${last.evidenceScore}/100${sum && `: ${sum}`}</span>`}</p>
                </div>
                <ol class="trace">
                    ${step('idle', 'Movement', `${shelfName(last.shelf)}, ${cm(last.previousDistance)} to ${cm(last.currentDistance)}${last.boxes ? `, about ${last.boxes} ${last.boxes === 1 ? 'box' : 'boxes'}` : ''}`)}
                    ${step(last.mode === 'NORMAL' ? 'good' : last.mode === 'LOCKDOWN' ? 'bad' : 'warn', 'Mode', sentence(last.mode))}
                    ${step(last.task ? 'good' : 'bad', 'Task', last.task ? `${last.task.taskId}, ${last.task.workerId}` : 'None for this shelf')}
                    ${step(last.presenceKnown === false ? 'warn' : !last.worker ? 'bad' : taskOk || (!last.task && last.clearance) ? 'good' : 'bad', 'Badge', badge)}
                </ol>`);
        }
        const counts = d.decisionStats || {};
        put('rules', html`${RULES.map((r) => html`
            <tr class="${last && last.result === r.result ? 'current' : ''}">
                <td>${r.mode}</td><td>${r.task}</td><td>${r.badge}</td>
                <td>${mark(LEVEL[r.severity])}${sentence(r.result)}</td><td class="num">${counts[r.result] || 0}</td>
            </tr>`)}`);
    }

    function renderIncidents(d) {
        const rank = { CRITICAL: 0, HIGH: 1, WARNING: 2, MEDIUM: 2 };
        const open = d.incidents.filter((i) => i.status !== 'RESOLVED').sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3) || b.openedAt - a.openedAt);
        const resolved = d.incidents.length - open.length;
        $('incident-count').textContent = open.length;
        put('incidents', open.length ? html`${open.map((i) => html`
            <li class="${LEVEL[i.severity]}">
                <div class="incident-head">${tag(i.severity)}<span class="mono">${i.id}</span><time>${ago(i.openedAt)}</time></div>
                <h3>${sentence(i.type)}</h3>
                <p>${i.details}</p>
                <div class="buttons">
                    ${i.status === 'OPEN' ? html`<button type="button" class="btn small" data-do="ack" data-id="${i.id}" data-key="ack-${i.id}">Acknowledge</button>` : html`<span class="muted">Acknowledged</span>`}
                    <button type="button" class="btn small" data-do="resolve" data-id="${i.id}" data-key="res-${i.id}">Resolve</button>
                    <button type="button" class="link" data-do="report" data-id="${i.id}" data-key="rep-${i.id}">Report</button>
                </div>
            </li>`)}` : html`<li class="none">${empty(resolved ? `Nothing open. ${resolved} resolved this shift.` : 'Nothing open.')}</li>`);
    }

    function renderWorkers(d) {
        const near = Core.nearbyWorkers(d);
        put('workers', html`${d.bleWhitelist.map((w) => {
            const access = (shelf) => {
                const on = (w.allowedShelves || []).includes(shelf);
                return html`<td><button type="button" class="switch" role="switch" aria-checked="${String(on)}" aria-label="${w.workerId}, access to ${shelfName(shelf)}" data-do="access" data-worker="${w.workerId}" data-shelf="${shelf}" data-key="${w.workerId}-${shelf}"><i></i><span>${on ? 'Allowed' : 'Blocked'}</span></button></td>`;
            };
            return html`<tr>
                <th scope="row"><span class="mono">${w.workerId}</span><small>${w.customName || ''}</small></th>
                <td>${near.has(w.workerId) ? html`${mark('good')}Nearby<small class="mono">${near.get(w.workerId)} dBm</small>` : html`<span class="muted">Not detected</span>`}</td>
                ${access('SHELF_1')}${access('SHELF_2')}
                <td class="num"><button type="button" class="link" data-do="remove-worker" data-worker="${w.workerId}" data-key="rm-${w.workerId}" aria-label="Remove ${w.workerId}">Remove</button></td>
            </tr>`;
        })}`);
        const strangers = (d.detectedDevices || []).filter((x) => x.active && !x.registered);
        put('unregistered', strangers.length ? html`
            <h3 class="sub">Unregistered devices nearby</h3>
            <ul class="rows">${strangers.slice(0, 6).map((x) => html`
                <li><span>${x.name || 'Unknown device'}<small class="mono">${x.mac}</small></span><span class="mono">${x.rssi} dBm</span>
                <button type="button" class="link" data-do="register-device" data-mac="${x.mac}" data-key="reg-${x.mac}">Register</button></li>`)}</ul>` : '');
    }

    function renderTasks(d) {
        const tasks = d.activePicks || [];
        $('task-count').textContent = tasks.length;
        $('clear-tasks').hidden = tasks.length < 2;
        put('tasks', tasks.length ? html`${tasks.map((t) => html`
            <li><span class="mono">${t.taskId}</span><span>${t.workerId} to ${shelfName(t.targetShelf || t.shelfId)}<small>Quantity ${t.expectedCount || 1}, assigned ${ago(t.assignedAt)}</small></span>
            <button type="button" class="link" data-do="cancel-task" data-id="${t.taskId}" data-key="${t.taskId}" aria-label="Cancel ${t.taskId}">Cancel</button></li>`)}`
            : html`<li class="none">${empty('No active tasks. Stock that moves now counts as unplanned.')}</li>`);
    }

    function renderCold(d) {
        const potency = d.vaccinePotencyPct;
        const level = potency >= 95 ? 'good' : potency >= 85 ? 'warn' : 'bad';
        put('cold', html`
            <dl class="figures">
                <div><dt>Estimated vaccine potency</dt><dd>${potency}<small>%</small></dd></div>
                <div><dt>Mean kinetic temperature</dt><dd>${d.mktTemp === null ? html`<span class="none">No data</span>` : html`${d.mktTemp.toFixed(1)}<small>°C</small>`}</dd></div>
            </dl>
            <div class="meter" role="img" aria-label="Potency ${potency} percent, quarantine below 85 percent"><i class="${level}" style="width:${potency}%"></i><b style="left:85%"></b></div>
            <p class="hint">${level === 'good' ? 'Quarantine below 85 %.' : level === 'warn' ? 'Potency has been lost and does not come back.' : 'Below 85 %: quarantine this batch.'} Loss is accelerated for the demo.${potency < 100 && html` <button type="button" class="link" data-do="new-batch">Start new batch</button>`}</p>`);
    }

    function renderShift(d) {
        const workers = Object.entries(d.workerStats || {});
        const sum = (f) => workers.reduce((n, [, w]) => n + (f(w) || 0), 0);
        const picks = sum((w) => w.authorizedPicks);
        const mismatches = sum((w) => w.personnelMismatches);
        const total = picks + mismatches + sum((w) => w.unplannedMovements);
        const samples = sum((w) => w.dwellSamples);
        const pct = (n) => (total ? html`${Math.round((100 * n) / total)}<small>%</small>` : html`<span class="none">No data</span>`);
        put('shift', html`
            <dl class="figures four">
                <div><dt>Verified picks</dt><dd>${picks}</dd></div>
                <div><dt>Procedure followed</dt><dd>${pct(picks)}</dd></div>
                <div><dt>Wrong worker</dt><dd>${pct(mismatches)}</dd></div>
                <div><dt>Badge to pick</dt><dd>${samples ? html`${Math.round(sum((w) => w.totalDwellSec) / samples)}<small>s</small>` : html`<span class="none">No data</span>`}</dd></div>
            </dl>
            ${workers.length ? html`<div class="scroll-x"><table>
                <thead><tr><th scope="col">Worker</th><th scope="col">Procedure followed</th><th scope="col" class="num">Picks</th><th scope="col" class="num">Mismatches</th><th scope="col" class="num">Unplanned</th></tr></thead>
                <tbody>${workers.map(([id, w]) => html`<tr>
                    <th scope="row" class="mono">${id}</th>
                    <td><span class="bar"><i style="width:${w.accuracyPct}%"></i></span><span class="mono">${w.accuracyPct} %</span></td>
                    <td class="num">${w.authorizedPicks}</td><td class="num">${w.personnelMismatches}</td><td class="num">${w.unplannedMovements}</td></tr>`)}</tbody>
            </table></div>` : empty('No worker activity in this shift.')}`);
    }

    function renderLog(d) {
        document.querySelectorAll('#log-tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab)));
        const table = (heads, rows, none) => (rows.length ? html`<table><thead><tr>${heads.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead><tbody>${rows}</tbody></table>` : empty(none));
        const views = {
            events: () => table(['Time', 'Event', 'Source', 'Detail'], d.eventLog.slice(0, 40).map((e) => {
                const x = e.data || {};
                const detail = x.previousDistance !== undefined ? `${cm(x.previousDistance)} to ${cm(x.currentDistance)}`
                    : x.previousState ? `${sentence(x.previousState)} to ${sentence(x.currentState).toLowerCase()}` : x.durationMs ? `${Math.round(x.durationMs / 1000)} s` : '';
                // A movement is neutral by itself. The decision that follows it carries the judgement.
                const level = /^INVENTORY_(DE|IN)CREASE$/.test(e.eventType) ? 'idle' : LEVEL[e.severity] || 'idle';
                return html`<tr><td class="mono">${e.time}</td><td>${mark(level)}${sentence(e.eventType)}</td><td>${shelfName(e.source)}</td><td class="mono">${detail}</td></tr>`;
            }), 'No events yet.'),
            movements: () => table(['Time', 'Shelf', 'Before', 'After', 'Change', 'Recorded as'], d.tamperHistory.map((m) => html`<tr>
                <td class="mono">${m.time}</td><td>${m.shelf}</td><td class="mono">${cm(m.previous)}</td><td class="mono">${cm(m.current)}</td>
                <td class="mono">${m.delta === null ? '' : (m.delta > 0 ? '+' : '') + m.delta.toFixed(1) + ' cm'}</td><td>${sentence(m.eventType || m.status)}</td></tr>`), 'No stock has moved yet.'),
            orders: () => table(['Order', 'Item', 'Shelf', 'Boxes', 'Status'], d.reorderPOs.map((o) => html`<tr>
                <td class="mono">${o.poId}</td><td>${o.item}</td><td>${shelfName(o.shelf)}</td><td class="mono">${o.neededQty}</td><td>${o.status === 'FULFILLED' ? 'Restocked' : 'Open'}</td></tr>`), 'No reorders. One is created when a shelf runs low.')
        };
        put('log', views[state.tab]());
    }

    function renderSystem(d) {
        put('sensors', html`${d.sensorHealth.map((s) => html`<li><span>${s.sensor}</span>${tag(s.status)}<small class="mono">${s.lastSeen ? ago(s.lastSeen) : ''}</small></li>`)}`);
        const demo = Client.isDemo;
        put('system-facts', html`
            <div><dt>Status LED</dt><dd>${{ ALERT: 'Red, alert', CHECK: 'Both, checking badges' }[d.led] || 'Green, safe'}</dd></div>
            <div><dt>E-mail alerts</dt><dd>${alertSummary(d)}</dd></div>
            <div><dt>Broker</dt><dd>${demo ? 'Not used in the demo' : 'broker.emqx.io'}</dd></div>
            <div><dt>API response</dt><dd class="mono">${demo ? 'In browser' : `${state.latency} ms`}</dd></div>`);
    }

    function alertSummary(d) {
        const { recipients = [], delivery } = d.alertEmail || {};
        if (Core.mailProblem(delivery)) return 'Last e-mail failed';
        return recipients.length ? `To ${recipients.length} ${recipients.length === 1 ? 'address' : 'addresses'}` : 'Off';
    }
    function renderAlerts(d) {
        const { recipients = [], pending, delivery } = d.alertEmail || {};
        put('alert-list', recipients.length ? html`${recipients.map((r) => html`
            <li><span class="mono">${r.address}</span><button type="button" class="link" data-do="alert-remove" data-id="${r.id}" data-key="mail-${r.id}" aria-label="Stop alerts to ${r.address}">Remove</button></li>`)}` : html`<li class="none">${empty('No address yet. Alerts appear on this page only.')}</li>`);
        $('alert-add').hidden = Boolean(pending);
        $('alert-confirm').hidden = !pending;
        $('alert-test').hidden = !recipients.length;
        if (pending) $('alert-code-label').textContent = `Code from the e-mail to ${pending.address}`;
        const problem = Core.mailProblem(delivery);
        const mail = Client.isDemo && state.outbox;
        const progress = !delivery || Date.now() - delivery.at > 600000 ? '' : delivery.state === 'SENDING' ? 'Sending the e-mail.' : delivery.state === 'SENT' && !mail ? 'The e-mail was sent. If it does not arrive, look in the spam folder.' : '';
        put('alert-status', html`${state.alertNote && !(problem && state.alertNote.ok) && html`<p class="${state.alertNote.ok ? '' : 'bad'}">${state.alertNote.text}</p>`}
            ${problem ? html`<p class="bad">${problem}</p>` : progress && html`<p class="hint">${progress}</p>`}
            ${mail && html`<p class="hint">The demo cannot send e-mail. This is the message:</p><pre tabindex="0">${`To: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}`}</pre>`}`);
    }
    /** Actions of the alert dialog. The outcome is shown inside it, because a toast would be behind it. */
    async function alertAction(payload) {
        const result = await Client.send(payload);
        state.alertNote = { ok: result.ok, text: result.ok ? result.message : result.error };
        if (Client.isDemo) state.outbox = (await Client.demo()).outbox;
        await refresh();
        return result.ok;
    }

    function renderForms(d) {
        const c = d.shelfConfig || {};
        put('task-worker', html`<option value="AUTO">Nearest worker</option>${d.bleWhitelist.map((w) => html`<option value="${w.workerId}">${w.workerId}, ${w.customName || 'worker'}</option>`)}`);
        put('task-shelf', html`<option value="SHELF_1">${c.s1Id || 'Shelf 1'}, ${drug(1)}</option><option value="SHELF_2">${c.s2Id || 'Shelf 2'}, ${drug(2)}</option><option value="ALL">Both shelves</option>`);
        put('calibration', html`${SHELVES.map(([, key], i) => {
            const s = d.inventory[key];
            return html`<div class="calibrate"><h3>Shelf ${i + 1}<small class="mono">now ${cm(s.distance)}</small></h3>
                <button type="button" class="btn" data-do="calibrate" data-topic="s${i + 1}_full" data-key="c${i}f">Set as full<small class="mono">${cm(s.minDepth)}</small></button>
                <button type="button" class="btn" data-do="calibrate" data-topic="s${i + 1}_empty" data-key="c${i}e">Set as empty<small class="mono">${cm(s.maxDepth)}</small></button></div>`;
        })}`);
    }

    // ------------------------------------------------------------ alarm sound: once per new critical incident
    let audio = null;
    function soundAlarm(d) {
        const critical = d.incidents.filter((i) => i.status === 'OPEN' && i.severity === 'CRITICAL').map((i) => i.id);
        const fresh = state.knownCritical && critical.some((id) => !state.knownCritical.has(id));
        state.knownCritical = new Set([...(state.knownCritical || []), ...critical]);
        if (fresh && state.sound) beep();
    }
    function beep() {
        audio = audio || new AudioContext();
        [880, 660, 880].forEach((frequency, i) => {
            const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + i * 0.22;
            osc.frequency.value = frequency;
            gain.gain.setValueAtTime(0.12, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
            osc.connect(gain).connect(audio.destination);
            osc.start(t);
            osc.stop(t + 0.2);
        });
    }

    // ------------------------------------------------------------ scenarios
    const quiet = { quiet: true };
    const ui = { act: (payload) => act(payload, quiet), data: () => state.data, wait };
    async function heat() {
        const engine = await Client.demo();
        engine.setRoom({ temperature: 34.5 });
        toast('Cooling failure started. A spoilage incident opens after 20 s above the critical limit.');
        await wait(38000);
        engine.resetRoom();
    }
    function renderScenarios() {
        const list = Object.entries(Scenarios.LIST).map(([name, s]) => [name, s.label]);
        if (Client.isDemo) list.push(['heat', 'Cooling failure']);
        put('scenario-buttons', html`${list.map(([name, label]) => html`<button type="button" class="btn ${state.running === name ? 'running' : ''}" data-do="scenario" data-name="${name}" data-key="s-${name}" ${state.running ? new Core.SafeHtml('disabled') : ''}>${label}</button>`)}
            <button type="button" class="btn quiet" data-do="autorun" data-key="autorun" aria-pressed="${String(state.autorun)}">${state.autorun ? 'Stop autoplay' : 'Autoplay'}</button>`);
        $('run-shift').disabled = Boolean(state.running);
    }
    async function runScenario(name, job) {
        if (state.running || !state.data) return;
        state.running = name;
        renderScenarios();
        try { await job(); } finally { state.running = null; renderScenarios(); }
    }
    async function autoplay() {
        const names = ['authorized', 'authorized', 'mismatch', 'authorized', 'unplanned', 'authorized', 'theft', 'access'];
        for (let i = 0; state.autorun; i = (i + 1) % names.length) {
            await runScenario(names[i], () => Scenarios.play(names[i], ui));
            await wait(1500);
        }
    }
    async function shift() {
        if (await Scenarios.shift(ui)) toast('Shift finished: 9 authorized picks and 1 wrong worker.', 'good');
    }

    // ------------------------------------------------------------ explanations
    const TOPICS = {
        decision: ['How a decision is made', [
            'A distance sensor above each shelf reports how far away the stock is. A change of 5 cm or more counts once two readings agree, so a hand in front of the sensor is ignored.',
            'On a removal the engine looks up the operating mode, the tasks for the shelf and the registered badges detected from 15 seconds before the movement. The first matching rule gives the result.',
            'A badge can be scanned a moment too late. When the badge that matters is missing, the engine waits for a scan that began after the movement, for 10 seconds at most. Both LEDs are on during that time.',
            'Critical results turn the status LED red until someone resolves the incident.'], (d) => d.lastDecision],
        incidents: ['Incidents', [
            'An incident opens for every movement that is not an authorized pick, for a critical temperature or humidity that lasts 20 seconds, and for a sensor that stops reporting. When the whole ESP32 goes silent, that is one incident.',
            'Acknowledge means someone is looking at it. Resolve closes it. Sensor and climate incidents close by themselves when the reading recovers.'], (d) => d.incidents.slice(0, 2)],
        workers: ['Workers and badges', [
            'Each worker carries a Bluetooth badge. The ESP32 scans for 3 seconds at a time and reports what it finds. A badge counts as nearby for 15 seconds after it was last seen.',
            'Access decides what happens when stock moves without a task: a worker with access causes an unplanned movement, one without access a critical incident. Phones and other unregistered devices are ignored.',
            'One scanner covers both shelves, so the badge shows who is in the room, not which shelf they stand at.'], (d) => ({ workers: d.bleWhitelist, detected: d.detectedDevices })],
        cold: ['Cold chain', [
            'Mean kinetic temperature (MKT) sums up a series of temperatures in one value that weights heat more strongly than a plain average, following USP <1079>. Here it covers the last 20 readings.',
            'Potency is an estimate based on the Arrhenius equation. The rate is accelerated so that an excursion is visible within seconds. It is not a stability claim about a real product.'], (d) => ({ mktTemp: d.mktTemp, vaccinePotencyPct: d.vaccinePotencyPct, temperature: d.environment.temperature })],
        system: ['System', [
            'The ESP32 publishes readings to a public MQTT broker. Node-RED subscribes, runs the engine and serves this dashboard through an HTTP API. A WebSocket signal tells the page when something happened.',
            'A shelf sensor counts as offline after 10 seconds without a reading, the climate sensor after 15 and the badge scanner after 30.'], (d) => d.sensorHealth]
    };
    function explain(topic) {
        const [title, paragraphs, pick] = TOPICS[topic];
        $('text-title').textContent = title;
        put('text-body', html`${paragraphs.map((p) => html`<p>${p}</p>`)}<h3 class="sub">Live data</h3><pre tabindex="0">${JSON.stringify(state.data ? pick(state.data) : null, null, 2)}</pre>`);
        $('copy-report').hidden = true;
        $('dialog-text').showModal();
    }
    function showReport(id) {
        const incident = state.data.incidents.find((i) => i.id === id);
        if (!incident) return;
        state.report = Core.buildReport(incident);
        $('text-title').textContent = `Report for ${id}`;
        put('text-body', html`<pre tabindex="0">${state.report}</pre>`);
        $('copy-report').hidden = false;
        $('dialog-text').showModal();
    }

    // ------------------------------------------------------------ dialogs and messages
    function toast(message, kind = '') {
        const el = document.createElement('p');
        el.className = `toast ${kind}`;
        el.textContent = message;
        $('toasts').append(el);
        while ($('toasts').children.length > 3) $('toasts').firstElementChild.remove();
        setTimeout(() => el.remove(), kind === 'bad' ? 7000 : 4000);
    }
    function confirmFirst(title, text, button, action) {
        $('confirm-title').textContent = title;
        $('confirm-text').textContent = text;
        $('confirm-ok').textContent = button;
        state.onConfirm = action;
        $('dialog-confirm').showModal();
    }
    function download(name, text) {
        const link = Object.assign(document.createElement('a'), { download: name, href: URL.createObjectURL(new Blob([text], { type: 'application/json' })) });
        link.click();
        URL.revokeObjectURL(link.href);
    }
    function useDemo() {
        const url = new URL(location.href);
        url.searchParams.set('demo', '');
        location.href = url.href;
    }

    // ------------------------------------------------------------ actions, by data-do name
    const handlers = {
        mode: (el) => {
            if (el.dataset.mode === state.data?.operatingMode) return;
            const go = () => act({ action: 'set_mode', mode: el.dataset.mode });
            if (el.dataset.mode !== 'LOCKDOWN') return go();
            confirmFirst('Start lockdown?', 'Every stock movement will be a critical incident, even with a valid task.', 'Start lockdown', go);
        },
        open: (el) => {
            if (el.dataset.dialog === 'dialog-calibrate' && state.data) SHELVES.forEach(([, key], i) => { $(`boxes-${i + 1}`).value = state.data.inventory[key].boxes; });
            if (el.dataset.dialog === 'dialog-alerts') { state.alertNote = null; state.outbox = null; if (state.data) renderAlerts(state.data); }
            $(el.dataset.dialog).showModal();
        },
        close: (el) => el.closest('dialog').close(),
        confirm: (el) => { el.closest('dialog').close(); state.onConfirm(); },
        retry: () => refresh(),
        'use-demo': useDemo,
        sound: (el) => {
            state.sound = !state.sound;
            el.setAttribute('aria-pressed', String(state.sound));
            el.textContent = state.sound ? 'Sound on' : 'Sound off';
            if (state.sound) beep();
        },
        assistant: () => Assistant.toggle(),
        explain: (el) => explain(el.dataset.topic),
        scenario: (el) => runScenario(el.dataset.name, el.dataset.name === 'heat' ? heat : () => Scenarios.play(el.dataset.name, ui)),
        autorun: () => { state.autorun = !state.autorun; renderScenarios(); if (state.autorun) autoplay(); },
        'run-shift': () => runScenario('shift', shift),
        ack: (el) => act({ action: 'acknowledge_incident', incidentId: el.dataset.id }),
        resolve: (el) => act({ action: 'resolve_incident', incidentId: el.dataset.id }),
        report: (el) => showReport(el.dataset.id),
        'copy-report': async () => {
            try { await navigator.clipboard.writeText(state.report); toast('Report copied', 'good'); }
            catch { toast('The browser blocked copying. Select the text instead.', 'bad'); }
        },
        access: (el) => act({ action: 'toggle_shelf_access', workerId: el.dataset.worker, shelf: el.dataset.shelf }),
        'remove-worker': (el) => confirmFirst(`Remove ${el.dataset.worker}?`, 'Their badge will no longer be recognised and their tasks are cancelled.', 'Remove worker', () => act({ action: 'remove_worker', workerId: el.dataset.worker })),
        'register-device': (el) => { $('worker-mac').value = el.dataset.mac; $('dialog-worker').showModal(); $('worker-id').focus(); },
        'cancel-task': (el) => act({ action: 'clear_pick', taskId: el.dataset.id }),
        'clear-tasks': () => act({ action: 'clear_pick' }),
        calibrate: (el) => act({ action: 'calibrate', topic: el.dataset.topic }),
        'alert-remove': (el) => alertAction({ action: 'remove_alert_email', id: el.dataset.id }),
        'alert-cancel': async () => { await alertAction({ action: 'cancel_alert_email' }); state.alertNote = null; state.outbox = null; renderAlerts(state.data); $('alert-address').focus(); },
        'alert-test': () => alertAction({ action: 'test_alert_email' }),
        'new-batch': () => act({ action: 'start_new_batch' }),
        tab: (el) => { state.tab = el.dataset.tab; if (state.data) renderLog(state.data); },
        export: () => {
            if (!state.data) return;
            const { health, operatingMode, incidents, workerStats, shelfStats, decisionStats, inventory, environment, eventLog } = state.data;
            download(`shift-report-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify({
                createdAt: new Date().toISOString(), source: Client.isDemo ? 'simulated demo data' : Client.connection.base,
                health, operatingMode, decisionStats, workerStats, shelfStats, inventory, environment, incidents, eventLog
            }, null, 2));
        },
        'reset-shift': () => confirmFirst('Reset shift statistics?', 'Worker, shelf and rule counts start again at zero. Incidents and logs are kept.', 'Reset statistics', () => act({ action: 'reset_analytics' })),
        'apply-limit': async (el) => {
            const limit = Number(el.dataset.limit);
            const first = await act({ action: 'calibrate', topic: 'twarn', value: limit }, quiet);
            if (first.ok && (await act({ action: 'calibrate', topic: 'tcrit', value: limit + 2 }, quiet)).ok) {
                put('fda-result', html`<p>Limits set to ${limit} °C and ${limit + 2} °C.</p>`);
            }
        },
        'remove-key': (el) => { Assistant.setKey(''); el.closest('dialog').close(); toast('OpenRouter key removed'); },
        'chat-suggestion': (el) => Assistant.ask(el.textContent),
        'chat-action': (el) => Assistant.confirm(el)
    };
    document.addEventListener('click', (event) => {
        const el = event.target.closest('[data-do]');
        if (el && !el.disabled) handlers[el.dataset.do](el);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !document.querySelector('dialog[open]') && !$('assistant').hidden) Assistant.toggle();
    });

    // ------------------------------------------------------------ forms
    $('task-form').addEventListener('submit', (event) => {
        const f = new FormData(event.target);
        act({ action: 'assign_task', workerId: f.get('workerId'), targetShelf: f.get('targetShelf'), expectedCount: Number(f.get('expectedCount')) });
    });
    $('worker-form').addEventListener('submit', (event) => {
        const f = new FormData(event.target);
        act({ action: 'register_worker', mac: f.get('mac'), workerId: f.get('workerId'), name: f.get('name') || undefined, allowedShelves: ['SHELF_1', 'SHELF_2'].filter((s) => f.get(s)) });
        event.target.reset();
    });
    $('alert-add').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (await alertAction({ action: 'add_alert_email', email: $('alert-address').value.trim() })) { $('alert-address').value = ''; $('alert-code').focus(); }
    });
    $('alert-confirm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const ok = await alertAction({ action: 'confirm_alert_email', code: $('alert-code').value });
        $('alert-code').value = '';
        if (ok) { state.outbox = null; renderAlerts(state.data); }
    });
    $('boxes-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const f = new FormData(event.target);
        for (const [shelf] of SHELVES) if (!(await act({ action: 'set_boxes', shelf, boxes: Number(f.get(shelf)) }, quiet)).ok) return;
        event.target.closest('dialog').close();
        toast('Box counts saved', 'good');
    });
    $('connection-form').addEventListener('submit', (event) => {
        const f = new FormData(event.target);
        const base = f.get('base').trim().replace(/\/+$/, '');
        store.set('warehouse_base', base);
        store.set('warehouse_key', f.get('key'));
        const url = new URL(location.href);
        url.searchParams.delete('demo');
        event.preventDefault();
        if (url.href === location.href) location.reload(); else location.href = url.href;
    });
    $('fda-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const name = $('fda-drug').value.trim();
        put('fda-result', html`<p>Looking up ${name}</p>`);
        try {
            const query = `openfda.generic_name:"${name.replace(/["\\]/g, '')}" AND _exists_:storage_and_handling`;
            const res = await fetch(`https://api.fda.gov/drug/label.json?limit=1&search=${encodeURIComponent(query)}`);
            if (res.status === 404) return put('fda-result', html`<p>No FDA label with storage information for ${name}. Try the generic name.</p>`);
            if (!res.ok) throw new Error();
            const limit = Core.storageLimit((await res.json()).results[0].storage_and_handling.join(' '));
            put('fda-result', limit === null
                ? html`<p>The label for ${name} does not state a storage temperature.</p>`
                : html`<p>The label allows up to ${limit} °C. <button type="button" class="link" data-do="apply-limit" data-limit="${limit}">Use ${limit} °C as the warning limit</button></p>`);
        } catch {
            put('fda-result', html`<p>OpenFDA did not answer. The limits were not changed.</p>`);
        }
    });

    // ------------------------------------------------------------ start
    $('connection-base').value = store.get('warehouse_base');
    $('connection-key').value = store.get('warehouse_key');
    window.App = { act, toast, put, state, store, html };
    Assistant.init();
    renderScenarios();
    refresh();
    Client.onChange(refresh);
    setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS[Client.connection.mode]);
})();
