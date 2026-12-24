// Tests for the browser-side logic that does not need a DOM.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../dashboard/core.js');
const { DemoBackend } = require('../dashboard/demo.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

describe('escaping', () => {
    const attack = `"><img src=x onerror=alert(1)>'`;
    test('the html template escapes every interpolated value', () => {
        const out = String(core.html`<b title="${attack}">${attack}</b>`);
        assert.equal(out.includes('<img'), false);
        assert.equal(out.includes(`'`), false);
    });
    test('nested templates and lists are kept, other values are not trusted', () => {
        const items = ['<i>', 2, null, undefined, false].map((x) => core.html`<li>${x}</li>`);
        assert.equal(String(core.html`<ul>${items}</ul>`), '<ul><li>&lt;i&gt;</li><li>2</li><li></li><li></li><li></li></ul>');
        assert.equal(String(core.html`${{ s: '<b>' }}`).includes('<b>'), false, 'a look-alike object is not trusted markup');
    });
    test('markdown replies cannot inject markup', () => {
        const out = String(core.markdown(`**bold** ${attack} \`code\``));
        assert.match(out, /<strong>bold<\/strong>/);
        assert.match(out, /<code>code<\/code>/);
        assert.equal(out.includes('<img'), false);
    });
});

describe('assistant intents', () => {
    const cases = [
        ['Assign worker W-104 to Shelf 1 for 1 box', { type: 'assign', workerId: 'W-104', targetShelf: 'SHELF_1', count: 1 }],
        ['assign w-105 to the narcotics shelf, 3 boxes', { type: 'assign', workerId: 'W-105', targetShelf: 'SHELF_2', count: 3 }],
        ['Send the nearest worker to both shelves', { type: 'assign', workerId: 'AUTO', targetShelf: 'ALL', count: 1 }],
        ['Assign someone to shelf 2', { type: 'assign', workerId: null, targetShelf: 'SHELF_2', count: 1 }],
        ['Clear all tasks', { type: 'clear' }],
        ['Activate lockdown', { type: 'mode', mode: 'LOCKDOWN' }],
        ['End the lockdown', { type: 'mode', mode: 'NORMAL' }],
        ['Switch to maintenance mode', { type: 'mode', mode: 'MAINTENANCE' }],
        ['What is our mandatory SOP protocol for unauthorized removal?', { type: 'sop', id: 'SOP-501' }],
        ['What does the SOP say about a temperature excursion?', { type: 'sop', id: 'SOP-301' }],
        ['What is the lockdown procedure?', { type: 'sop', id: 'SOP-701' }],
        ['Explain SOP-601', { type: 'sop', id: 'SOP-601' }],
        ['Are there any active theft alerts?', { type: 'incidents' }],
        ['What is the current temperature and cold chain health?', { type: 'climate' }],
        ['Check stock levels on both shelves', { type: 'inventory' }],
        ['Who is near the shelves?', { type: 'workers' }],
        ['hello', { type: 'help' }]
    ];
    for (const [text, expected] of cases) {
        test(text, () => assert.deepEqual(core.parseIntent(text), expected));
    }
});

describe('language model actions', () => {
    test('actions are extracted as proposals and removed from the text', () => {
        const { text, actions } = core.extractActions('Done. [ACTION: ASSIGN_TASK W-104 SHELF_1 2] [ACTION: SET_MODE LOCKDOWN]');
        assert.equal(text, 'Done.');
        assert.deepEqual(actions, [
            { action: 'assign_task', workerId: 'W-104', targetShelf: 'SHELF_1', expectedCount: 2 },
            { action: 'set_mode', mode: 'LOCKDOWN' }
        ]);
    });
    test('unknown or malformed actions are dropped', () => {
        assert.deepEqual(core.extractActions('[ACTION: REMOVE_WORKER W-104] [ACTION: SET_MODE PARTY] [ACTION: ASSIGN_TASK W-1 SHELF_9 1]').actions, []);
    });
});

describe('incident report', () => {
    const incident = {
        id: 'INC-0007', type: 'POSSIBLE_UNAUTHORIZED_REMOVAL', severity: 'CRITICAL', status: 'OPEN', source: 'SHELF_2',
        openedAt: 1_750_000_000_000, evidenceScore: 100, details: 'Stock removed from Shelf 2.', recommendation: 'Count the stock.',
        eventData: { previousDistance: 3, currentDistance: 28 }
    };
    test('states facts from the incident and never claims that actions were completed', () => {
        const md = core.buildReport(incident);
        for (const s of ['INC-0007', 'SOP-501', '3 cm', '28 cm', '100/100']) assert.ok(md.includes(s), s);
        assert.match(md, /- \[ \] /);
        assert.doesNotMatch(md, /- \[x\]/i);
    });
    test('every incident type the engine can open maps to a procedure in the SOP manual', () => {
        const manual = read('docs/pharma_warehouse_sop.md');
        const engine = JSON.parse(read('node-red/flows.json')).map((n) => n.func || '').join('\n');
        for (const type of Object.keys(core.INCIDENT_SOP)) {
            assert.ok(engine.includes(type), `${type} is not produced by the engine`);
            assert.ok(manual.includes(core.INCIDENT_SOP[type]), core.INCIDENT_SOP[type]);
        }
    });
});

describe('OpenFDA storage text', () => {
    const cases = [
        ['Store in a refrigerator, 36°F to 46°F (2°C to 8°C).', 8],
        ['Store at 20° to 25°C (68° to 77°F) [see USP Controlled Room Temperature].', 25],
        ['Store at 68° to 77°F. Protect from moisture.', 25],
        ['Store below 30°C (86°F).', 30],
        ['Keep 24 tablets to 100 count bottles closed.', null]
    ];
    for (const [text, limit] of cases) test(text, () => assert.equal(core.storageLimit(text), limit));
});

describe('connection', () => {
    const at = (href, saved) => core.resolveConnection(new URL(href), saved);
    test('a public host starts the in-browser demo and never contacts a broker or backend', () => {
        assert.equal(at('https://example.github.io/repo/').mode, 'demo');
    });
    test('served by Node-RED it uses the same origin', () => {
        assert.deepEqual(at('http://192.168.1.9:1880/app/'), { mode: 'live', base: 'http://192.168.1.9:1880' });
    });
    test('opened as a file or from a local server it uses the default Node-RED address', () => {
        assert.deepEqual(at('file:///C:/x/dashboard/index.html'), { mode: 'live', base: 'http://127.0.0.1:1880' });
        assert.deepEqual(at('http://localhost:8080/dashboard/'), { mode: 'live', base: 'http://127.0.0.1:1880' });
    });
    test('a saved address wins, and ?demo always wins', () => {
        assert.deepEqual(at('https://example.github.io/repo/', 'http://10.0.0.5:1880/'), { mode: 'live', base: 'http://10.0.0.5:1880' });
        assert.equal(at('http://127.0.0.1:1880/app/?demo', 'http://10.0.0.5:1880').mode, 'demo');
    });
});

describe('demo backend', () => {
    const flows = JSON.parse(read('node-red/flows.json'));
    const make = () => new DemoBackend(flows, { autostart: false });

    test('serves live-looking data from the real engine', () => {
        const demo = make();
        const d = demo.request('GET', '/api/dashboard').body;
        assert.equal(typeof d.environment.temperature.value, 'number');
        assert.equal(d.inventory.shelf1.pct, 100);
        assert.equal(d.bleWhitelist.length, 3);
    });
    test('a simulated removal stays removed on the next sensor tick', () => {
        const demo = make();
        demo.request('POST', '/api/action', { action: 'simulate_distance', shelf: 'SHELF_1', distance: 28 });
        demo.request('POST', '/api/action', { action: 'set_sim_presence', active: false }); // a scan finds nobody
        demo.tick();
        const d = demo.request('GET', '/api/dashboard').body;
        assert.equal(d.inventory.shelf1.state, 'EMPTY');
        assert.equal(d.incidents[0].type, 'POSSIBLE_UNAUTHORIZED_REMOVAL');
        assert.equal(demo.led, 'on1');
    });
});

describe('demo e-mail', () => {
    test('the demo sends nothing, but shows the message and lets a visitor finish the confirmation', () => {
        const demo = new DemoBackend(JSON.parse(read('node-red/flows.json')), { autostart: false });
        const act = (body) => demo.request('POST', '/api/action', body);
        const setting = () => demo.request('GET', '/api/dashboard').body.alertEmail;
        assert.equal(demo.outbox, null);
        act({ action: 'add_alert_email', email: 'visitor@example.com' });
        assert.equal(setting().delivery.state, 'SENT');
        const [code] = /\d{6}/.exec(demo.outbox.text);
        assert.equal(act({ action: 'confirm_alert_email', code }).status, 200);
        assert.equal(setting().recipients.length, 1);
        demo.stop();
    });
});

describe('decision rules', () => {
    test('the rule list on the page names the same rules, in the same order, as the engine', () => {
        const engine = JSON.parse(read('node-red/flows.json')).find((n) => n.name === 'Decision Engine').func;
        const inEngine = [...engine.matchAll(/\{ result: "(\w+)", severity: "(\w+)"/g)].map((m) => [m[1], m[2]]);
        assert.equal(inEngine.length, 9);
        assert.deepEqual(core.RULES.map((r) => [r.result, r.severity]), inEngine);
    });
    test('the README table lists them too', () => {
        const table = read('README.md').split('## How it decides')[1].split('\n## ')[0];
        const rows = [...table.matchAll(/^\|[^|]+\|[^|]+\|[^|]+\| ([^|]+) \| (\w+) \|$/gm)].slice(1).map((m) => [m[1], m[2].toUpperCase()]);
        assert.deepEqual(rows, core.RULES.map((r) => [core.sentence(r.result), r.severity]));
    });
});

describe('e-mail problems are explained', () => {
    test('every reason the engine reports has a text', () => {
        const engine = JSON.parse(read('node-red/flows.json')).find((n) => n.name === 'E-mail Result').func;
        const reasons = [...new Set([...engine.matchAll(/"([A-Z]{2,}(?:_[A-Z]+)*)"/g)].map((m) => m[1]))].filter((r) => !['FAILED', 'SENT'].includes(r));
        assert.ok(reasons.includes('NO_ACCOUNT'));
        for (const reason of reasons) assert.ok(core.mailProblem({ state: 'FAILED', reason, error: 'x' }).length > 20, reason);
        assert.equal(core.mailProblem({ state: 'SENT' }), '');
    });
});

describe('nearby workers', () => {
    const now = 1_000_000;
    const base = { bleWhitelist: [{ mac: 'aa:01', workerId: 'W-104' }, { mac: 'AA:02', workerId: 'W-105' }], detectedDevices: [], bleState: null };
    test('matches active registered badges without regard to case', () => {
        const d = { ...base, detectedDevices: [{ mac: 'AA:01', rssi: -50, active: true }, { mac: 'AA:02', rssi: -60, active: false }, { mac: 'FF:FF', rssi: -30, active: true }] };
        assert.deepEqual([...core.nearbyWorkers(d, now)], [['W-104', -50]]);
    });
    test('includes a simulated badge until its 15 s window ends', () => {
        const d = { ...base, bleState: { workerId: 'W-105', rssi: -45, lastSeen: now - 15000 } };
        assert.deepEqual([...core.nearbyWorkers(d, now)], [['W-105', -45]]);
        assert.equal(core.nearbyWorkers(d, now + 1).size, 0);
    });
});

describe('scenarios', () => {
    const Scenarios = require('../dashboard/scenarios.js');
    const EXPECTED = {
        authorized: 'AUTHORIZED_PICK', late: 'AUTHORIZED_PICK', mismatch: 'TASK_PERSONNEL_MISMATCH', unplanned: 'UNPLANNED_MOVEMENT',
        access: 'UNAUTHORIZED_SHELF_ACCESS', theft: 'POSSIBLE_UNAUTHORIZED_REMOVAL', lockdown: 'RESTRICTED_STOCK_MOVEMENT'
    };
    const flows = JSON.parse(read('node-red/flows.json'));
    function player() {
        const backend = new DemoBackend(flows, { autostart: false });
        const ui = {
            data: () => backend.request('GET', '/api/dashboard').body,
            act: async (payload) => { const r = backend.request('POST', '/api/action', payload); return { ok: r.status === 200, error: r.body.error }; },
            wait: async () => {}
        };
        return { ui, backend };
    }
    for (const [name, result] of Object.entries(EXPECTED)) {
        test(`${name} ends in ${result} and restores the warehouse`, async () => {
            const { ui, backend } = player();
            await Scenarios.play(name, ui);
            const d = ui.data();
            assert.equal(d.lastDecision.result, result);
            assert.equal(d.operatingMode, 'NORMAL');
            assert.equal(d.activePicks.length, 0);
            assert.equal(d.inventory.shelf1.pct, 100);
            assert.equal(d.inventory.shelf2.pct, 100);
            backend.stop();
        });
    }
    test('they work one after another', async () => {
        const { ui, backend } = player();
        for (const [name, result] of Object.entries(EXPECTED)) {
            await Scenarios.play(name, ui);
            assert.equal(ui.data().lastDecision.result, result);
        }
        backend.stop();
    });
    test('a refused step stops the scenario and still leaves lockdown', async () => {
        const { ui, backend } = player();
        const act = ui.act;
        ui.act = async (p) => (p.action === 'simulate_distance' && p.distance > 10 ? { ok: false, error: 'no' } : act(p));
        assert.equal(await Scenarios.play('lockdown', ui), false);
        assert.equal(ui.data().operatingMode, 'NORMAL');
        backend.stop();
    });
    test('a shift of ten picks has one wrong worker', async () => {
        const { ui, backend } = player();
        await Scenarios.shift(ui);
        const { decisionStats } = ui.data();
        assert.equal(decisionStats.AUTHORIZED_PICK, 9);
        assert.equal(decisionStats.TASK_PERSONNEL_MISMATCH, 1);
        backend.stop();
    });
});

for (const [name, own] of [['index', ['charts', 'assistant', 'app']], ['digital-twin', ['twin']]]) describe(`page wiring: ${name}.html`, () => {
    const page = read(`dashboard/${name}.html`);
    const scripts = ['core', 'demo', 'scenarios', 'client', ...own].map((n) => read(`dashboard/${n}.js`)).join('\n');
    test('every id the scripts look up exists in the page', () => {
        const wanted = new Set([...scripts.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
        assert.ok(wanted.size > 3);
        for (const id of wanted) assert.ok(page.includes(`id="${id}"`), `#${id} is missing`);
    });
    test('every data-do action has a handler', () => {
        const used = new Set([...(page + scripts).matchAll(/data-do="([\w-]+)"/g)].map((m) => m[1]));
        assert.ok(used.size > 1);
        for (const action of used) assert.match(scripts, new RegExp(`^\\s+'?${action}'?[:(]`, 'm'), `no handler for ${action}`);
    });
    test('ids are unique and every label points at a field', () => {
        const ids = [...page.matchAll(/\sid="([\w-]+)"/g)].map((m) => m[1]);
        assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
        for (const [, id] of page.matchAll(/<label[^>]* for="([\w-]+)"/g)) assert.ok(ids.includes(id), id);
    });
    test('no inline event handlers and no inline scripts', () => {
        assert.doesNotMatch(page + scripts, /\son(click|error|load|input|change)=/i);
        assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)/i);
    });
    test('scripts from other hosts are pinned with an integrity hash', () => {
        for (const [tag] of page.matchAll(/<script[^>]*src="https?:[^>]*>/g)) assert.match(tag, /integrity="sha384-[^"]+" crossorigin="anonymous"/);
    });
    test('local files referenced by the page exist', () => {
        for (const [, file] of page.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)) {
            assert.ok(fs.existsSync(path.join(root, 'dashboard', file.split('?')[0])), file);
        }
    });
});
