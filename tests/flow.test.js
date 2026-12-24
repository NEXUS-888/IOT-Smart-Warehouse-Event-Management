// Behavioural tests for the Node-RED engine.
// Every test executes the function nodes that ship in node-red/flows.json,
// so a passing suite describes the deployed system rather than a copy of it.
const { test, describe, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const FlowRuntime = require('../dashboard/flow-runtime.js');

const flowText = fs.readFileSync(path.join(__dirname, '..', 'node-red', 'flows.json'), 'utf8');
const flows = JSON.parse(flowText);

const MAC = { 'W-104': 'AA:BB:CC:DD:EE:01', 'W-105': 'AA:BB:CC:DD:EE:02', 'W-101': 'AA:BB:CC:DD:EE:03' };
const TOPIC = { SHELF_1: 'bkl/Sensor/US1', SHELF_2: 'bkl/Sensor/US2' };
const FULL = 3;
const EMPTY = 28;

let rt;

function boot(env = {}) {
    rt = new FlowRuntime(flows, { env });
    rt.start();
    climate(24, 50);
    rt.mqtt(TOPIC.SHELF_1, FULL);
    rt.mqtt(TOPIC.SHELF_2, FULL);
    badge(); // the scanner works, nobody is near
    return rt;
}

const action = (body, headers) => rt.request('POST', '/api/action', { body, headers });
const dashboard = (headers) => rt.request('GET', '/api/dashboard', { headers }).body;
const wait = (ms) => mock.timers.tick(ms);
const lastLed = () => rt.published.filter((m) => m.topic === 'bkl/LED').at(-1)?.payload;
const incidentTypes = () => dashboard().incidents.map((i) => i.type);
const eventTypes = () => dashboard().eventLog.map((e) => e.eventType);

function climate(temperature, humidity) {
    if (temperature != null) rt.mqtt('bkl/Sensor/Temperature', temperature);
    if (humidity != null) rt.mqtt('bkl/Sensor/Humidity', humidity);
}
function badge(...workers) {
    const devices = workers.map((w) => (typeof w === 'string' ? { mac: MAC[w], name: '', rssi: -45 } : w));
    rt.mqtt('bkl/BLE/scan', JSON.stringify({ devices, scanTime: 3 }));
}
/** The sensor sends the same distance every second. The second reading confirms the first. */
function reads(shelf, cm, seconds = 1) {
    rt.mqtt(TOPIC[shelf], cm);
    for (let i = 0; i < seconds; i++) { wait(1000); rt.mqtt(TOPIC[shelf], cm); }
}
const removeStock = (shelf = 'SHELF_1') => reads(shelf, EMPTY);
const refill = (shelf = 'SHELF_1') => reads(shelf, FULL, 5);
/** A scan that started after the movement: it settles who was there. */
function nextScan(...workers) { wait(4000); badge(...workers); }
function stockVanishes(shelf = 'SHELF_1') { removeStock(shelf); nextScan(); }
const assign = (workerId, targetShelf = 'SHELF_1', expectedCount = 1) =>
    action({ action: 'assign_task', workerId, targetShelf, expectedCount });

beforeEach(() => {
    mock.timers.enable({ apis: ['Date'], now: 1_750_000_000_000 });
    boot();
});
afterEach(() => mock.timers.reset());

describe('flow integrity', () => {
    test('ids are unique and every reference resolves', () => {
        const ids = new Set(flows.map((n) => n.id));
        assert.equal(ids.size, flows.length, 'duplicate node ids');
        for (const n of flows) {
            for (const target of (n.wires || []).flat()) assert.ok(ids.has(target), `${n.id} -> missing ${target}`);
            for (const target of n.links || []) assert.ok(ids.has(target), `${n.id} links to missing ${target}`);
            for (const key of ['z', 'broker', 'group', 'tab']) {
                if (n[key] && n.type !== 'mqtt-broker') assert.ok(ids.has(n[key]), `${n.id}.${key} is dangling`);
            }
        }
    });

    test('wires stay inside one tab (Node-RED only crosses tabs through link nodes)', () => {
        const byId = new Map(flows.map((n) => [n.id, n]));
        for (const n of flows) {
            for (const target of (n.wires || []).flat()) assert.equal(byId.get(target).z, n.z, `${n.id} -> ${target}`);
        }
    });

    test('link nodes point at each other', () => {
        const byId = new Map(flows.map((n) => [n.id, n]));
        for (const n of flows.filter((x) => x.type === 'link out' || x.type === 'link in')) {
            for (const other of n.links) assert.ok(byId.get(other).links.includes(n.id), `${n.id} <-> ${other}`);
        }
    });

    test('every function node compiles', () => {
        for (const n of flows.filter((x) => x.type === 'function')) {
            assert.doesNotThrow(() => new Function('msg', 'node', 'global', 'env', n.func), n.name);
        }
    });

    test('only uses HTTP methods that Node-RED can serve', () => {
        for (const n of flows.filter((x) => x.type === 'http in')) assert.match(n.method, /^(get|post|put|patch|delete)$/, n.name);
    });

    test('still talks to the public EMQX broker and carries no personal data', () => {
        assert.deepEqual(flows.filter((n) => n.type === 'mqtt-broker').map((n) => n.broker), ['broker.emqx.io']);
        assert.doesNotMatch(flowText, /[\w.+-]+@(gmail|outlook|yahoo|hotmail)\.com/i);
    });
});

describe('stock movement classification', () => {
    test('active task + assigned worker = authorized pick, no incident', () => {
        assign('W-104');
        badge('W-104');
        removeStock();
        assert.ok(eventTypes().includes('AUTHORIZED_PICK'));
        assert.deepEqual(incidentTypes(), []);
        assert.equal(lastLed(), 'on2');
        assert.deepEqual(dashboard().activePicks, [], 'completed task leaves the queue');
        assert.equal(dashboard().workerStats['W-104'].authorizedPicks, 1);
    });

    test('active task + a different worker = personnel mismatch, even if that worker is cleared for the shelf', () => {
        assign('W-104');
        badge('W-101');
        removeStock();
        nextScan('W-101');
        assert.deepEqual(incidentTypes(), ['TASK_PERSONNEL_MISMATCH']);
        assert.equal(dashboard().incidents[0].severity, 'WARNING');
        assert.ok(!eventTypes().includes('AUTHORIZED_PICK'));
        assert.equal(dashboard().activePicks.length, 1, 'the task is still outstanding');
    });

    test('no task + registered worker = unplanned movement', () => {
        badge('W-104');
        removeStock();
        assert.deepEqual(incidentTypes(), ['UNPLANNED_MOVEMENT']);
        assert.equal(dashboard().incidents[0].severity, 'WARNING');
        assert.equal(dashboard().workerStats['W-104'].unplannedMovements, 1);
    });

    test('the LED command is sent on change and repeated every 10 s', () => {
        const sent = () => rt.published.filter((m) => m.topic === 'bkl/LED').map((m) => m.payload);
        const tick = () => rt.fire('inj_healthtick01');
        wait(10000);
        tick();
        const before = sent().length;
        for (let i = 0; i < 3; i++) { wait(3000); climate(24, 50); tick(); }
        assert.equal(sent().length, before);
        climate(40, 50);
        assert.deepEqual(sent().slice(before), ['on1'], 'a change is sent at once');
        wait(10000);
        tick();
        assert.deepEqual(sent().slice(before), ['on1', 'on1'], 'then repeated');
    });

    test('no task + nobody present = possible unauthorized removal and red LED', () => {
        stockVanishes();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
        assert.equal(dashboard().incidents[0].severity, 'CRITICAL');
        assert.equal(lastLed(), 'on1');
    });

    test('no task + worker whose shelf access is revoked = unauthorized shelf access', () => {
        badge('W-105'); // junior: shelf 1 only
        removeStock('SHELF_2');
        assert.deepEqual(incidentTypes(), ['UNAUTHORIZED_SHELF_ACCESS']);
        assert.equal(dashboard().incidents[0].severity, 'CRITICAL');
    });

    test('lockdown overrides a valid task', () => {
        assert.equal(action({ action: 'set_mode', mode: 'LOCKDOWN' }).status, 200);
        assign('W-104');
        badge('W-104');
        removeStock();
        assert.deepEqual(incidentTypes(), ['RESTRICTED_STOCK_MOVEMENT']);
        assert.equal(dashboard().operatingMode, 'LOCKDOWN');
        assert.equal(lastLed(), 'on1');
    });

    test('lockdown chosen in the Node-RED dashboard has the same effect', () => {
        rt.input('fn04_modestore', { payload: 'LOCKDOWN' });
        removeStock();
        assert.deepEqual(incidentTypes(), ['RESTRICTED_STOCK_MOVEMENT']);
    });

    test('maintenance mode logs the movement without raising an incident', () => {
        action({ action: 'set_mode', mode: 'MAINTENANCE' });
        removeStock();
        assert.deepEqual(incidentTypes(), []);
        assert.ok(eventTypes().includes('MAINTENANCE_MOVEMENT'));
    });

    test('an unregistered phone nearby is not mistaken for a worker', () => {
        const phone = { mac: '5E:12:34:56:78:9A', name: 'Some Phone', rssi: -40 };
        badge(phone);
        removeStock();
        nextScan(phone);
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('a badge last seen more than 15 seconds ago does not count as present', () => {
        badge('W-104');
        wait(16_000);
        rt.fire('inj_blehb');
        reads('SHELF_1', FULL);
        stockVanishes();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('choosing a worker in the pick form does not fake their presence', () => {
        rt.input('fn04_wkstore', { payload: 'W-104' });
        rt.input('fn04_shstore', { payload: 'SHELF_1' });
        stockVanishes();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('the latest decision explains which facts led to the verdict', () => {
        assign('W-104');
        badge('W-101');
        removeStock();
        nextScan('W-101');
        const d = dashboard().lastDecision;
        assert.deepEqual(
            [d.result, d.shelf, d.mode, d.task.workerId, d.worker, d.previousDistance, d.currentDistance],
            ['TASK_PERSONNEL_MISMATCH', 'SHELF_1', 'NORMAL', 'W-104', 'W-101', FULL, EMPTY]
        );
        assert.deepEqual(dashboard().decisionStats, { TASK_PERSONNEL_MISMATCH: 1 });
    });

    test('the assigned worker is recognised even when a stronger badge is nearby', () => {
        assign('W-104');
        badge({ mac: MAC['W-101'], rssi: -30 }, { mac: MAC['W-104'], rssi: -70 });
        removeStock();
        assert.ok(eventTypes().includes('AUTHORIZED_PICK'));
    });

    test('an "all shelves" task covers both shelves', () => {
        assign('W-104', 'ALL', 2);
        badge('W-104');
        removeStock('SHELF_1');
        removeStock('SHELF_2');
        assert.deepEqual(incidentTypes(), []);
        assert.equal(eventTypes().filter((t) => t === 'AUTHORIZED_PICK').length, 2);
        assert.deepEqual(dashboard().activePicks, []);
    });

    test('an expired task no longer authorizes a pick', () => {
        rt.input('fn04_durstore', { payload: 300000 });
        rt.input('fn04_pickfunc', { payload: 'true' });
        assert.equal(dashboard().activePicks.length, 1);
        wait(301_000);
        badge('W-104');
        reads('SHELF_1', FULL);
        removeStock();
        assert.deepEqual(incidentTypes(), ['UNPLANNED_MOVEMENT']);
        rt.fire('inj_blehb');
        assert.deepEqual(dashboard().activePicks, []);
    });

    test('stock removed a little at a time is still detected', () => {
        for (const cm of [6, 9, 12]) reads('SHELF_1', cm);
        nextScan();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('sensor noise and restocking never raise incidents', () => {
        for (const cm of [3.1, 2.9, 3.4, 3]) rt.mqtt(TOPIC.SHELF_1, cm);
        assert.deepEqual(incidentTypes(), []);
        assign('W-104');
        badge('W-104');
        removeStock();
        refill();
        assert.deepEqual(incidentTypes(), []);
        assert.ok(eventTypes().includes('SHELF_RESTOCKED'));
    });
});

describe('environment and sensor faults', () => {
    test('sustained critical temperature opens one spoilage incident, which clears on recovery', () => {
        climate(35);
        rt.fire('fn02_pinj');
        assert.deepEqual(incidentTypes(), [], 'a short spike is not an incident');
        wait(21_000);
        rt.fire('fn02_pinj');
        rt.fire('fn02_pinj');
        assert.deepEqual(incidentTypes(), ['SPOILAGE_RISK']);
        assert.equal(lastLed(), 'on1');
        climate(24);
        assert.equal(dashboard().incidents[0].status, 'RESOLVED');
        assert.equal(lastLed(), 'on2');
    });

    test('vaccine potency falls during an excursion and never climbs back by itself', () => {
        for (let i = 0; i < 10; i++) { wait(5000); climate(34); }
        const damaged = dashboard().vaccinePotencyPct;
        assert.ok(damaged < 100, `potency should have dropped, got ${damaged}`);
        for (let i = 0; i < 30; i++) { wait(5000); climate(4); }
        assert.equal(dashboard().vaccinePotencyPct, damaged);
        assert.equal(action({ action: 'start_new_batch' }).status, 200);
        assert.equal(dashboard().vaccinePotencyPct, 100);
    });

    test('hotter excursions destroy potency faster', () => {
        const lossAt = (t) => { boot(); climate(t); wait(5000); climate(t); return 100 - dashboard().vaccinePotencyPct; };
        assert.ok(lossAt(40) > lossAt(31));
    });

    test('a silent sensor raises a fault that resolves when it reports again', () => {
        rt.fire('fn01_hinj');
        wait(20_000);
        climate(24, 50);
        rt.mqtt(TOPIC.SHELF_2, FULL);
        rt.fire('fn01_hinj');
        rt.fire('fn01_hinj');
        const open = dashboard().incidents;
        assert.deepEqual(open.map((i) => [i.type, i.source, i.severity]), [['SENSOR_OFFLINE', 'SHELF_1', 'HIGH']]);
        rt.mqtt(TOPIC.SHELF_1, FULL);
        rt.fire('fn01_hinj');
        assert.equal(dashboard().incidents[0].status, 'RESOLVED');
    });

    test('the API reports the latest reading time, not the time of the last health check', () => {
        wait(20000);
        rt.fire('fn01_hinj');
        rt.mqtt(TOPIC.SHELF_1, FULL);
        const sensor = () => dashboard().sensorHealth.find((s) => s.key === 'shelf1');
        assert.equal(sensor().status, 'ONLINE');
        assert.equal(sensor().lastSeen, Date.now());
        wait(10001);
        assert.equal(sensor().status, 'OFFLINE');
    });
    test('the BLE scanner is part of the sensor health report', () => {
        badge();
        rt.fire('fn01_hinj');
        const ble = dashboard().sensorHealth.find((s) => s.key === 'ble');
        assert.equal(ble.status, 'ONLINE');
    });

    test('readings are null until a sensor has actually reported', () => {
        rt = new FlowRuntime(flows);
        rt.start();
        const d = dashboard();
        assert.equal(d.environment.temperature.value, null);
        assert.equal(d.inventory.shelf1.distance, null);
        assert.equal(d.mktTemp, null);
    });

    test('malformed broker traffic is ignored', () => {
        const before = JSON.stringify(dashboard().incidents);
        for (const p of ['null', '[]', '{"devices":[null,{"name":"x"},{"mac":5}]}', 'garbage', '{"devices":"x"}']) {
            assert.doesNotThrow(() => rt.mqtt('bkl/BLE/scan', p), p);
        }
        for (const p of ['', 'NaN', '-4', '99999']) rt.mqtt(TOPIC.SHELF_1, p);
        assert.equal(JSON.stringify(dashboard().incidents), before);
    });
});

describe('health score and logs', () => {
    test('an empty shelf is reported as 0 %, not 100 %', () => {
        action({ action: 'set_mode', mode: 'MAINTENANCE' });
        reads('SHELF_1', 30); // the default "empty" calibration
        rt.fire('inj_healthtick01');
        assert.equal(rt.sinks.tmpl_health01.payload.shelf1Pct, 0);
        assert.equal(rt.sinks.tmpl_alerts01.payload.shelf1Pct, 0);
        assert.equal(dashboard().inventory.shelf1.pct, 0);
    });

    test('critical items sort to the top of the queue and the recommendations', () => {
        stockVanishes('SHELF_1');            // CRITICAL
        badge('W-104');
        removeStock('SHELF_2');              // WARNING, newer
        rt.fire('inj_healthtick01');
        assert.equal(rt.sinks.tmpl_activeq01.payload[0].severity, 'CRITICAL');
        assert.equal(rt.sinks.tmpl_recom01.payload[0].priority, 'CRITICAL');
    });

    test('movement log records the real distances and delta', () => {
        removeStock();
        const [entry] = dashboard().tamperHistory;
        assert.equal(entry.previous, FULL);
        assert.equal(entry.current, EMPTY);
        assert.equal(entry.delta, EMPTY - FULL);
    });

    test('one reorder per depletion, closed when the shelf is refilled', () => {
        action({ action: 'set_mode', mode: 'MAINTENANCE' });
        reads('SHELF_1', 15);
        reads('SHELF_1', EMPTY);
        assert.equal(dashboard().reorderPOs.length, 1);
        refill();
        assert.equal(dashboard().reorderPOs[0].status, 'FULFILLED');
        reads('SHELF_1', EMPTY);
        assert.equal(dashboard().reorderPOs.length, 2);
    });
});

describe('HTTP API', () => {
    test('removing one worker leaves the others registered', () => {
        assert.equal(action({ action: 'remove_worker', workerId: 'W-105' }).status, 200);
        assert.deepEqual(dashboard().bleWhitelist.map((w) => w.workerId), ['W-104', 'W-101']);
    });

    test('the Node-RED dashboard remove button also removes only one worker', () => {
        rt.input('fn04_blerem', { payload: { action: 'remove', workerId: 'W-105' } });
        assert.deepEqual(dashboard().bleWhitelist.map((w) => w.workerId), ['W-104', 'W-101']);
    });

    test('default workers have explicit clearances and toggling changes only one shelf', () => {
        const get = (id) => dashboard().bleWhitelist.find((w) => w.workerId === id).allowedShelves;
        assert.deepEqual(get('W-104'), ['SHELF_1', 'SHELF_2']);
        assert.deepEqual(get('W-105'), ['SHELF_1']);
        action({ action: 'toggle_shelf_access', workerId: 'W-104', shelf: 'SHELF_1' });
        assert.deepEqual(get('W-104'), ['SHELF_2']);
    });

    test('calibration updates shelf limits and temperature thresholds', () => {
        rt.mqtt(TOPIC.SHELF_1, 4);
        assert.equal(action({ action: 'calibrate', topic: 's1_full' }).status, 200);
        assert.equal(rt.get('shelf1MinDepth'), 4);
        assert.equal(action({ action: 'calibrate', topic: 'twarn', value: 8 }).status, 200);
        assert.equal(action({ action: 'calibrate', topic: 'tcrit', value: 10 }).status, 200);
        const t = dashboard().environment.temperature;
        assert.deepEqual([t.warningLimit, t.criticalLimit, t.state], [8, 10, 'CRITICAL']);
    });

    test('calibration rejects nonsense', () => {
        assert.equal(action({ action: 'calibrate', topic: 'twarn', value: 'hot' }).status, 400);
        assert.equal(action({ action: 'calibrate', topic: 'nope' }).status, 400);
        action({ action: 'calibrate', topic: 's1_full' });
        assert.equal(action({ action: 'calibrate', topic: 's1_empty' }).status, 400, 'empty must be deeper than full');
    });

    test('bad input is rejected with a reason', () => {
        const bad = [
            { action: 'set_mode', mode: 'PARTY' },
            { action: 'assign_task', workerId: 'W-999', targetShelf: 'SHELF_1' },
            { action: 'assign_task', workerId: 'W-104', targetShelf: 'SHELF_9' },
            { action: 'assign_task', workerId: 'W-104', targetShelf: 'SHELF_1', expectedCount: 0 },
            { action: 'register_worker', mac: '', workerId: 'W-200' },
            { action: 'register_worker', mac: '11:22:33:44:55:66', workerId: "x');alert(1)//" },
            { action: 'does_not_exist' },
            {}
        ];
        for (const body of bad) {
            const res = action(body);
            assert.equal(res.status, 400, JSON.stringify(body));
            assert.ok(res.body.error);
        }
    });

    test('AUTO assignment picks the nearest registered worker, or fails when nobody is near', () => {
        assert.equal(assign('AUTO').status, 400);
        badge({ mac: '5E:12:34:56:78:9A', rssi: -20 }, { mac: MAC['W-105'], rssi: -60 }, { mac: MAC['W-101'], rssi: -50 });
        const res = assign('AUTO');
        assert.equal(res.status, 200);
        assert.equal(res.body.activePick.workerId, 'W-101');
    });

    test('clearing by shelf and worker removes only tasks matching both', () => {
        assign('W-104', 'SHELF_1');
        assign('W-104', 'SHELF_2');
        assign('W-101', 'SHELF_1');
        action({ action: 'clear_pick', workerId: 'W-104', targetShelf: 'SHELF_1' });
        assert.deepEqual(dashboard().activePicks.map((p) => [p.workerId, p.targetShelf]), [['W-104', 'SHELF_2'], ['W-101', 'SHELF_1']]);
    });

    test('resetting shift analytics keeps the incident record', () => {
        stockVanishes();
        action({ action: 'reset_analytics' });
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
        assert.deepEqual(dashboard().workerStats, {});
    });

    test('incidents can be acknowledged and resolved, and the LED follows', () => {
        stockVanishes();
        const { id } = dashboard().incidents[0];
        action({ action: 'acknowledge_incident', incidentId: id });
        assert.equal(dashboard().incidents[0].status, 'ACKNOWLEDGED');
        assert.equal(lastLed(), 'on1');
        action({ action: 'resolve_incident', incidentId: id, notes: 'Counted, one box missing' });
        assert.equal(dashboard().incidents[0].status, 'RESOLVED');
        assert.equal(dashboard().incidents[0].resolutionNotes, 'Counted, one box missing');
        assert.equal(lastLed(), 'on2');
    });

    test('unknown incident ids are reported instead of silently accepted', () => {
        assert.equal(action({ action: 'resolve_incident', incidentId: 'INC-9999' }).status, 400);
    });

    test('simulated distance goes through the same pipeline as the real sensor', () => {
        action({ action: 'simulate_distance', shelf: 'SHELF_2', distance: EMPTY });
        nextScan();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
        assert.equal(dashboard().incidents[0].source, 'SHELF_2');
        assert.equal(action({ action: 'simulate_distance', shelf: 'SHELF_2', distance: 'x' }).status, 400);
    });

    test('simulated presence authorizes a pick and expires', () => {
        assign('W-104');
        action({ action: 'set_sim_presence', workerId: 'W-104' });
        action({ action: 'simulate_distance', shelf: 'SHELF_1', distance: EMPTY });
        assert.ok(eventTypes().includes('AUTHORIZED_PICK'));
        action({ action: 'simulate_distance', shelf: 'SHELF_1', distance: FULL });
        wait(16_000);
        action({ action: 'simulate_distance', shelf: 'SHELF_1', distance: EMPTY });
        nextScan();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('when an API key is configured it protects reads and writes alike', () => {
        boot({ FLOW_API_KEY: 's3cret' });
        assert.equal(action({ action: 'set_mode', mode: 'LOCKDOWN' }).status, 401);
        assert.equal(rt.get('operatingMode'), 'NORMAL');
        for (const url of ['/api/dashboard', '/api/incidents', '/api/events']) {
            assert.equal(rt.request('GET', url).status, 401, url);
        }
        assert.equal(action({ action: 'set_mode', mode: 'LOCKDOWN' }, { 'x-api-key': 's3cret' }).status, 200);
    });

    test('body may arrive as text/plain JSON', () => {
        assert.equal(rt.request('POST', '/api/action', { body: '{"action":"set_mode","mode":"LOCKDOWN"}' }).status, 200);
        assert.equal(rt.request('POST', '/api/action', { body: 'not json' }).status, 400);
    });
});

describe('restart', () => {
    /** Node-RED was off for a while and starts with the state it had saved. */
    const restartAfter = (ms) => {
        rt.fire('fn01_hinj');
        const saved = structuredClone(rt.globals);
        wait(ms);
        rt = new FlowRuntime(flows);
        Object.assign(rt.globals, saved);
        rt.start();
    };
    test('the pause itself is not reported as a silent node', () => {
        restartAfter(60_000);
        rt.fire('fn01_hinj');
        assert.deepEqual(incidentTypes(), []);
        wait(11_000);
        rt.fire('fn01_hinj');
        assert.deepEqual(incidentTypes(), ['NODE_OFFLINE'], 'but a node that stays silent is');
    });
    test('a sensor is not reported while the others are back first', () => {
        restartAfter(60_000);
        climate(24, 50);
        rt.fire('fn01_hinj');
        assert.deepEqual(incidentTypes(), []);
    });
    test('the pause does not count as critical time', () => {
        climate(40, null);
        wait(5000);
        restartAfter(3600_000);
        rt.fire('fn02_pinj');
        assert.deepEqual(incidentTypes(), []);
        wait(21_000);
        rt.fire('fn02_pinj');
        assert.deepEqual(incidentTypes(), ['SPOILAGE_RISK']);
    });
    test('a restart keeps the red LED on while a critical incident is open', () => {
        stockVanishes();
        rt.published.length = 0;
        rt.start();
        assert.equal(lastLed(), 'on1');
    });
});

describe('dashboard controls', () => {
    test('calibration buttons update the level and reject an inverted range', () => {
        rt.mqtt(TOPIC.SHELF_1, 4);
        rt.input('fn04_shelfcalib', { topic: 's1_full', payload: '' });
        assert.equal(rt.get('shelf1MinDepth'), 4);
        rt.input('fn04_shelfcalib', { topic: 's1_empty', payload: '' });
        assert.equal(rt.get('shelf1MaxDepth'), 30);
    });


    test('"reset all" empties the queue, logs and potency', () => {
        assign('W-104');
        stockVanishes('SHELF_2');
        rt.input('fn_resetdata01', { payload: 'reset_all' });
        const d = dashboard();
        assert.deepEqual([d.activePicks, d.activePick, d.incidents, d.eventLog, d.reorderPOs], [[], null, [], [], []]);
        assert.equal(d.vaccinePotencyPct, 100);
        assert.equal(d.bleWhitelist.length, 3, 'registered workers are kept');
    });

    test('a junior lingering at the narcotics shelf without a task is flagged once', () => {
        rt.input('fn04_wkstore', { payload: 'W-105' });
        rt.input('fn04_shstore', { payload: 'SHELF_2' });
        rt.input('fn04_blefunc', { payload: true });
        rt.fire('inj_blehb');
        assert.deepEqual(incidentTypes(), []);
        wait(11_000);
        rt.fire('inj_blehb');
        rt.fire('inj_blehb');
        assert.deepEqual(incidentTypes(), ['ROLE_CLEARANCE_WARNING']);
    });
});

describe('OpenFDA label parsing', () => {
    const cases = [
        ['Store in a refrigerator, 36°F to 46°F (2°C to 8°C).', 8],
        ['Store at 20° to 25°C (68° to 77°F) [see USP Controlled Room Temperature].', 25],
        ['Store at 68° to 77°F. Protect from moisture.', 25],
        ['Store below 30°C (86°F).', 30],
        ['Store between 15 and 30 degrees C.', 30]
    ];
    for (const [label, warn] of cases) {
        test(label, () => {
            rt.input('fn_fda_parse01', { payload: { results: [{ storage_and_handling: [label] }] } });
            assert.equal(dashboard().environment.temperature.warningLimit, warn);
            assert.equal(dashboard().environment.temperature.criticalLimit, warn + 2);
        });
    }

    test('a label without a temperature leaves the limits alone', () => {
        rt.input('fn_fda_parse01', { payload: { results: [{ storage_and_handling: ['Keep 24 tablets to 100 count bottles closed.'] }] } });
        assert.equal(dashboard().environment.temperature.warningLimit, 30);
    });
});

describe('a movement must be real', () => {
    test('a hand in front of the sensor is not a removal, a restock or a reorder', () => {
        action({ action: 'set_mode', mode: 'MAINTENANCE' });
        reads('SHELF_1', 12); // the stock level before
        action({ action: 'set_mode', mode: 'NORMAL' });
        const before = dashboard();
        for (const cm of [4, 12, 5, 4, 12]) { wait(1000); rt.mqtt(TOPIC.SHELF_1, cm); }
        nextScan();
        const after = dashboard();
        assert.deepEqual(after.incidents, before.incidents);
        assert.equal(after.eventLog.length, before.eventLog.length);
        assert.equal(after.reorderPOs.length, before.reorderPOs.length);
        assert.equal(after.inventory.shelf1.pct, before.inventory.shelf1.pct);
    });
    test('one wild reading is ignored, two agreeing readings count', () => {
        rt.mqtt(TOPIC.SHELF_1, EMPTY);
        assert.equal(dashboard().inventory.shelf1.settled, false);
        wait(1000);
        rt.mqtt(TOPIC.SHELF_1, FULL);
        assert.equal(dashboard().inventory.shelf1.settled, true);
        assert.ok(!eventTypes().includes('INVENTORY_DECREASE'));
        removeStock();
        assert.ok(eventTypes().includes('INVENTORY_DECREASE'));
    });
    test('added stock counts after five steady seconds', () => {
        badge('W-104');
        removeStock();
        reads('SHELF_1', FULL, 4);
        assert.ok(!eventTypes().includes('INVENTORY_INCREASE'));
        wait(1000);
        rt.mqtt(TOPIC.SHELF_1, FULL);
        assert.ok(eventTypes().includes('INVENTORY_INCREASE'));
    });
});

describe('evidence window', () => {
    test('a badge that is scanned just after the movement still counts', () => {
        assign('W-104');
        removeStock();
        assert.equal(dashboard().pendingMovements.length, 1);
        assert.deepEqual(incidentTypes(), [], 'no false alarm while the scan is running');
        assert.equal(lastLed(), 'check');
        nextScan('W-104');
        assert.ok(eventTypes().includes('AUTHORIZED_PICK'));
        assert.deepEqual(incidentTypes(), []);
        assert.equal(lastLed(), 'on2');
        assert.deepEqual(dashboard().pendingMovements, []);
        assert.ok(dashboard().lastDecision.waitedMs >= 4000);
    });
    test('a scan that began before the movement cannot prove that nobody was there', () => {
        removeStock();
        badge(); // this scan started 3 s ago
        assert.equal(dashboard().pendingMovements.length, 1);
        nextScan();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });
    test('the decision never waits longer than ten seconds', () => {
        removeStock();
        wait(8000);
        rt.fire('inj_window');
        assert.deepEqual(incidentTypes(), []);
        wait(1500);
        rt.fire('inj_window');
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
        rt.fire('inj_window');
        assert.equal(incidentTypes().length, 1, 'decided once');
    });
    test('clear cases are decided at once', () => {
        badge('W-105');
        removeStock('SHELF_2');
        assert.deepEqual(incidentTypes(), ['UNAUTHORIZED_SHELF_ACCESS']);
        action({ action: 'set_mode', mode: 'LOCKDOWN' });
        removeStock('SHELF_1');
        assert.equal(incidentTypes()[0], 'RESTRICTED_STOCK_MOVEMENT');
    });
    test('mode and tasks count as they were when the stock moved', () => {
        assign('W-104');
        removeStock();
        action({ action: 'clear_pick' });
        action({ action: 'set_mode', mode: 'LOCKDOWN' });
        nextScan('W-104');
        assert.equal(dashboard().lastDecision.result, 'AUTHORIZED_PICK');
    });
    test('a critical incident keeps the LED red while another movement is checked', () => {
        stockVanishes('SHELF_1');
        removeStock('SHELF_2');
        assert.equal(dashboard().pendingMovements.length, 1);
        assert.equal(lastLed(), 'on1');
    });
    test('without a working badge scanner the engine says so instead of blaming the worker', () => {
        wait(31_000);
        reads('SHELF_1', FULL);
        assign('W-104');
        removeStock();
        assert.deepEqual(incidentTypes(), ['UNVERIFIED_PICK']);
        assert.equal(dashboard().incidents[0].severity, 'WARNING');
        assert.match(dashboard().incidents[0].details, /could not be checked/);
        refill();
        action({ action: 'clear_pick' });
        removeStock();
        assert.equal(incidentTypes()[0], 'POSSIBLE_UNAUTHORIZED_REMOVAL', 'switching the scanner off must not hide a theft');
        assert.match(dashboard().incidents[0].details, /could not be checked/);
    });
    test('stock that vanished while the sensor was silent is not pinned on whoever is near afterwards', () => {
        wait(60_000);
        badge('W-104');
        removeStock();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
        assert.match(dashboard().incidents[0].details, /while the shelf sensor was silent/);
        assert.equal(dashboard().workerStats['W-104'], undefined);
    });
});

describe('access and quantity', () => {
    test('someone without access is critical, even while another worker has a task there', () => {
        assign('W-104', 'SHELF_2');
        badge('W-105');
        removeStock('SHELF_2');
        nextScan('W-105');
        assert.deepEqual(incidentTypes(), ['UNAUTHORIZED_SHELF_ACCESS']);
    });
    test('a task cannot be given to a worker without access', () => {
        for (const shelf of ['SHELF_2', 'ALL']) {
            const res = assign('W-105', shelf);
            assert.equal(res.status, 400);
            assert.match(res.body.error, /no access/);
        }
        badge({ mac: MAC['W-105'], rssi: -30 }, { mac: MAC['W-101'], rssi: -60 });
        assert.equal(assign('AUTO', 'SHELF_2').body.activePick.workerId, 'W-101', 'nearest worker with access');
    });
    test('with a box count, taking more than the task allows is noticed', () => {
        assert.equal(action({ action: 'set_boxes', shelf: 'SHELF_1', boxes: 10 }).status, 200);
        assert.equal(dashboard().inventory.shelf1.boxes, 10);
        assign('W-104', 'SHELF_1', 2);
        badge('W-104');
        reads('SHELF_1', 10); // 3 cm to 10 cm of a 25 cm range = 3 boxes
        assert.deepEqual(incidentTypes(), ['QUANTITY_MISMATCH']);
        assert.match(dashboard().incidents[0].details, /3 boxes/);
        assert.deepEqual(dashboard().activePicks, []);
    });
    test('with a box count, a task is finished box by box', () => {
        action({ action: 'set_boxes', shelf: 'SHELF_1', boxes: 5 });
        assign('W-104', 'SHELF_1', 3);
        badge('W-104');
        reads('SHELF_1', 8.5);
        assert.equal(dashboard().activePicks[0].expectedCount, 2);
        reads('SHELF_1', 18.5);
        assert.deepEqual(dashboard().activePicks, []);
        assert.deepEqual(incidentTypes(), []);
    });
    test('box counts are validated, and 0 switches the check off', () => {
        for (const boxes of [-1, 1.5, 51, 'x']) assert.equal(action({ action: 'set_boxes', shelf: 'SHELF_1', boxes }).status, 400);
        assert.equal(action({ action: 'set_boxes', shelf: 'SHELF_9', boxes: 5 }).status, 400);
        assert.equal(action({ action: 'set_boxes', shelf: 'SHELF_1', boxes: 0 }).status, 200);
        assign('W-104');
        badge('W-104');
        removeStock();
        assert.ok(eventTypes().includes('AUTHORIZED_PICK'));
    });
    test('the evidence score lists the facts it is made of', () => {
        stockVanishes();
        const { evidence, evidenceScore } = dashboard().lastDecision;
        assert.equal(evidence.reduce((sum, e) => sum + e.points, 0), evidenceScore);
        assert.ok(evidence.some((e) => /No task/.test(e.fact)));
        assert.equal(dashboard().incidents[0].evidenceScore, evidenceScore);
    });
});

describe('climate at the limit', () => {
    test('a temperature that hovers around the critical limit still opens an incident', () => {
        for (let i = 0; i < 6; i++) { climate(32.1); wait(2000); climate(31.8); wait(2000); }
        rt.fire('fn02_pinj');
        assert.deepEqual(incidentTypes(), ['SPOILAGE_RISK']);
        assert.equal(eventTypes().filter((t) => t.startsWith('ENVIRONMENT')).length, 1, 'no flood of state changes');
        climate(31.4);
        assert.equal(dashboard().incidents[0].status, 'RESOLVED');
    });
    test('humidity follows the same rule', () => {
        climate(null, 80);
        assert.equal(dashboard().environment.humidity.state, 'CRITICAL');
        climate(null, 79);
        assert.equal(dashboard().environment.humidity.state, 'CRITICAL');
        climate(null, 77);
        assert.equal(dashboard().environment.humidity.state, 'WARNING');
    });
    test('a new limit applies to the current reading at once', () => {
        action({ action: 'calibrate', topic: 'hcrit', value: 45 });
        assert.equal(dashboard().environment.humidity.state, 'CRITICAL');
        action({ action: 'calibrate', topic: 'hcrit', value: 51 });
        assert.equal(dashboard().environment.humidity.state, 'SAFE');
    });
});

describe('the whole node goes silent', () => {
    const everything = () => { climate(24, 50); rt.mqtt(TOPIC.SHELF_1, FULL); rt.mqtt(TOPIC.SHELF_2, FULL); badge(); };
    test('one incident instead of five, and it closes when the node is back', () => {
        rt.fire('fn01_hinj');
        for (let i = 0; i < 9; i++) { wait(5000); rt.fire('fn01_hinj'); }
        assert.deepEqual(incidentTypes(), ['NODE_OFFLINE']);
        assert.equal(dashboard().incidents[0].source, 'SENSOR_NODE');
        everything();
        rt.fire('fn01_hinj');
        assert.deepEqual(dashboard().incidents.map((i) => i.status), ['RESOLVED']);
    });
    test('a sensor that stays silent after the restart gets its own incident', () => {
        rt.fire('fn01_hinj');
        wait(40_000);
        rt.fire('fn01_hinj');
        climate(24, 50);
        rt.mqtt(TOPIC.SHELF_1, FULL);
        badge();
        rt.fire('fn01_hinj');
        const open = dashboard().incidents.filter((i) => i.status === 'OPEN');
        assert.deepEqual(open.map((i) => [i.type, i.source]), [['SENSOR_OFFLINE', 'SHELF_2']]);
    });
    test('simulated events do not count as signs of life, so their end is not an outage', () => {
        rt = new FlowRuntime(flows);
        rt.start();
        wait(11_000);
        action({ action: 'simulate_distance', shelf: 'SHELF_1', distance: 3 });
        action({ action: 'set_sim_presence', workerId: 'W-104' });
        action({ action: 'simulate_distance', shelf: 'SHELF_1', distance: 28 });
        assert.equal(dashboard().lastDecision.result, 'UNPLANNED_MOVEMENT', 'a simulated badge is still evidence');
        for (let i = 0; i < 9; i++) { wait(5000); rt.fire('fn01_hinj'); }
        assert.deepEqual(incidentTypes(), ['UNPLANNED_MOVEMENT']);
        assert.ok(dashboard().sensorHealth.every((s) => s.status === 'NO_DATA'));
    });
    test('before the first message there is nothing to report', () => {
        rt = new FlowRuntime(flows);
        rt.start();
        rt.fire('fn01_hinj');
        assert.deepEqual(incidentTypes(), []);
    });
});

describe('e-mail alerts', () => {
    const MAIL = 'd47795e087942dc1';
    const mail = () => rt.sinks[MAIL];
    const setting = () => dashboard().alertEmail;
    const code = () => /\b(\d{6})\b/.exec(mail().payload)[1];
    const add = (email) => action({ action: 'add_alert_email', email });
    const confirm = (value) => action({ action: 'confirm_alert_email', code: value });
    function verified(email) { delete rt.sinks[MAIL]; add(email); const res = confirm(code()); wait(61_000); delete rt.sinks[MAIL]; badge(); reads('SHELF_1', FULL); reads('SHELF_2', FULL); return res; }

    test('without a confirmed address nothing is sent', () => {
        stockVanishes();
        assert.equal(mail(), undefined);
        assert.deepEqual(setting().recipients, []);
    });
    test('an address counts only after the code from the e-mail was entered', () => {
        assert.equal(add('supervisor@example.com').status, 200);
        assert.equal(mail().to, 'supervisor@example.com');
        assert.deepEqual(setting().recipients, []);
        assert.equal(setting().pending.address, 'su•••@example.com');
        stockVanishes();
        assert.match(mail().topic, /confirm/i, 'no alert to an unconfirmed address');
        assert.equal(confirm(code()).status, 200);
        assert.equal(setting().pending, null);
        assert.deepEqual(setting().recipients.map((r) => r.address), ['su•••@example.com']);
    });
    test('the code never leaves through the API', () => {
        const res = add('supervisor@example.com');
        const secret = code();
        assert.ok(!JSON.stringify(res.body).includes(secret));
        assert.ok(!JSON.stringify(dashboard()).includes(secret));
        assert.ok(!JSON.stringify(dashboard()).includes('supervisor@example.com'), 'addresses are masked');
    });
    test('critical incidents go to every confirmed address, once a minute per problem', () => {
        verified('one@example.com');
        verified('two@example.com');
        stockVanishes();
        assert.equal(mail().to, 'one@example.com, two@example.com');
        assert.match(mail().payload, /Possible unauthorized removal/i);
        delete rt.sinks[MAIL];
        refill();
        stockVanishes();
        assert.equal(mail(), undefined);
    });
    test('warnings are not mailed', () => {
        verified('one@example.com');
        badge('W-104');
        removeStock();
        assert.deepEqual(incidentTypes(), ['UNPLANNED_MOVEMENT']);
        assert.equal(mail(), undefined);
    });
    test('a wrong code is refused, five wrong codes cancel the request', () => {
        add('supervisor@example.com');
        const right = code();
        const wrong = right === '000000' ? '111111' : '000000';
        for (let i = 4; i > 0; i--) assert.match(confirm(wrong).body.error, new RegExp(`${i} `));
        assert.equal(confirm(wrong).status, 400);
        assert.equal(confirm(right).status, 400, 'cancelled');
        assert.deepEqual(setting().recipients, []);
    });
    test('a code expires after ten minutes', () => {
        add('supervisor@example.com');
        wait(10 * 60_000 + 1);
        assert.match(confirm(code()).body.error, /expired/);
    });
    test('codes are limited to one a minute, so nobody can be flooded', () => {
        assert.equal(add('supervisor@example.com').status, 200);
        delete rt.sinks[MAIL];
        assert.match(add('victim@example.com').body.error, /Wait/);
        assert.equal(mail(), undefined);
        wait(61_000);
        assert.equal(add('victim@example.com').status, 200);
    });
    test('addresses are validated: no lists, no line breaks', () => {
        for (const email of ['', 'x', 'a@b', 'a@example.com,b@example.com', 'a@example.com\nBcc: b@example.com', 'a b@example.com', '<a@example.com>', `${'a'.repeat(250)}@example.com`, { a: 1 }]) {
            assert.equal(add(email).status, 400, JSON.stringify(email));
        }
        assert.equal(mail(), undefined);
    });
    test('an address is listed once, and can be removed', () => {
        verified('one@example.com');
        assert.match(add('ONE@example.com').body.error, /already/);
        const [{ id }] = setting().recipients;
        assert.equal(action({ action: 'remove_alert_email', id: 'nope' }).status, 400);
        assert.equal(action({ action: 'remove_alert_email', id }).status, 200);
        assert.deepEqual(setting().recipients, []);
        stockVanishes();
        assert.equal(mail(), undefined);
    });
    test('a test e-mail can be sent to the confirmed addresses only', () => {
        assert.equal(action({ action: 'test_alert_email' }).status, 400);
        verified('one@example.com');
        assert.equal(action({ action: 'test_alert_email' }).status, 200);
        assert.equal(mail().to, 'one@example.com');
        assert.match(mail().topic, /test/i);
        assert.equal(action({ action: 'test_alert_email' }).status, 400, 'once a minute');
    });
    test('the dashboard learns whether the e-mail left, and why not', () => {
        add('supervisor@example.com');
        assert.equal(setting().delivery.state, 'SENDING');
        rt.input('fn05_mailres', { mail: { kind: 'code' }, error: { message: 'Error: Missing credentials for "PLAIN"' } });
        assert.deepEqual([setting().delivery.state, setting().delivery.reason], ['FAILED', 'NO_ACCOUNT']);
        assert.equal(add('supervisor@example.com').status, 200, 'after a failure you can try again at once');
        rt.input('fn05_mailres', { mail: { kind: 'code' }, error: { message: '535-5.7.8 Username and Password not accepted for someone@example.com' } });
        assert.equal(setting().delivery.reason, 'LOGIN_REFUSED');
        assert.ok(!JSON.stringify(setting()).includes('someone@example.com'));
        rt.input('fn05_mailres', { mail: { kind: 'code' } });
        assert.equal(setting().delivery.state, 'SENT');
    });
    test('confirmed addresses survive "reset all"', () => {
        verified('one@example.com');
        rt.input('fn_resetdata01', { payload: 'reset_all' });
        assert.equal(setting().recipients.length, 1);
    });
});

describe('who may use the API', () => {
    const from = (origin, env) => { if (env) boot(env); return rt.request('POST', '/api/action', { body: { action: 'set_mode', mode: 'LOCKDOWN' }, headers: { origin, host: '192.168.1.9:1880' } }); };
    test('programs, the served dashboard and local pages are allowed', () => {
        for (const origin of [undefined, 'http://192.168.1.9:1880', 'http://localhost:8080', 'http://127.0.0.1:8080']) assert.equal(from(origin).status, 200, origin);
    });
    test('a website open in the same browser is not', () => {
        for (const origin of ['https://evil.example', 'null', 'http://localhost.evil.example', 'http://127.0.0.1.evil.example:1880']) {
            const res = from(origin);
            assert.equal(res.status, 403, origin);
            assert.equal(rt.get('operatingMode'), 'NORMAL');
            assert.equal(rt.request('GET', '/api/dashboard', { headers: { origin, host: '192.168.1.9:1880' } }).status, 403);
        }
    });
    test('a website that points its own name at this computer is not (DNS rebinding)', () => {
        const as = (host, origin) => rt.request('GET', '/api/dashboard', { headers: { host, origin } }).status;
        assert.equal(as('evil.example:1880', 'http://evil.example:1880'), 403);
        assert.equal(as('evil.example:1880'), 403, 'reading from the same name sends no origin');
        for (const host of ['localhost:1880', '127.0.0.1:1880', '[::1]:1880', 'warehouse-pc:1880', 'warehouse-pc.local:1880']) assert.equal(as(host, `http://${host}`), 200, host);
        boot({ FLOW_ALLOWED_ORIGIN: 'https://me.example' });
        assert.equal(as('me.example', 'https://me.example'), 200);
    });
    test('another website can be allowed on purpose', () => {
        const res = from('https://me.example', { FLOW_ALLOWED_ORIGIN: 'https://me.example' });
        assert.equal(res.status, 200);
        assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://me.example');
    });
});

describe('change signal', () => {
    const signals = () => { delete rt.sinks.ws05_out; return () => rt.sinks.ws05_out !== undefined; };
    test('the dashboard is told about decisions, tasks and modes, not about every reading', () => {
        rt.fire('inj_healthtick01');
        let told = signals();
        climate(24, 50);
        rt.fire('inj_healthtick01');
        assert.equal(told(), false);
        for (const act of [() => assign('W-104'), () => removeStock(), () => nextScan('W-104'), () => action({ action: 'set_mode', mode: 'MAINTENANCE' })]) {
            told = signals();
            act();
            assert.equal(told(), true);
        }
        assert.match(String(rt.sinks.ws05_out.payload), /^\d+$/, 'the signal itself carries no data');
    });
});

describe('readable copies of the flow code', () => {
    test('node-red/functions matches flows.json', () => {
        const { functionNodes, source, FOLDER } = require('../scripts/flow.js');
        const files = functionNodes(flows);
        assert.deepEqual(fs.readdirSync(FOLDER).sort(), [...files.keys()].sort(), 'run npm run flow:read');
        for (const [name, node] of files) assert.equal(fs.readFileSync(path.join(FOLDER, name), 'utf8').replace(/\r\n/g, '\n'), source(node.func), name);
    });
});
