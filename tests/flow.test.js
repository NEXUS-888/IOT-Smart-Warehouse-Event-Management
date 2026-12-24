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
const removeStock = (shelf = 'SHELF_1') => rt.mqtt(TOPIC[shelf], EMPTY);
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

    test('the LED command is sent on change and repeated every 10 s, not with every reading', () => {
        const sent = () => rt.published.filter((m) => m.topic === 'bkl/LED').map((m) => m.payload);
        climate(24, 50);
        wait(10000);
        climate(24, 50);
        const before = sent().length;
        for (let i = 0; i < 5; i++) { wait(1000); climate(24, 50); }
        assert.equal(sent().length, before);
        climate(40, 50);
        assert.deepEqual(sent().slice(before), ['on1'], 'a change is sent at once');
        wait(10000);
        climate(40, 50);
        assert.deepEqual(sent().slice(before), ['on1', 'on1'], 'then repeated');
    });
    test('no task + nobody present = possible unauthorized removal and red LED', () => {
        removeStock();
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
        badge({ mac: '5E:12:34:56:78:9A', name: 'Some Phone', rssi: -40 });
        removeStock();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('a badge last seen more than 15 seconds ago does not count as present', () => {
        badge('W-104');
        wait(16_000);
        rt.fire('inj_blehb');
        removeStock();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('choosing a worker in the pick form does not fake their presence', () => {
        rt.input('fn04_wkstore', { payload: 'W-104' });
        rt.input('fn04_shstore', { payload: 'SHELF_1' });
        removeStock();
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('the latest decision explains which facts led to the verdict', () => {
        assign('W-104');
        badge('W-101');
        removeStock();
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
        removeStock();
        assert.deepEqual(incidentTypes(), ['UNPLANNED_MOVEMENT']);
        assert.deepEqual(dashboard().activePicks, []);
    });

    test('stock removed a little at a time is still detected', () => {
        for (const cm of [6, 9, 12]) rt.mqtt(TOPIC.SHELF_1, cm);
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
    });

    test('sensor noise and restocking never raise incidents', () => {
        for (const cm of [3.1, 2.9, 3.4, 3]) rt.mqtt(TOPIC.SHELF_1, cm);
        assert.deepEqual(incidentTypes(), []);
        assign('W-104');
        badge('W-104');
        removeStock();
        rt.mqtt(TOPIC.SHELF_1, FULL);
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
        rt.mqtt(TOPIC.SHELF_1, 30); // the default "empty" calibration
        rt.fire('inj_healthtick01');
        assert.equal(rt.sinks.tmpl_health01.payload.shelf1Pct, 0);
        assert.equal(rt.sinks.tmpl_alerts01.payload.shelf1Pct, 0);
        assert.equal(dashboard().inventory.shelf1.pct, 0);
    });

    test('critical items sort to the top of the queue and the recommendations', () => {
        removeStock('SHELF_1');              // CRITICAL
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
        rt.mqtt(TOPIC.SHELF_1, 15);
        rt.mqtt(TOPIC.SHELF_1, EMPTY);
        assert.equal(dashboard().reorderPOs.length, 1);
        rt.mqtt(TOPIC.SHELF_1, FULL);
        assert.equal(dashboard().reorderPOs[0].status, 'FULFILLED');
        rt.mqtt(TOPIC.SHELF_1, EMPTY);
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
        removeStock();
        action({ action: 'reset_analytics' });
        assert.deepEqual(incidentTypes(), ['POSSIBLE_UNAUTHORIZED_REMOVAL']);
        assert.deepEqual(dashboard().workerStats, {});
    });

    test('incidents can be acknowledged and resolved, and the LED follows', () => {
        removeStock();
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

describe('alerts', () => {
    test('e-mail goes to the configured recipient, once per minute per problem', () => {
        removeStock();
        assert.equal(rt.sinks.d47795e087942dc1, undefined, 'no recipient configured, no e-mail');
        boot({ ALERT_EMAIL_TO: 'supervisor@example.com' });
        removeStock();
        assert.equal(rt.sinks.d47795e087942dc1.to, 'supervisor@example.com');
        assert.match(rt.sinks.d47795e087942dc1.payload, /POSSIBLE_UNAUTHORIZED_REMOVAL/);
        delete rt.sinks.d47795e087942dc1;
        rt.mqtt(TOPIC.SHELF_1, FULL);
        removeStock();
        assert.equal(rt.sinks.d47795e087942dc1, undefined);
    });

    test('a restart keeps the red LED on while a critical incident is open', () => {
        removeStock();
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
        removeStock('SHELF_2');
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
