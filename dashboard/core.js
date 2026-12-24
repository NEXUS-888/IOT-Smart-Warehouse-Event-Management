/**
 * Pure logic shared by the dashboard, the 3D view and the tests. No DOM access.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // ------------------------------------------------------------ safe HTML
    // Badge names, incident details and model replies can come from a public broker, so
    // markup is only ever built with this template: every value is escaped unless it is
    // itself the result of html``.
    class SafeHtml {
        constructor(text) { this.text = text; }
        toString() { return this.text; }
    }
    const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
    function toMarkup(value) {
        if (value === null || value === undefined || value === false) return '';
        if (Array.isArray(value)) return value.map(toMarkup).join('');
        return value instanceof SafeHtml ? value.text : escape(value);
    }
    function html(strings, ...values) {
        return new SafeHtml(strings.reduce((out, s, i) => out + s + (i < values.length ? toMarkup(values[i]) : ''), ''));
    }
    /** Small markdown subset: **bold**, `code`, "- " lists and line breaks. */
    function markdown(source) {
        const text = escape(source)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/^\s*[-*•]\s+/gm, '• ')
            .replace(/\n/g, '<br>');
        return new SafeHtml(text);
    }

    // ------------------------------------------------------------ wording
    const SHELF_NAMES = { SHELF_1: 'Shelf 1', SHELF_2: 'Shelf 2', ALL: 'Both shelves', TEMPERATURE: 'Temperature', HUMIDITY: 'Humidity', BLE_SCANNER: 'BLE scanner', SENSOR_NODE: 'Sensor node' };
    const shelfName = (id) => SHELF_NAMES[id] || id || 'Unknown';
    /** POSSIBLE_UNAUTHORIZED_REMOVAL -> Possible unauthorized removal */
    function sentence(code) {
        const text = String(code || '').replace(/_/g, ' ').toLowerCase();
        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    // Same rules and order as node-red/functions/decision-engine.js
    const RULES = [
        { result: 'RESTRICTED_STOCK_MOVEMENT', mode: 'Lockdown', task: 'Any', badge: 'Any', severity: 'CRITICAL' },
        { result: 'MAINTENANCE_MOVEMENT', mode: 'Maintenance', task: 'Any', badge: 'Any', severity: 'INFO' },
        { result: 'UNAUTHORIZED_SHELF_ACCESS', mode: 'Normal', task: 'Any', badge: 'Worker without access', severity: 'CRITICAL' },
        { result: 'QUANTITY_MISMATCH', mode: 'Normal', task: 'Yes, for fewer boxes', badge: 'Assigned worker', severity: 'WARNING' },
        { result: 'AUTHORIZED_PICK', mode: 'Normal', task: 'Yes', badge: 'Assigned worker', severity: 'INFO' },
        { result: 'UNVERIFIED_PICK', mode: 'Normal', task: 'Yes', badge: 'Could not be checked', severity: 'WARNING' },
        { result: 'TASK_PERSONNEL_MISMATCH', mode: 'Normal', task: 'Yes', badge: 'Someone else, or nobody', severity: 'WARNING' },
        { result: 'UNPLANNED_MOVEMENT', mode: 'Normal', task: 'No', badge: 'Worker with access', severity: 'WARNING' },
        { result: 'POSSIBLE_UNAUTHORIZED_REMOVAL', mode: 'Normal', task: 'No', badge: 'Nobody, or not checked', severity: 'CRITICAL' }
    ];

    // ------------------------------------------------------------ procedures (docs/pharma_warehouse_sop.md)
    const SOPS = {
        'SOP-201': { title: 'Storage conditions', summary: 'Vaccines are kept at 2 to 8 °C and controlled narcotics at 15 to 25 °C. The demo raises a warning at 30 °C and a critical alert at 32 °C.', actions: ['Check the configured limits against the product label.'] },
        'SOP-301': { title: 'Temperature excursion', summary: 'Applies when the temperature stays above the limit. Exposure is assessed with the mean kinetic temperature.', actions: ['Move temperature-sensitive stock to backup storage within 15 minutes.', 'Quarantine the batch if estimated potency is below 85 %.', 'Request an inspection of the cooling unit.', 'Record duration, peak temperature and MKT in the deviation log.'] },
        'SOP-401': { title: 'Authorized pick', summary: 'A pick needs a task assigned to a registered worker whose badge is detected at the shelf.', actions: ['Confirm that the picked quantity matches the task.'] },
        'SOP-501': { title: 'Unauthorized removal', summary: 'Stock dropped by 5 cm or more without a task or without a registered worker nearby. Treated as possible theft.', actions: ['Count the stock on the shelf and freeze the balance until the count is done.', 'Secure the area and preserve camera footage around the time of the movement.', 'Inform security and the pharmacy manager.', 'File DEA Form 106 if a loss of controlled substances is confirmed.'] },
        'SOP-601': { title: 'Personnel discrepancy', summary: 'The worker detected at the shelf is not the one the task is assigned to.', actions: ['Hold the item until a supervisor countersigns the task.', 'Confirm who handled the stock and record it.', 'Schedule a procedure refresher if it happens again.'] },
        'SOP-701': { title: 'Lockdown', summary: 'No stock may move in lockdown. Every movement is a critical breach, even with a valid task.', actions: ['Verify the shelf immediately.', 'Identify who moved the stock.', 'Lift the lockdown only after the shelf has been checked.'] }
    };
    const INCIDENT_SOP = {
        POSSIBLE_UNAUTHORIZED_REMOVAL: 'SOP-501',
        UNAUTHORIZED_SHELF_ACCESS: 'SOP-501',
        UNPLANNED_MOVEMENT: 'SOP-401',
        QUANTITY_MISMATCH: 'SOP-401',
        UNVERIFIED_PICK: 'SOP-601',
        ROLE_CLEARANCE_WARNING: 'SOP-601',
        TASK_PERSONNEL_MISMATCH: 'SOP-601',
        RESTRICTED_STOCK_MOVEMENT: 'SOP-701',
        SPOILAGE_RISK: 'SOP-301'
    };

    /** Markdown incident report. Actions are listed as open items: the system cannot know they were done. */
    function buildReport(incident) {
        const id = INCIDENT_SOP[incident.type];
        const sop = SOPS[id];
        const e = incident.eventData || {};
        const time = (t) => (t ? new Date(t).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : 'not yet');
        const lines = [
            `# Incident report ${incident.id}`,
            '',
            `- Type: ${sentence(incident.type)}`,
            `- Severity: ${sentence(incident.severity)}`,
            `- Location: ${shelfName(incident.source)}`,
            `- Status: ${sentence(incident.status)}`,
            `- Opened: ${time(incident.openedAt)}`,
            `- Acknowledged: ${time(incident.acknowledgedAt)}`,
            `- Resolved: ${time(incident.resolvedAt)}`,
            '',
            '## Evidence',
            '',
            incident.details || 'No details recorded.'
        ];
        if (e.previousDistance != null && e.currentDistance != null) {
            lines.push('', `Distance to stock changed from ${e.previousDistance} cm to ${e.currentDistance} cm.`);
        }
        if (incident.evidenceScore != null) lines.push('', `Rule-based evidence score: ${incident.evidenceScore}/100.`);
        if (incident.resolutionNotes) lines.push('', `Resolution note: ${incident.resolutionNotes}`);
        lines.push('', '## Procedure', '');
        if (sop) lines.push(`${id}, ${sop.title}. ${sop.summary}`);
        else lines.push('No written procedure covers this incident type.');
        lines.push('', '## Actions to complete', '');
        const actions = [incident.recommendation, ...(sop ? sop.actions : [])].filter(Boolean);
        actions.forEach((a) => lines.push(`- [ ] ${a}`));
        lines.push('', '---', 'Generated by a student prototype. Not a validated compliance record.');
        return lines.join('\n');
    }

    // ------------------------------------------------------------ assistant
    function findSop(q) {
        const id = /sop[\s-]?(\d{3})/.exec(q);
        if (id && SOPS['SOP-' + id[1]]) return 'SOP-' + id[1];
        if (/lock\s?down/.test(q)) return 'SOP-701';
        if (/mismatch|wrong worker|discrepan|junior|badge/.test(q)) return 'SOP-601';
        if (/theft|stolen|unauthori[sz]ed|removal|missing/.test(q)) return 'SOP-501';
        if (/excursion|spoil|heat|too (hot|warm)/.test(q)) return 'SOP-301';
        if (/temperature|storage|cold|humidity/.test(q)) return 'SOP-201';
        if (/pick/.test(q)) return 'SOP-401';
        return null;
    }
    function findShelf(q) {
        if (/\b(both|all) (the )?(shelf|shelves|bays)\b/.test(q)) return 'ALL';
        const m = /\b(?:shelf|bay)\s*#?([12])\b/.exec(q);
        if (m) return 'SHELF_' + m[1];
        if (/narcotic|morphine/.test(q)) return 'SHELF_2';
        if (/vaccine|insulin/.test(q)) return 'SHELF_1';
        return null;
    }
    /** Turns a typed sentence into a command or a question. Commands are checked first. */
    function parseIntent(text) {
        const q = String(text).toLowerCase();
        const asksForProcedure = /\bsop\b|sop-?\d|protocol|procedure|policy|guideline/.test(q);
        const isQuestion = /^\s*(what|how|why|when|who|is|are|explain|does|do)\b/.test(q);

        if (!asksForProcedure && !isQuestion) {
            if (/\bmaintenance\b/.test(q)) return { type: 'mode', mode: 'MAINTENANCE' };
            if (/lock\s?down/.test(q)) return { type: 'mode', mode: /\b(end|lift|stop|exit|cancel|disable|leave)\b/.test(q) ? 'NORMAL' : 'LOCKDOWN' };
            if (/\bnormal mode\b/.test(q)) return { type: 'mode', mode: 'NORMAL' };
            if (/\b(clear|cancel|remove|delete)\b.*\b(tasks?|picks?|queue)\b/.test(q)) return { type: 'clear' };
            if (/\b(assign|dispatch|send)\b/.test(q)) {
                const worker = /\bw-?\s?(\d{2,4})\b/.exec(q);
                const rest = q.replace(/\bw-?\s?\d{2,4}\b/, '').replace(/\b(shelf|bay)\s*#?\d/g, '');
                const count = /\b(\d{1,3})\b/.exec(rest);
                return {
                    type: 'assign',
                    workerId: worker ? 'W-' + worker[1] : /\b(auto|nearest|closest)\b/.test(q) ? 'AUTO' : null,
                    targetShelf: findShelf(q),
                    count: count ? Number(count[1]) : 1
                };
            }
        }
        if (asksForProcedure) return { type: 'sop', id: findSop(q) };
        if (/incident|alert|alarm|theft|breach|security/.test(q)) return { type: 'incidents' };
        if (/temp|climate|humid|cold|potency|mkt|spoil/.test(q)) return { type: 'climate' };
        if (/\b(who|worker|workers|badge|badges|nearby)\b/.test(q)) return { type: 'workers' };
        if (/stock|shelf|shelves|inventory|distance|boxes/.test(q)) return { type: 'inventory' };
        return { type: 'help' };
    }

    /** Pulls [ACTION: ...] tags out of a model reply. They are proposals: the user confirms each one. */
    function extractActions(reply) {
        const actions = [];
        const text = String(reply).replace(/\[ACTION:\s*([^\]]+)\]/gi, (_, body) => {
            const [name, a, b, c] = body.trim().toUpperCase().split(/\s+/);
            if (name === 'ASSIGN_TASK' && /^(W-\d{2,4}|AUTO)$/.test(a) && ['SHELF_1', 'SHELF_2', 'ALL'].includes(b)) {
                actions.push({ action: 'assign_task', workerId: a, targetShelf: b, expectedCount: Math.max(1, parseInt(c, 10) || 1) });
            } else if (name === 'CLEAR_PICK') {
                actions.push({ action: 'clear_pick' });
            } else if (name === 'SET_MODE' && ['NORMAL', 'MAINTENANCE', 'LOCKDOWN'].includes(a)) {
                actions.push({ action: 'set_mode', mode: a });
            }
            return '';
        }).replace(/[ \t]+$/gm, '').trim();
        return { text, actions };
    }

    // ------------------------------------------------------------ OpenFDA
    /** Upper storage limit in °C from a drug label, or null. Same rules as the "Parse FDA Storage" node. */
    function storageLimit(label) {
        const text = String(label || '').replace(/[º˚]/g, '°').replace(/[–—]/g, '-');
        const UNIT = '\\s*(?:°|degrees?)?\\s*(C|F)(?:elsius|ahrenheit)?\\b';
        const find = (pattern) => [...text.matchAll(new RegExp(pattern, 'gi'))].map((m) => ({ value: parseFloat(m[1]), unit: m[2].toUpperCase() }));
        let found = find('\\d+(?:\\.\\d+)?\\s*(?:°|degrees?)?\\s*[CF]?\\s*(?:to|-|and)\\s*(\\d+(?:\\.\\d+)?)' + UNIT);
        if (!found.length) found = find('(?:at|below|under|exceed(?:ing)?|above|up to)\\s*(\\d+(?:\\.\\d+)?)' + UNIT);
        const best = found.find((f) => f.unit === 'C') || found[0];
        if (!best) return null;
        return best.unit === 'C' ? best.value : Math.round((best.value - 32) * 5 / 9);
    }

    // ------------------------------------------------------------ connection
    /** Decides where data comes from. Public hosts run the in-browser demo; nothing is sent anywhere. */
    function resolveConnection(url, savedBase) {
        if (url.searchParams.has('demo')) return { mode: 'demo' };
        if (savedBase) return { mode: 'live', base: savedBase.replace(/\/+$/, '') };
        if (url.protocol === 'file:') return { mode: 'live', base: 'http://127.0.0.1:1880' };
        if (url.pathname.startsWith('/app/')) return { mode: 'live', base: url.origin };
        if (['localhost', '127.0.0.1'].includes(url.hostname)) return { mode: 'live', base: 'http://127.0.0.1:1880' };
        return { mode: 'demo' };
    }

    // ------------------------------------------------------------ alert e-mails
    const MAIL_PROBLEMS = {
        NO_ACCOUNT: 'Node-RED has no sender account yet. Open the flow editor, double-click "Send e-mail" on the tab "05 - Web API & Alerts", enter the account and press Deploy. This is needed once. Gmail wants an app password, not your normal one.',
        LOGIN_REFUSED: 'The mail server refused the sender account. Check it in the "Send e-mail" node of the flow editor. Gmail wants an app password, not your normal one.',
        NO_CONNECTION: 'The mail server could not be reached. Check the internet connection of the computer that runs Node-RED.'
    };
    /** Why the last e-mail did not leave, in words. Empty when there is no problem. */
    function mailProblem(delivery) {
        if (!delivery || delivery.state !== 'FAILED') return '';
        return MAIL_PROBLEMS[delivery.reason] || `The mail server reported: ${delivery.error}`;
    }

    /** Registered workers whose badge was seen in the last 15 s: Map of worker ID to signal strength. */
    function nearbyWorkers(d, now = Date.now()) {
        const near = new Map();
        const sim = d.bleState;
        (d.bleWhitelist || []).forEach((w) => {
            const badge = (d.detectedDevices || []).find((x) => x.active && String(x.mac).toUpperCase() === String(w.mac).toUpperCase());
            if (badge) near.set(w.workerId, badge.rssi);
            else if (sim && sim.workerId === w.workerId && now - (sim.lastSeen || 0) <= 15000) near.set(w.workerId, sim.rssi);
        });
        return near;
    }

    return {
        html, escape, markdown, SafeHtml, shelfName, sentence, RULES, SOPS, INCIDENT_SOP,
        buildReport, parseIntent, extractActions, storageLimit, resolveConnection, nearbyWorkers, mailProblem
    };
});
