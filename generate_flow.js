// ============================================================
// Node-RED Flow Generator: Intelligent Warehouse Monitoring
// 4-Tab Modular Architecture with Event Bus & Correlation Engine
// ============================================================
const fs = require('fs');
const flow = [];

// === PRESERVED IDS ===
const BROKER = '82b0e432ab44a08a';
const UI_TAB = 'ui_tab_pv01';
const UI_TAB_TELEMETRY = 'ui_tab_telemetry01';
const UI_TAB_INCIDENTS = 'ui_tab_inc01';
const UI_TAB_CONFIG = 'ui_tab_cfg01';
const LO_T4_EVENTS = 'lo04_events';
const LO_HEALTH_EVENTS = 'lo01_healthevt';
const LO_THRESH_REEVAL = 'lo04_threshreeval';
const GAUGE_S2 = 'gauge_s201';
const TEXT_S2 = 'text_s201';

const GLOBAL_CFG = '20bbaf0055d8c42d';
const MQTT_TEMP = '748d7008fd475c0a';
const MQTT_HUM = 'a7039ba9b9e421e1';
const MQTT_S1 = '44fde731325b8d3e';
const MQTT_S2 = '052eb452f6b7327a';
const LED_ALERT = 'b6975263579d6e4d';

const LO_LED = 'lo03_led';
const LI_LED = 'li04_led';

const EMAIL = 'd47795e087942dc1';
const DEBUG1 = 'f02689b29c62ad8c';
const GAUGE_TEMP = '81ea11a679bb3acf';
const GAUGE_HUM = '489d62fdc9487fd4';
const GAUGE_DIST = '32534bd440de9f94';
const CHART_TEMP = 'a9a82446c94a43a8';
const CHART_HUM = '1762495435440167';
const CHART_S1 = '1d32c45ab6a68170';
const CHART_S2 = 'dd18fd12f13d0549';
const TEXT_TEMP = '6929aa15314cd471';
const TEXT_HUM = '7a1ca9f9328ed359';
const TEXT_DIST = '5c8b3316ecddd1cb';

// === NEW TAB IDS ===
const T1 = 'tab01_inputs';
const T2 = 'tab02_state';
const T3 = 'tab03_correlation';
const T4 = 'tab04_dashboard';

// === PRESERVED UI GROUPS ===
const GRP_3D_TWIN = 'grp_3dtwin01';
const GRP_ENV = '294f0fbe81b10232';
const GRP_INV = '415040b4d3cbb6c1';
const GRP_HIST = 'a31169a993f23ba8';
const GRP_VALUES = 'ae24c53a10a63e6e';
const GRP_TAMPER = '94102756711a1427';

// === NEW UI GROUPS ===
const GRP_SUMMARY = 'grp_summary01';
const GRP_ALERTS = 'grp_alerts01';
const GRP_ACTIVE_Q = 'grp_activeq01';
const GRP_RECOMMEND = 'grp_recommend01';
const GRP_TIMELINE = 'grp_timeline01';
const GRP_INC_MGMT = 'grp_incmgmt01';
const GRP_PICK_SIM = 'grp_picksim01';
const GRP_CONFIG = 'grp_config01';
const GRP_BLE_REG = 'grp_blereg01';
const GRP_SHELF_CFG = 'grp_shelfcfg01';
const GRP_SHELF_CALIB = 'grp_shelfcalib01';
const GRP_SENSOR_HP = 'grp_sensorhp01';

// === LINK NODE IDS ===
const LO_TEMP = 'lo01_temp';
const LO_HUM = 'lo01_hum';
const LO_S1 = 'lo01_s1';
const LO_S2 = 'lo01_s2';
const LO_HEALTH = 'lo01_health';
const LI_T2_TEMP = 'li02_temp';
const LI_T2_HUM = 'li02_hum';
const LI_T2_S1 = 'li02_s1';
const LI_T2_S2 = 'li02_s2';
const LI_T4_TEMP = 'li04_temp';
const LI_T4_HUM = 'li04_hum';
const LI_T4_S1 = 'li04_s1';
const LI_T4_S2 = 'li04_s2';
const LI_T4_HEALTH = 'li04_health';
const LO_EVENTS = 'lo02_events';
const LI_T3_EVENTS = 'li03_events';
const LO_OUTPUTS = 'lo03_outputs';
const LI_T4_OUTPUTS = 'li04_outputs';
const LO_BLE = 'lo01_ble';
const LI_T4_BLE = 'li04_ble';

// === FUNCTION NODE IDS ===
const FN_TEMP_VAL = 'fn01_tempval';
const FN_HUM_VAL = 'fn01_humval';
const FN_S1_VAL = 'fn01_s1val';
const FN_S2_VAL = 'fn01_s2val';
const FN_HEALTH_INJ = 'fn01_hinj';
const FN_HEALTH_CHK = 'fn01_hchk';
const FN_TEMP_STATE = 'fn02_tempst';
const FN_HUM_STATE = 'fn02_humst';
const FN_S1_STATE = 'fn02_s1st';
const FN_S2_STATE = 'fn02_s2st';
const FN_PERSIST_INJ = 'fn02_pinj';
const FN_PERSIST_CHK = 'fn02_pchk';
const FN_CORRELATION = 'fn03_corr';
const FN_DEDUP_EMAIL = 'fn03_dedup';
const FN_LED_CTRL = 'fn03_ledctrl';
const FN_DIRECT_LED = 'fn02_directled';
const LO_DIRECT_LED = 'lo02_directled';
const FN_HEALTH_SCORE = 'fn03_hscore';
const INJ_HEALTH_TICK = 'inj_healthtick01';
const FN_RECOMMEND = 'fn03_recom';
const FN_EVENT_LOG = 'fn03_evtlog';
const FN_ROUTER = 'fn04_router';
const FN_MODE_STORE = 'fn04_modestore';
const FN_THRESH_STORE = 'fn04_threshstore';
const FN_PICK_FUNC = 'fn04_pickfunc';
const FN_BLE_FUNC = 'fn04_blefunc';
const FN_INC_ACK = 'fn04_incack';
const FN_TAMPER_HIST = 'fn04_tamphist';


// === HTTP API NODE IDS ===
const HTTP_IN_DASH = 'http_in_dash01';
const HTTP_FN_DASH = 'http_fn_dash01';
const HTTP_RES_DASH = 'http_res_dash01';
const HTTP_IN_INC = 'http_in_inc01';
const HTTP_FN_INC = 'http_fn_inc01';
const HTTP_RES_INC = 'http_res_inc01';
const HTTP_IN_EVT = 'http_in_evt01';
const HTTP_FN_EVT = 'http_fn_evt01';
const HTTP_RES_EVT = 'http_res_evt01';
const HTTP_IN_OPTIONS = 'http_in_options01';
const HTTP_FN_OPTIONS = 'http_fn_options01';
const HTTP_RES_OPTIONS = 'http_res_options01';

// === BLE HARDWARE NODE IDS ===
const MQTT_BLE = 'mqtt_ble01';
const FN_BLE_RECV = 'fn01_blerecv';
const TMPL_BLE_DET = 'tmpl_bledet01';
const TMPL_BLE_WL = 'tmpl_blewl01';
const FN_BLE_REG = 'fn04_blereg';
const FN_BLE_REM = 'fn04_blerem';

// === DASHBOARD WIDGET IDS ===
const TMPL_HEALTH = 'tmpl_health01';
const TMPL_ALERTS = 'tmpl_alerts01';
const TMPL_SHELF1 = 'tmpl_shelf101';
const TMPL_SHELF2 = 'tmpl_shelf201';
const TMPL_RECOMMEND = 'tmpl_recom01';
const TMPL_TIMELINE = 'tmpl_timeline01';
const TMPL_ACTIVE_Q = 'tmpl_activeq01';
const TMPL_INC_MGMT = 'tmpl_incmgmt01';
const TMPL_TAMPER = 'tmpl_tamper01';
const TMPL_SENSOR_HP = 'tmpl_sensorhp01';
const UI_MODE = 'ui_mode01';
const UI_TWARN = 'ui_twarn01';
const UI_TCRIT = 'ui_tcrit01';
const UI_HWARN = 'ui_hwarn01';
const UI_HCRIT = 'ui_hcrit01';
const UI_WORKER_DD = 'ui_workerdd01';
const UI_SHELF_DD = 'ui_shelfdd01';
const UI_START_PICK = 'ui_startpick01';
const UI_BLE_TOG = 'ui_bletog01';
const DEBUG2 = 'dbg_tamper01';

const UI_FDA_FORM = 'ui_fda_form01';
const FN_FDA_REQ = 'fn_fda_req01';
const HTTP_FDA = 'http_fda01';
const FN_FDA_PARSE = 'fn_fda_parse01';
const UI_FDA_TOAST = 'ui_fda_toast01';
const UI_RESET_BTN = 'ui_resetbtn01';
const FN_RESET_DATA = 'fn_resetdata01';
const UI_PICK_DURATION = 'ui_pickduration01';


// ============================================================
// TABS
// ============================================================
flow.push({ id: T1, type: 'tab', label: '01 - MQTT & Sensor Inputs', disabled: false, info: 'Raw MQTT ingestion, range validation, diagnostics', env: [] });
flow.push({ id: T2, type: 'tab', label: '02 - State & Event Processing', disabled: false, info: 'Semantic state classification and event bus', env: [] });
flow.push({ id: T3, type: 'tab', label: '03 - Correlation & Intelligence', disabled: false, info: 'Correlation engine, confidence scorer, incident lifecycle', env: [] });
flow.push({ id: T4, type: 'tab', label: '04 - Dashboard & Outputs', disabled: false, info: 'Dashboard widgets, email, LED, manager config', env: [] });

// ============================================================
// TAB 1: MQTT & Sensor Inputs
// ============================================================

// MQTT IN nodes (preserved, re-parented to Tab 1)
flow.push({ id: MQTT_TEMP, type: 'mqtt in', z: T1, name: 'Temperature Sensor', topic: 'bkl/Sensor/Temperature', qos: '2', datatype: 'auto-detect', broker: BROKER, nl: false, rap: true, rh: 0, inputs: 0, x: 150, y: 100, wires: [[FN_TEMP_VAL]] });
flow.push({ id: MQTT_HUM, type: 'mqtt in', z: T1, name: 'Humidity Sensor', topic: 'bkl/Sensor/Humidity', qos: '2', datatype: 'auto-detect', broker: BROKER, nl: false, rap: true, rh: 0, inputs: 0, x: 150, y: 200, wires: [[FN_HUM_VAL]] });
flow.push({ id: MQTT_S1, type: 'mqtt in', z: T1, name: 'Shelf 1 Ultrasonic', topic: 'bkl/Sensor/US1', qos: '2', datatype: 'auto-detect', broker: BROKER, nl: false, rap: true, rh: 0, inputs: 0, x: 150, y: 300, wires: [[FN_S1_VAL]] });
flow.push({ id: MQTT_S2, type: 'mqtt in', z: T1, name: 'Shelf 2 Ultrasonic', topic: 'bkl/Sensor/US2', qos: '2', datatype: 'auto-detect', broker: BROKER, nl: false, rap: true, rh: 0, inputs: 0, x: 150, y: 400, wires: [[FN_S2_VAL]] });

// Debug (preserved)
flow.push({ id: DEBUG1, type: 'debug', z: T1, name: 'Sensor Debug', active: false, tosidebar: true, console: false, tostatus: false, complete: 'payload', targetType: 'msg', statusVal: '', statusType: 'auto', x: 550, y: 50, wires: [] });

// Validator functions
const tempValCode = [
'// Temperature Input Validator',
'// Validates range 0-60°C, updates lastSeen in global context',
'var val = parseFloat(msg.payload);',
'if (isNaN(val) || val < 0 || val > 60) {',
'    node.warn("Invalid temperature: " + msg.payload);',
'    return null;',
'}',
'var ws = global.get("warehouseState") || {};',
'ws.temperature = ws.temperature || {};',
'ws.temperature.value = val;',
'ws.temperature.lastSeen = Date.now();',
'global.set("warehouseState", ws);',
'global.set("tempValue", val);',
'msg.payload = val;',
'msg.sensor = "temperature";',
'return msg;'
].join('\n');

const humValCode = [
'// Humidity Input Validator',
'// Validates range 0-100%, updates lastSeen in global context',
'var val = parseFloat(msg.payload);',
'if (isNaN(val) || val < 0 || val > 100) {',
'    node.warn("Invalid humidity: " + msg.payload);',
'    return null;',
'}',
'var ws = global.get("warehouseState") || {};',
'ws.humidity = ws.humidity || {};',
'ws.humidity.value = val;',
'ws.humidity.lastSeen = Date.now();',
'global.set("warehouseState", ws);',
'global.set("humValue", val);',
'msg.payload = val;',
'msg.sensor = "humidity";',
'return msg;'
].join('\n');

const s1ValCode = [
'// Shelf 1 Ultrasonic Validator',
'// Validates distance >= 0, applies basic debounce, updates global state',
'var val = parseFloat(msg.payload);',
'if (isNaN(val) || val < 0) {',
'    node.warn("Invalid shelf 1 distance: " + msg.payload);',
'    return null;',
'}',
'var ws = global.get("warehouseState") || {};',
'ws.shelves = ws.shelves || {};',
'ws.shelves.shelf1 = ws.shelves.shelf1 || {};',
'ws.shelves.shelf1.distance = val;',
'ws.shelves.shelf1.lastSeen = Date.now();',
'global.set("warehouseState", ws);',
'global.set("shelf1Value", val);',
'msg.payload = val;',
'msg.sensor = "shelf1";',
'return msg;'
].join('\n');

const s2ValCode = [
'// Shelf 2 Ultrasonic Validator',
'// Validates distance >= 0, updates global state with shelf-specific key',
'var val = parseFloat(msg.payload);',
'if (isNaN(val) || val < 0) {',
'    node.warn("Invalid shelf 2 distance: " + msg.payload);',
'    return null;',
'}',
'var ws = global.get("warehouseState") || {};',
'ws.shelves = ws.shelves || {};',
'ws.shelves.shelf2 = ws.shelves.shelf2 || {};',
'ws.shelves.shelf2.distance = val;',
'ws.shelves.shelf2.lastSeen = Date.now();',
'global.set("warehouseState", ws);',
'global.set("shelf2Value", val);',
'msg.payload = val;',
'msg.sensor = "shelf2";',
'return msg;'
].join('\n');

flow.push({ id: FN_TEMP_VAL, type: 'function', z: T1, name: 'Temp Validator', func: tempValCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 100, wires: [[LO_TEMP, DEBUG1]] });
flow.push({ id: FN_HUM_VAL, type: 'function', z: T1, name: 'Humidity Validator', func: humValCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 200, wires: [[LO_HUM, DEBUG1]] });
flow.push({ id: FN_S1_VAL, type: 'function', z: T1, name: 'Shelf 1 Validator', func: s1ValCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 300, wires: [[LO_S1, DEBUG1]] });
flow.push({ id: FN_S2_VAL, type: 'function', z: T1, name: 'Shelf 2 Validator', func: s2ValCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 400, wires: [[LO_S2, DEBUG1]] });

// Sensor Health Monitor
const healthChkCode = [
'// Sensor Health Self-Diagnostics',
'// Checks lastSeen timestamps against configurable timeouts',
'// Emits SENSOR_OFFLINE / SENSOR_RECOVERED events on state TRANSITION only',
'var ws = global.get("warehouseState") || {};',
'var config = global.get("sensorConfig") || {',
'    temperature: { expectedIntervalMs: 5000, offlineTimeoutMs: 15000 },',
'    humidity: { expectedIntervalMs: 5000, offlineTimeoutMs: 15000 },',
'    shelf1: { expectedIntervalMs: 2000, offlineTimeoutMs: 10000 },',
'    shelf2: { expectedIntervalMs: 2000, offlineTimeoutMs: 10000 }',
'};',
'var now = Date.now();',
'var alerts = [];',
'var prevHealthStates = global.get("prevSensorHealthStates") || {};',
'var events = [];',
'var counter = global.get("eventCounter") || 0;',
'var sourceMap = { temperature: "TEMPERATURE", humidity: "HUMIDITY", shelf1: "SHELF_1", shelf2: "SHELF_2" };',
'var sensors = [',
'    { key: "temperature", label: "Temperature Sensor", state: ws.temperature },',
'    { key: "humidity", label: "Humidity Sensor", state: ws.humidity },',
'    { key: "shelf1", label: "Shelf 1 Ultrasonic", state: (ws.shelves || {}).shelf1 },',
'    { key: "shelf2", label: "Shelf 2 Ultrasonic", state: (ws.shelves || {}).shelf2 }',
'];',
'sensors.forEach(function(s) {',
'    var cfg = config[s.key] || { offlineTimeoutMs: 15000 };',
'    var lastSeen = s.state ? s.state.lastSeen : null;',
'    var status = "UNKNOWN";',
'    if (!lastSeen) {',
'        status = "NO_DATA";',
'    } else if (now - lastSeen > cfg.offlineTimeoutMs) {',
'        status = "OFFLINE";',
'    } else {',
'        status = "ONLINE";',
'    }',
'    var timeSinceMs = lastSeen ? now - lastSeen : null;',
'    alerts.push({',
'        sensor: s.label, key: s.key, status: status,',
'        lastSeen: lastSeen, timeSinceMs: timeSinceMs,',
'        timeSinceS: timeSinceMs !== null ? Math.round(timeSinceMs / 1000) : null,',
'        timeout: cfg.offlineTimeoutMs',
'    });',
'    // === TRANSITION DETECTION ===',
'    var prevStatus = prevHealthStates[s.key] || "UNKNOWN";',
'    if (status === "OFFLINE" && prevStatus !== "OFFLINE") {',
'        counter++;',
'        events.push({',
'            eventId: "EVT-" + String(counter).padStart(4, "0"),',
'            eventType: "SENSOR_OFFLINE",',
'            source: sourceMap[s.key] || s.key.toUpperCase(),',
'            timestamp: now,',
'            severity: "HIGH",',
'            data: { sensor: s.label, lastSeen: lastSeen, offlineTimeoutMs: cfg.offlineTimeoutMs }',
'        });',
'    }',
'    if (status === "ONLINE" && prevStatus === "OFFLINE") {',
'        counter++;',
'        events.push({',
'            eventId: "EVT-" + String(counter).padStart(4, "0"),',
'            eventType: "SENSOR_RECOVERED",',
'            source: sourceMap[s.key] || s.key.toUpperCase(),',
'            timestamp: now,',
'            severity: "INFO",',
'            data: { sensor: s.label, recoveredAt: now }',
'        });',
'    }',
'    prevHealthStates[s.key] = status;',
'});',
'global.set("prevSensorHealthStates", prevHealthStates);',
'global.set("eventCounter", counter);',
'global.set("sensorHealth", alerts);',
'// Output 1: dashboard sensor health panel',
'var dashMsg = { payload: alerts, topic: "sensor_health" };',
'// Output 2: event bus events (only on transitions)',
'var eventMsgs = events.map(function(e) { return { payload: e }; });',
'if (eventMsgs.length > 0) {',
'    return [[dashMsg], eventMsgs];',
'} else {',
'    return [[dashMsg], null];',
'}'
].join('\n');

flow.push({ id: FN_HEALTH_INJ, type: 'inject', z: T1, name: 'Health Timer (15s)', props: [{ p: 'payload' }, { p: 'topic', vt: 'str' }], repeat: '15', crontab: '', once: true, onceDelay: '10', topic: '', payload: '', payloadType: 'date', x: 160, y: 520, wires: [[FN_HEALTH_CHK]] });
flow.push({ id: FN_HEALTH_CHK, type: 'function', z: T1, name: 'Sensor Health Check', func: healthChkCode, outputs: 2, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 420, y: 520, wires: [[LO_HEALTH], [LO_HEALTH_EVENTS]] });
flow.push({ id: LO_HEALTH_EVENTS, type: 'link out', z: T1, name: 'healthEvt→T2', mode: 'link', links: [LI_T3_EVENTS], x: 620, y: 560, wires: [] });

// BLE Hardware Integration: MQTT IN for real ESP32 BLE scanner
flow.push({ id: MQTT_BLE, type: 'mqtt in', z: T1, name: 'BLE Scanner', topic: 'bkl/BLE/scan', qos: '2', datatype: 'auto-detect', broker: BROKER, nl: false, rap: true, rh: 0, inputs: 0, x: 150, y: 620, wires: [[FN_BLE_RECV]] });

const bleRecvCode = [
'// BLE Receiver: Processes real BLE scan data from ESP32',
'// Checks detected devices against the whitelist stored in Node-RED',
'// Updates bleState for the correlation engine + detectedDevices for dashboard',
'var data;',
'try { data = typeof msg.payload === "string" ? JSON.parse(msg.payload) : msg.payload; }',
'catch(e) { node.warn("Invalid BLE JSON: " + e.message); return null; }',
'// Handle either an array of devices OR a single device',
'var devices = data.devices ? data.devices : (data.mac ? [data] : []);',
'var whitelist = global.get("bleWhitelist") || [];',
'var now = Date.now();',
'',
'function resolveDeviceBrand(mac, name) {',
'    if (name && name !== "Unknown" && name !== "") return name;',
'    var parts = mac.split(":");',
'    if (parts.length < 3) return "Unknown Device";',
'    var firstByte = parseInt(parts[0], 16);',
'    if (isNaN(firstByte)) return "Unknown Device";',
'    if ((firstByte & 0x02) !== 0) return "Private Phone/Watch";',
'    var prefix = (parts[0] + ":" + parts[1] + ":" + parts[2]).toUpperCase();',
'    var ouis = { "30:B6:84": "Espressif ESP32", "30:92:95": "Apple Device", "28:04:24": "Motorola Device", "30:B6:4F": "Samsung Device", "98:D6:F7": "Samsung Device" };',
'    return ouis[prefix] || "Unknown Brand";',
'}',
'',
'// Maintain a rolling cache of detected devices (prune after 15s)',
'var existing = global.get("rawDetectedDevices") || {};',
'devices.forEach(function(d) {',
'    existing[d.mac] = {',
'        mac: d.mac,',
'        name: resolveDeviceBrand(d.mac, d.name),',
'        rssi: d.rssi,',
'        lastSeen: now',
'    };',
'});',
'',
'var detected = [];',
'for (var mac in existing) {',
'    if (now - existing[mac].lastSeen < 15000) {',
'        var d = existing[mac];',
'        var dMacUpper = (d.mac || "").toUpperCase();',
'        var registered = whitelist.find(function(w) { return (w.mac || "").toUpperCase() === dMacUpper; });',
'        d.registered = !!registered;',
'        d.workerId = registered ? registered.workerId : null;',
'        if (registered && registered.customName) d.name = registered.customName;',
'        detected.push(d);',
'    } else {',
'        delete existing[mac];',
'    }',
'}',
'global.set("rawDetectedDevices", existing);',
'global.set("detectedDevices", detected);',
'',
'// Check if any whitelisted worker is present (case-insensitive MAC comparison)',
'var bestMatch = null;',
'for (var i = 0; i < devices.length; i++) {',
'    var devMacUpper = (devices[i].mac || "").toUpperCase();',
'    for (var j = 0; j < whitelist.length; j++) {',
'        var wlMacUpper = (whitelist[j].mac || "").toUpperCase();',
'        if (devMacUpper === wlMacUpper) {',
'            if (!bestMatch || devices[i].rssi > bestMatch.rssi) {',
'                bestMatch = { mac: devMacUpper, rssi: devices[i].rssi, workerId: whitelist[j].workerId };',
'            }',
'        }',
'    }',
'}',
'',
'// EMA Smoothing & Update global bleState for correlation engine',
'var rollingRssi = global.get("rollingRssi") || {};',
'var bleState = global.get("bleState") || {};',
'if (bestMatch) {',
'    var currentRssi = bestMatch.rssi;',
'    var prevRssi = rollingRssi[bestMatch.workerId] !== undefined ? rollingRssi[bestMatch.workerId] : currentRssi;',
'    var smoothRssi = Math.round((0.4 * currentRssi) + (0.6 * prevRssi));',
'    rollingRssi[bestMatch.workerId] = smoothRssi;',
'    global.set("rollingRssi", rollingRssi);',
'',
'    if (smoothRssi >= -98) { // Inclusive threshold for indoor Bluetooth LE signals',
'        var prevFirstSeen = bleState.firstSeen || now;',
'        global.set("bleState", {',
'            active: true,',
'            workerId: bestMatch.workerId,',
'            rssi: smoothRssi,',
'            lastSeen: now,',
'            firstSeen: prevFirstSeen,',
'            source: "HARDWARE"',
'        });',
'        node.status({fill:"green",shape:"dot",text:bestMatch.workerId + " RSSI:" + smoothRssi});',
'    } else {',
'        if (!bleState.source || bleState.source === "HARDWARE") {',
'            // Preserve workerId and lastSeen for time-windowing, just set active to false',
'            bleState.active = false;',
'            bleState.rssi = smoothRssi;',
'            global.set("bleState", bleState);',
'            node.status({fill:"grey",shape:"ring",text:bleState.workerId + " out of range (" + smoothRssi + ")"});',
'        }',
'    }',
'} else {',
'    if (!bleState.source || bleState.source === "HARDWARE") {',
'        bleState.active = false;',
'        global.set("bleState", bleState);',
'        node.status({fill:"grey",shape:"ring",text:"No worker detected"});',
'    }',
'}',
'',
'// Send detected devices to dashboard via link out',
'msg.payload = detected;',
'msg.topic = "ble_detected";',
'msg.selectedMac = global.get("selectedBleMac");',
'return msg;'
].join('\n');

flow.push({ id: FN_BLE_RECV, type: 'function', z: T1, name: 'BLE Receiver', func: bleRecvCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 620, wires: [[LO_BLE]] });

// Link Out nodes (Tab 1 → Tab 2 + Tab 4)
flow.push({ id: LO_TEMP, type: 'link out', z: T1, name: 'temp→T2+T4', mode: 'link', links: [LI_T2_TEMP, LI_T4_TEMP], x: 620, y: 100, wires: [] });
flow.push({ id: LO_HUM, type: 'link out', z: T1, name: 'hum→T2+T4', mode: 'link', links: [LI_T2_HUM, LI_T4_HUM], x: 620, y: 200, wires: [] });
flow.push({ id: LO_S1, type: 'link out', z: T1, name: 's1→T2+T4', mode: 'link', links: [LI_T2_S1, LI_T4_S1], x: 620, y: 300, wires: [] });
flow.push({ id: LO_S2, type: 'link out', z: T1, name: 's2→T2+T4', mode: 'link', links: [LI_T2_S2, LI_T4_S2], x: 620, y: 400, wires: [] });
flow.push({ id: LO_HEALTH, type: 'link out', z: T1, name: 'health→T4', mode: 'link', links: [LI_T4_HEALTH], x: 620, y: 520, wires: [] });
flow.push({ id: LO_BLE, type: 'link out', z: T1, name: 'ble→T4', mode: 'link', links: [LI_T4_BLE], x: 620, y: 620, wires: [] });

// ============================================================
// TAB 2: State & Event Processing
// ============================================================

// Link In nodes (from Tab 1)
flow.push({ id: LI_T2_TEMP, type: 'link in', z: T2, name: 'from T1 temp', links: [LO_TEMP], x: 80, y: 100, wires: [[FN_TEMP_STATE, FN_DIRECT_LED]] });
flow.push({ id: LI_T2_HUM, type: 'link in', z: T2, name: 'from T1 hum', links: [LO_HUM], x: 80, y: 220, wires: [[FN_HUM_STATE, FN_DIRECT_LED]] });
flow.push({ id: LI_T2_S1, type: 'link in', z: T2, name: 'from T1 s1', links: [LO_S1], x: 80, y: 340, wires: [[FN_S1_STATE]] });
flow.push({ id: LI_T2_S2, type: 'link in', z: T2, name: 'from T1 s2', links: [LO_S2], x: 80, y: 460, wires: [[FN_S2_STATE]] });

// State Classifiers
const tempStateCode = [
'// Temperature Semantic State Classifier',
'// Reads dynamic thresholds from global context',
'// Only emits event on state TRANSITION (deduplication)',
'var val = Number(msg.payload);',
'var warnLimit = Number(global.get("tempWarningLimit") == null ? 30 : global.get("tempWarningLimit"));',
'var critLimit = Number(global.get("tempCriticalLimit") == null ? 32 : global.get("tempCriticalLimit"));',
'var prevState = global.get("tempState") || "SAFE";',
'var state, severity;',
'if (val < warnLimit) { state = "SAFE"; severity = "INFO"; }',
'else if (val < critLimit) { state = "WARNING"; severity = "MEDIUM"; }',
'else { state = "CRITICAL"; severity = "HIGH"; }',
'global.set("tempState", state);',
'global.set("tempValue", val);',
'',
'// Rolling Temperature History & MKT Calculation',
'var tempHistory = global.get("tempHistory") || [];',
'tempHistory.push({ t: val, time: Date.now() });',
'if (tempHistory.length > 20) tempHistory.shift();',
'global.set("tempHistory", tempHistory);',
'',
'var sumExp = 0;',
'for (var k = 0; k < tempHistory.length; k++) {',
'    var tk = tempHistory[k].t + 273.15;',
'    sumExp += Math.exp(-83.144 / (0.0083144 * tk));',
'}',
'var avgExp = sumExp / tempHistory.length;',
'var mktK = (-83.144 / 0.0083144) / Math.log(avgExp);',
'var mktC = Math.round((mktK - 273.15) * 10) / 10;',
'global.set("mktTemp", isNaN(mktC) ? val : mktC);',
'',
'var potency = global.get("vaccinePotencyPct") == null ? 100 : global.get("vaccinePotencyPct");',
'if (val > 30) potency = Math.max(50, potency - 2);',
'else if (val < 25 && potency < 100) potency = Math.min(100, potency + 1);',
'global.set("vaccinePotencyPct", potency);',
'',
'// Track persistence start time',
'if (state === "CRITICAL" && prevState !== "CRITICAL") {',
'    global.set("tempCriticalSince", Date.now());',
'} else if (state !== "CRITICAL") {',
'    global.set("tempCriticalSince", null);',
'}',
'// Only emit event on state transition',
'if (state !== prevState) {',
'    var counter = (global.get("eventCounter") || 0) + 1;',
'    global.set("eventCounter", counter);',
'    var evt = {',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "ENVIRONMENT_STATE_CHANGE",',
'        source: "TEMPERATURE",',
'        timestamp: Date.now(),',
'        severity: severity,',
'        data: { previousState: prevState, currentState: state, value: val, unit: "°C" }',
'    };',
'    // Recovery detection',
'    if (prevState === "CRITICAL" && state !== "CRITICAL") {',
'        evt.eventType = "ENVIRONMENT_RECOVERY";',
'        evt.severity = "INFO";',
'    }',
'    return { payload: evt };',
'}',
'return null;'
].join('\n');

const humStateCode = [
'// Humidity Semantic State Classifier',
'// Reads dynamic thresholds, deduplicates by state transition',
'var val = msg.payload;',
'var warnLimit = global.get("humWarningLimit") || 70;',
'var critLimit = global.get("humCriticalLimit") || 80;',
'var prevState = global.get("humState") || "SAFE";',
'var state, severity;',
'if (val < warnLimit) { state = "SAFE"; severity = "INFO"; }',
'else if (val <= critLimit) { state = "WARNING"; severity = "MEDIUM"; }',
'else { state = "CRITICAL"; severity = "HIGH"; }',
'global.set("humState", state);',
'global.set("humValue", val);',
'if (state === "CRITICAL" && prevState !== "CRITICAL") {',
'    global.set("humCriticalSince", Date.now());',
'} else if (state !== "CRITICAL") {',
'    global.set("humCriticalSince", null);',
'}',
'if (state !== prevState) {',
'    var counter = (global.get("eventCounter") || 0) + 1;',
'    global.set("eventCounter", counter);',
'    var evt = {',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "ENVIRONMENT_STATE_CHANGE",',
'        source: "HUMIDITY",',
'        timestamp: Date.now(),',
'        severity: severity,',
'        data: { previousState: prevState, currentState: state, value: val, unit: "%" }',
'    };',
'    if (prevState === "CRITICAL" && state !== "CRITICAL") {',
'        evt.eventType = "ENVIRONMENT_RECOVERY";',
'        evt.severity = "INFO";',
'    }',
'    return { payload: evt };',
'}',
'return null;'
].join('\n');

const s1StateCode = [
'// Shelf 1 Inventory Classifier & Physical Event Detector',
'// Classifies distance into FULL/LOW/EMPTY states',
'// Detects inventory change magnitude using delta thresholds',
'// Only DECREASE events enter stock-removal correlation',
'var val = Number(msg.payload);',
'var prevDist = global.get("shelf1PrevDistance");',
'var prevState = global.get("shelf1State") || "FULL";',
'var maxDepth = global.get("shelf1MaxDepth") || 30;',
'var minDepth = global.get("shelf1MinDepth") || 5;',
'var range = maxDepth - minDepth;',
'if (range <= 0) range = 25;',
'var rawPct = Math.round((1 - (val - minDepth) / range) * 100);',
'var pct = Math.max(0, Math.min(100, rawPct));',
'if (val <= minDepth + 2 || rawPct >= 85) pct = 100;',
'else if (val >= maxDepth - 2 || rawPct <= 5) pct = 0;',
'var state, severity;',
'if (pct >= 80) { state = "FULL"; severity = "INFO"; }',
'else if (pct >= 20) { state = "LOW"; severity = "MEDIUM"; }',
'else { state = "EMPTY"; severity = "HIGH"; }',
'global.set("shelf1State", state);',
'global.set("shelf1Pct", pct);',
'global.set("shelf1Value", val);',
'',
'// Auto-Restock PO Requisition when state transitions to LOW or EMPTY',
'if ((state === "LOW" || state === "EMPTY") && prevState === "FULL") {',
'    var poCounter = (global.get("poCounter") || 0) + 1;',
'    global.set("poCounter", poCounter);',
'    var po = {',
'        poId: "PO-" + String(poCounter).padStart(4, "0"),',
'        shelf: "SHELF_1",',
'        item: "Vaccines (Insulin)",',
'        neededQty: Math.round((100 - pct) / 10),',
'        generatedAt: Date.now(),',
'        status: "AUTO_APPROVED"',
'    };',
'    var pos = global.get("reorderPOs") || [];',
'    pos.unshift(po);',
'    global.set("reorderPOs", pos.slice(0, 20));',
'}',
'var events = [];',
'var counter = global.get("eventCounter") || 0;',
'// Recovery detection',
'if (prevState === "EMPTY" && state !== "EMPTY") {',
'    counter++;',
'    events.push({',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "SHELF_RESTOCKED",',
'        source: "SHELF_1",',
'        timestamp: Date.now(),',
'        severity: "INFO",',
'        data: { previousState: prevState, currentState: state, distance: val, pct: pct }',
'    });',
'}',
'// State transition event',
'if (state !== prevState && events.length === 0) {',
'    counter++;',
'    events.push({',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "INVENTORY_STATE_CHANGE",',
'        source: "SHELF_1",',
'        timestamp: Date.now(),',
'        severity: severity,',
'        data: { previousState: prevState, currentState: state, distance: val, pct: pct }',
'    });',
'}',
'// Physical distance change detection (magnitude classification)',
'if (prevDist !== undefined && prevDist !== null) {',
'    var delta = Math.abs(Number(val) - Number(prevDist));',
'    // Sensor mounted above: distance INCREASE = stock DECREASE',
'    var isDecrease = Number(val) > Number(prevDist);',
'    var magnitude;',
'    if (delta < 5) { magnitude = "SENSOR_FLUCTUATION"; }',
'    else if (delta < 10) { magnitude = "MINOR_STOCK_CHANGE"; }',
'    else if (delta <= 20) { magnitude = "SIGNIFICANT_STOCK_CHANGE"; }',
'    else { magnitude = "MAJOR_STOCK_CHANGE"; }',
'    if (delta >= 5) {',
'        counter++;',
'        events.push({',
'            eventId: "EVT-" + String(counter).padStart(4, "0"),',
'            eventType: isDecrease ? "INVENTORY_DECREASE" : "INVENTORY_INCREASE",',
'            source: "SHELF_1",',
'            timestamp: Date.now(),',
'            severity: magnitude === "MAJOR_STOCK_CHANGE" ? "HIGH" :',
'                      magnitude === "SIGNIFICANT_STOCK_CHANGE" ? "MEDIUM" : "LOW",',
'            data: {',
'                previousDistance: prevDist, currentDistance: val,',
'                delta: delta, magnitude: magnitude, isDecrease: isDecrease, pct: pct',
'            }',
'        });',
'    }',
'}',
'global.set("shelf1PrevDistance", val);',
'global.set("eventCounter", counter);',
'if (events.length > 0) {',
'    return [events.map(function(e) { return { payload: e }; })];',
'}',
'return null;'
].join('\n');

const s2StateCode = [
'// Shelf 2 Inventory Classifier & Physical Event Detector',
'// Identical logic to Shelf 1 but uses shelf2-specific context keys',
'var val = Number(msg.payload);',
'var prevDist = global.get("shelf2PrevDistance");',
'var prevState = global.get("shelf2State") || "FULL";',
'var maxDepth = global.get("shelf2MaxDepth") || 30;',
'var minDepth = global.get("shelf2MinDepth") || 5;',
'var range = maxDepth - minDepth;',
'if (range <= 0) range = 25;',
'var rawPct = Math.round((1 - (val - minDepth) / range) * 100);',
'var pct = Math.max(0, Math.min(100, rawPct));',
'if (val <= minDepth + 2 || rawPct >= 85) pct = 100;',
'else if (val >= maxDepth - 2 || rawPct <= 5) pct = 0;',
'var state, severity;',
'if (pct >= 80) { state = "FULL"; severity = "INFO"; }',
'else if (pct >= 20) { state = "LOW"; severity = "MEDIUM"; }',
'else { state = "EMPTY"; severity = "HIGH"; }',
'global.set("shelf2State", state);',
'global.set("shelf2Pct", pct);',
'global.set("shelf2Value", val);',
'',
'if ((state === "LOW" || state === "EMPTY") && prevState === "FULL") {',
'    var poCounter = (global.get("poCounter") || 0) + 1;',
'    global.set("poCounter", poCounter);',
'    var po2 = {',
'        poId: "PO-" + String(poCounter).padStart(4, "0"),',
'        shelf: "SHELF_2",',
'        item: "Controlled Narcotics",',
'        neededQty: Math.round((100 - pct) / 10),',
'        generatedAt: Date.now(),',
'        status: "AUTO_APPROVED"',
'    };',
'    var pos2 = global.get("reorderPOs") || [];',
'    pos2.unshift(po2);',
'    global.set("reorderPOs", pos2.slice(0, 20));',
'}',
'var events = [];',
'var counter = global.get("eventCounter") || 0;',
'if (prevState === "EMPTY" && state !== "EMPTY") {',
'    counter++;',
'    events.push({',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "SHELF_RESTOCKED", source: "SHELF_2", timestamp: Date.now(),',
'        severity: "INFO", data: { previousState: prevState, currentState: state, distance: val, pct: pct }',
'    });',
'}',
'if (state !== prevState && events.length === 0) {',
'    counter++;',
'    events.push({',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "INVENTORY_STATE_CHANGE", source: "SHELF_2", timestamp: Date.now(),',
'        severity: severity, data: { previousState: prevState, currentState: state, distance: val, pct: pct }',
'    });',
'}',
'if (prevDist !== undefined && prevDist !== null) {',
'    var delta = Math.abs(Number(val) - Number(prevDist));',
'    var isDecrease = Number(val) > Number(prevDist);',
'    var magnitude;',
'    if (delta < 5) { magnitude = "SENSOR_FLUCTUATION"; }',
'    else if (delta < 10) { magnitude = "MINOR_STOCK_CHANGE"; }',
'    else if (delta <= 20) { magnitude = "SIGNIFICANT_STOCK_CHANGE"; }',
'    else { magnitude = "MAJOR_STOCK_CHANGE"; }',
'    if (delta >= 5) {',
'        counter++;',
'        events.push({',
'            eventId: "EVT-" + String(counter).padStart(4, "0"),',
'            eventType: isDecrease ? "INVENTORY_DECREASE" : "INVENTORY_INCREASE",',
'            source: "SHELF_2", timestamp: Date.now(),',
'            severity: magnitude === "MAJOR_STOCK_CHANGE" ? "HIGH" :',
'                      magnitude === "SIGNIFICANT_STOCK_CHANGE" ? "MEDIUM" : "LOW",',
'            data: {',
'                previousDistance: prevDist, currentDistance: val,',
'                delta: delta, magnitude: magnitude, isDecrease: isDecrease, pct: pct',
'            }',
'        });',
'    }',
'}',
'global.set("shelf2PrevDistance", val);',
'global.set("eventCounter", counter);',
'if (events.length > 0) {',
'    return [events.map(function(e) { return { payload: e }; })];',
'}',
'return null;'
].join('\n');

flow.push({ id: FN_TEMP_STATE, type: 'function', z: T2, name: 'Temp State Classifier', func: tempStateCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 310, y: 100, wires: [[LO_EVENTS]] });
flow.push({ id: FN_HUM_STATE, type: 'function', z: T2, name: 'Humidity State Classifier', func: humStateCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 310, y: 220, wires: [[LO_EVENTS]] });

// Direct LED Controller — fires on EVERY sensor reading, reads globals, publishes immediately to ESP32
const directLedCode = [
'// Direct LED — checks tempState/humState globals + active security incidents on every reading',
'var tempState = global.get("tempState") || "SAFE";',
'var humState = global.get("humState") || "SAFE";',
'var incidents = global.get("incidents") || [];',
'var activeIncs = incidents.filter(function(i) { return i.status === "OPEN" || i.status === "ACKNOWLEDGED"; });',
'var hasCriticalIncident = activeIncs.some(function(i) { return (i.severity === "CRITICAL" || i.severity === "HIGH") && i.type !== "SENSOR_OFFLINE"; });',
'var danger = (tempState === "CRITICAL" || tempState === "WARNING" || humState === "CRITICAL" || humState === "WARNING" || hasCriticalIncident);',
'var payload = danger ? "on1" : "on2";',
'global.set("lastSentLedState", danger ? "ALERT" : "SAFE");',
'node.status({fill: danger ? "red" : "green", shape: "dot", text: danger ? "ALERT: on1" : "SAFE: on2"});',
'return [{ payload: payload }];'
].join('\n');
flow.push({ id: FN_DIRECT_LED, type: 'function', z: T2, name: 'Direct LED Controller', func: directLedCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 540, y: 160, wires: [[LO_DIRECT_LED]] });
flow.push({ id: LO_DIRECT_LED, type: 'link out', z: T2, name: 'directLed→T4', mode: 'link', links: [LI_LED], x: 740, y: 160, wires: [] });
flow.push({ id: FN_S1_STATE, type: 'function', z: T2, name: 'Shelf 1 Inventory Classifier', func: s1StateCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 320, y: 340, wires: [[LO_EVENTS]] });
flow.push({ id: FN_S2_STATE, type: 'function', z: T2, name: 'Shelf 2 Inventory Classifier', func: s2StateCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 320, y: 460, wires: [[LO_EVENTS]] });

// Environmental Persistence Timer
const persistChkCode = [
'// Environmental Persistence Detection',
'// Checks how long critical conditions have persisted',
'// Generates SUSTAINED_RISK event if critical > threshold (20s for demo)',
'var now = Date.now();',
'var DEMO_THRESHOLD = 20000; // 20 seconds for demo',
'var counter = global.get("eventCounter") || 0;',
'var tempSince = global.get("tempCriticalSince");',
'var humSince = global.get("humCriticalSince");',
'var tempPersistFired = global.get("tempPersistFired") || false;',
'var humPersistFired = global.get("humPersistFired") || false;',
'var events = [];',
'if (tempSince && (now - tempSince > DEMO_THRESHOLD) && !tempPersistFired) {',
'    counter++;',
'    global.set("tempPersistFired", true);',
'    events.push({',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "SUSTAINED_ENVIRONMENTAL_RISK",',
'        source: "TEMPERATURE", timestamp: now, severity: "CRITICAL",',
'        data: { durationMs: now - tempSince, sensor: "Temperature" }',
'    });',
'}',
'if (!tempSince) { global.set("tempPersistFired", false); }',
'if (humSince && (now - humSince > DEMO_THRESHOLD) && !humPersistFired) {',
'    counter++;',
'    global.set("humPersistFired", true);',
'    events.push({',
'        eventId: "EVT-" + String(counter).padStart(4, "0"),',
'        eventType: "SUSTAINED_ENVIRONMENTAL_RISK",',
'        source: "HUMIDITY", timestamp: now, severity: "CRITICAL",',
'        data: { durationMs: now - humSince, sensor: "Humidity" }',
'    });',
'}',
'if (!humSince) { global.set("humPersistFired", false); }',
'global.set("eventCounter", counter);',
'if (events.length > 0) {',
'    return [events.map(function(e) { return { payload: e }; })];',
'}',
'return null;'
].join('\n');

flow.push({ id: FN_PERSIST_INJ, type: 'inject', z: T2, name: 'Persistence Timer (10s)', props: [{ p: 'payload' }, { p: 'topic', vt: 'str' }], repeat: '10', crontab: '', once: true, onceDelay: '15', topic: '', payload: '', payloadType: 'date', x: 120, y: 560, wires: [[FN_PERSIST_CHK]] });
flow.push({ id: FN_PERSIST_CHK, type: 'function', z: T2, name: 'Persistence Check', func: persistChkCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 340, y: 560, wires: [[LO_EVENTS]] });

// Link Out (Tab 2 → Tab 3)
flow.push({ id: LO_EVENTS, type: 'link out', z: T2, name: 'events→T3', mode: 'link', links: [LI_T3_EVENTS], x: 560, y: 300, wires: [] });

// ============================================================
// TAB 3: Correlation & Intelligence
// ============================================================

// Link In (from Tab 2)
flow.push({ id: LI_T3_EVENTS, type: 'link in', z: T3, name: 'from T2 events', links: [LO_EVENTS, LO_HEALTH_EVENTS, LO_THRESH_REEVAL, LO_T4_EVENTS], x: 80, y: 200, wires: [[FN_CORRELATION, FN_EVENT_LOG]] });

// Correlation Engine
const correlationCode = [
'// ============================================================',
'// CORRELATION ENGINE',
'// Receives standard events from the Event Bus.',
'// For INVENTORY_DECREASE events: applies 5-case correlation.',
'// Correlation order: LOCKDOWN > ACTIVE TASK > NO ACTIVE TASK',
'// BLE presence requires: Identity + Freshness + Proximity',
'// ============================================================',
'var event = msg.payload;',
'if (!event || !event.eventType) return null;',
'var sc = global.get("shelfConfig") || {s1Id:"Shelf 1",s2Id:"Shelf 2"};',
'var sName = event.source === "SHELF_1" ? sc.s1Id : sc.s2Id;',
'',
'// === RESTOCK LOGIC (INVENTORY_INCREASE) ===',
'if (event.eventType === "INVENTORY_INCREASE") {',
'    // We must evaluate BLE freshness here just like we do for decreases',
'    var restockWorker = null;',
'    var bleStateNow = global.get("bleState") || null;',
'    if (bleStateNow && bleStateNow.workerId && (Date.now() - (bleStateNow.lastSeen || 0) <= 15000)) {',
'        restockWorker = bleStateNow.workerId;',
'    }',
'',
'    var rIncCounter = (global.get("eventCounter") || 0) + 1;',
'    global.set("eventCounter", rIncCounter);',
'    var opLogR = global.get("eventLog") || [];',
'',
'    // Track Shelf Stats for Restock',
'    var shelfStatsR = global.get("shelfStats") || {};',
'    var sKeyR = event.source || "SHELF_1";',
'    shelfStatsR[sKeyR] = shelfStatsR[sKeyR] || { totalMovements: 0, authorizedPicks: 0 };',
'    shelfStatsR[sKeyR].totalMovements++;',
'    global.set("shelfStats", shelfStatsR);',
'',
'    if (restockWorker) {',
'        // Authorized Restock: Log to timeline, no alarm',
'        opLogR.unshift({',
'            time: new Date(Date.now()).toLocaleTimeString(),',
'            date: new Date(Date.now()).toLocaleDateString(),',
'            eventId: "EVT-" + String(rIncCounter).padStart(4, "0"),',
'            eventType: "AUTHORIZED_RESTOCK",',
'            source: event.source,',
'            severity: "INFO",',
'            data: { workerId: restockWorker, details: "Worker replenished stock at " + sName }',
'        });',
'        opLogR = opLogR.slice(0, 100);',
'        global.set("eventLog", opLogR);',
'        msg.topic = "passthrough";',
'        return [msg, null];',
'    } else {',
'        // Misplaced Inventory: Creates a MEDIUM managed incident',
'        var rMgmtCounter = (global.get("incidentCounter") || 0) + 1;',
'        global.set("incidentCounter", rMgmtCounter);',
'        var rIncident = {',
'            id: "INC-" + String(rMgmtCounter).padStart(4, "0"),',
'            type: "MISPLACED_INVENTORY",',
'            severity: "MEDIUM",',
'            status: "OPEN",',
'            openedAt: Date.now(),',
'            acknowledgedAt: null,',
'            resolvedAt: null,',
'            resolutionNotes: null,',
'            source: event.source,',
'            evidenceScore: 85,',
'            recommendation: "Inspect " + sName + " for misplaced items or cross-contamination.",',
'            details: "Stock increased at " + sName + " but no registered worker was detected nearby.",',
'            eventData: event.data',
'        };',
'        var rIncidents = global.get("incidents") || [];',
'        rIncidents.unshift(rIncident);',
'        rIncidents = rIncidents.slice(0, 100);',
'        global.set("incidents", rIncidents);',
'        msg.payload = rIncident;',
'        msg.topic = "incident";',
'        return [msg, null];',
'    }',
'}',
'',
'// Only correlate INVENTORY_DECREASE events for pick/theft logic',
'if (event.eventType !== "INVENTORY_DECREASE") {',
'    // SENSOR_RECOVERED: trigger auto-resolve of SENSOR_OFFLINE incidents via output 2',
'    if (event.eventType === "SENSOR_RECOVERED") {',
'        msg.topic = "passthrough";',
'        var autoMsg = { payload: { action: "auto_resolve", type: "SENSOR_OFFLINE", source: event.source } };',
'        return [msg, autoMsg];',
'    }',
'    // SENSOR_OFFLINE: create a managed incident',
'    if (event.eventType === "SENSOR_OFFLINE") {',
'        var soCounter = (global.get("incidentCounter") || 0) + 1;',
'        global.set("incidentCounter", soCounter);',
'        var soIncident = {',
'            id: "INC-" + String(soCounter).padStart(4, "0"),',
'            type: "SENSOR_OFFLINE",',
'            severity: "HIGH",',
'            status: "OPEN",',
'            openedAt: Date.now(),',
'            acknowledgedAt: null,',
'            resolvedAt: null,',
'            resolutionNotes: null,',
'            source: event.source,',
'            evidenceScore: null,',
'            recommendation: "Check " + sName + " sensor connectivity and power supply.",',
'            details: sName + " sensor has not reported data within the expected timeout.",',
'            eventData: event.data',
'        };',
'        var soIncidents = global.get("incidents") || [];',
'        soIncidents.unshift(soIncident);',
'        soIncidents = soIncidents.slice(0, 100);',
'        global.set("incidents", soIncidents);',
'        msg.payload = soIncident;',
'        msg.topic = "incident";',
'        return [msg, null];',
'    }',
'    // SUSTAINED_ENVIRONMENTAL_RISK: create a managed incident for spoilage',
'    if (event.eventType === "SUSTAINED_ENVIRONMENTAL_RISK") {',
'        var spCounter = (global.get("incidentCounter") || 0) + 1;',
'        global.set("incidentCounter", spCounter);',
'        var spIncident = {',
'            id: "INC-" + String(spCounter).padStart(4, "0"),',
'            type: "SPOILAGE_RISK",',
'            severity: "CRITICAL",',
'            status: "OPEN",',
'            openedAt: Date.now(),',
'            acknowledgedAt: null,',
'            resolvedAt: null,',
'            resolutionNotes: null,',
'            source: event.source,',
'            evidenceScore: 99,',
'            recommendation: "Immediate inspection required for " + sName + " zone. Relocate sensitive inventory.",',
'            details: "Sustained critical " + sName.toLowerCase() + " level detected for over threshold duration.",',
'            eventData: event.data',
'        };',
'        var spIncidents = global.get("incidents") || [];',
'        spIncidents.unshift(spIncident);',
'        spIncidents = spIncidents.slice(0, 100);',
'        global.set("incidents", spIncidents);',
'        msg.payload = spIncident;',
'        msg.topic = "incident";',
'        return [msg, null];',
'    }',
'    // ENVIRONMENT_RECOVERY: trigger auto-resolve of SPOILAGE_RISK incidents via output 2',
'    if (event.eventType === "ENVIRONMENT_RECOVERY") {',
'        msg.topic = "passthrough";',
'        var autoEnvMsg = { payload: { action: "auto_resolve", type: "SPOILAGE_RISK", source: event.source } };',
'        return [msg, autoEnvMsg];',
'    }',
'    // Forward non-inventory events to health/recommendation engines',
'    msg.topic = "passthrough";',
'    return [msg, null];',
'}',
'',
'var mode = global.get("operatingMode") || "NORMAL";',
'var activePick = global.get("activePick") || null;',
'var bleState = global.get("bleState") || null;',
'var now = Date.now();',
'',
'// === BLE FRESHNESS + PROXIMITY + IDENTITY CHECK ===',
'var bleValid = false;',
'var bleWorkerId = null;',
'if (bleState && bleState.workerId) {',
'    // Time-windowing: check if worker was seen within the last 15 seconds (covers ESP32 6s scan loop + blind spots)',
'    var bleFresh = (now - (bleState.lastSeen || 0)) <= 15000; ',
'    // Even if active is false right now, if they were seen freshly, count it as valid',
'    if (bleFresh) {',
'        bleValid = true;',
'        bleWorkerId = bleState.workerId;',
'    }',
'}',
'',
'// === PICK SESSION VALIDATION ===',
'var pickValid = false;',
'var pickMatchesShelf = false;',
'var pickMatchesWorker = false;',
'if (activePick && activePick.status !== "COMPLETED" && activePick.status !== "EXPIRED") {',
'    var assignedShelf = activePick.shelfId || activePick.targetShelf || "SHELF_1";',
'    var assignedWorker = activePick.workerId || "W-106";',
'    var isPerm = activePick.isPermanent || (activePick.expiresAt > 9000000000000);',
'    var exp = isPerm ? 9999999999999 : (activePick.expiresAt || (activePick.assignedAt ? activePick.assignedAt + 300000 : (now + 300000)));',
'',
'    if (isPerm || now <= exp) {',
'        pickValid = true;',
'        pickMatchesShelf = (assignedShelf === event.source);',
'        pickMatchesWorker = bleValid && ((bleWorkerId || "").toUpperCase() === (assignedWorker || "").toUpperCase());',
'    } else {',
'        // Expire the pick session',
'        activePick.status = "EXPIRED";',
'        global.set("activePick", activePick);',
'    }',
'}',
'',
'// === CORRELATION CASES (Mandatory 4 Demonstration Scenarios) ===',
'var incidentType, severity, recommendation, details;',
'',
'// Scenario 4: LOCKDOWN MOVEMENT (Restricted Stock Movement during Lockdown)',
'if (mode === "LOCKDOWN") {',
'    incidentType = "RESTRICTED_STOCK_MOVEMENT";',
'    severity = "CRITICAL";',
'    recommendation = "Lockdown mode active. All stock movement restricted. Verify immediately.";',
'    details = "Stock movement detected during LOCKDOWN.";',
'    if (bleValid) details += " Worker " + bleWorkerId + " detected nearby.";',
'}',
'// MAINTENANCE mode: log only, no alarm',
'else if (mode === "MAINTENANCE") {',
'    incidentType = "MAINTENANCE_MOVEMENT";',
'    severity = "INFO";',
'    recommendation = "Maintenance mode. Event logged, no alarm triggered.";',
'    details = "Stock movement during maintenance window.";',
'}',
'// ACTIVE TASK on matching shelf',
'else if (pickValid && pickMatchesShelf) {',
'    if (pickMatchesWorker) {',
'        // Scenario 1: AUTHORIZED PICK',
'        // Input: Task W-104 for Shelf 1 | BLE W-104 detected | Stock decrease',
'        // Result: AUTHORIZED_PICK logged as operational event. No critical alarm triggered.',
'        incidentType = "AUTHORIZED_PICK";',
'        severity = "INFO";',
'        recommendation = "Pick confirmed. Task " + (activePick.taskId || "TSK-001") + " completed.";',
'        details = "Worker " + (bleWorkerId || activePick.workerId) + " picked from " + sName + ". Physical stock decrease confirmed.";',
'    } else {',
'        // Scenario 2: PERSONNEL MISMATCH',
'        // Input: Task W-104 for Shelf 1 | BLE W-108 detected | Stock decrease',
'        // Result: TASK_PERSONNEL_MISMATCH logged. Warning indicator active, NO physical alarm.',
'        incidentType = "TASK_PERSONNEL_MISMATCH";',
'        severity = "WARNING";',
'        recommendation = "Verify worker authorization for task " + (activePick.taskId || "TSK-001") + ".";',
'        details = "Assigned: " + (activePick.workerId || "W-104") + ", Detected: " + (bleWorkerId || "UNKNOWN/NONE") + " at " + sName + ".";',
'    }',
'}',
'// Scenario 3: POSSIBLE UNAUTHORIZED REMOVAL',
'// Input: No active task | Worker BLE detected / or no BLE | Stock decrease',
'// Result: POSSIBLE_UNAUTHORIZED_REMOVAL logged. Email alert sent, physical LED alarm active.',
'else {',
'    incidentType = "POSSIBLE_UNAUTHORIZED_REMOVAL";',
'    severity = "CRITICAL";',
'    recommendation = "Verify shelf activity and review incident evidence immediately.";',
'    details = "No active task for " + sName + ".";',
'    if (bleValid) {',
'        details += " Worker " + bleWorkerId + " detected nearby without assigned task.";',
'    } else {',
'        details += " No valid worker presence detected near " + sName + ".";',
'    }',
'}',
'',
'// === RULE-WEIGHTED EVIDENCE SCORE (deterministic weighted) ===',
'var confidence = 0;',
'if (event.eventType === "INVENTORY_DECREASE") confidence += 35;',
'if (!pickValid || !pickMatchesShelf) confidence += 25;',
'if (!bleValid) confidence += 25;',
'if (event.data && event.data.magnitude === "MAJOR_STOCK_CHANGE") confidence += 15;',
'confidence = Math.min(100, Math.max(0, confidence));',
'',
'// === UPDATE OPERATIONS & PRODUCTIVITY ANALYTICS ===',
'var workerStats = global.get("workerStats") || {};',
'var shelfStats = global.get("shelfStats") || {};',
'var sKey = (event.source || "SHELF_1").toUpperCase();',
'',
'// Ensure both shelves exist in shelfStats',
'shelfStats["SHELF_1"] = shelfStats["SHELF_1"] || { totalMovements: 0, authorizedPicks: 0, totalDwellSec: 0, avgDwellSec: 0 };',
'shelfStats["SHELF_2"] = shelfStats["SHELF_2"] || { totalMovements: 0, authorizedPicks: 0, totalDwellSec: 0, avgDwellSec: 0 };',
'',
'var dwellSec = 5;',
'if (bleState && bleState.firstSeen) {',
'    dwellSec = Math.max(1, Math.round((now - bleState.firstSeen) / 1000));',
'}',
'',
'shelfStats[sKey].totalMovements++;',
'shelfStats[sKey].totalDwellSec += dwellSec;',
'shelfStats[sKey].avgDwellSec = Math.round(shelfStats[sKey].totalDwellSec / Math.max(1, shelfStats[sKey].totalMovements));',
'',
'var isAuthorizedPick = (incidentType === "AUTHORIZED_PICK" || incidentType === "WORKER_PICK");',
'if (isAuthorizedPick) {',
'    shelfStats[sKey].authorizedPicks++;',
'}',
'global.set("shelfStats", shelfStats);',
'',
'var targetWorker = bleWorkerId || (activePick ? activePick.workerId : null);',
'if (targetWorker) {',
'    workerStats[targetWorker] = workerStats[targetWorker] || { ',
'        authorizedPicks: 0, ',
'        unplannedMovements: 0, ',
'        personnelMismatches: 0, ',
'        totalDwellSec: 0, ',
'        avgDwellSec: 0,',
'        accuracyPct: 100,',
'        rating: "HIGH"',
'    };',
'',
'    if (isAuthorizedPick) {',
'        workerStats[targetWorker].authorizedPicks++;',
'    } else if (incidentType === "UNPLANNED_MOVEMENT") {',
'        workerStats[targetWorker].unplannedMovements++;',
'    } else if (incidentType === "TASK_PERSONNEL_MISMATCH") {',
'        workerStats[targetWorker].personnelMismatches++;',
'    }',
'',
'    workerStats[targetWorker].totalDwellSec += dwellSec;',
'    var totalPicks = workerStats[targetWorker].authorizedPicks || 0;',
'    var totalErrs = (workerStats[targetWorker].unplannedMovements || 0) + (workerStats[targetWorker].personnelMismatches || 0);',
'    var totalOps = totalPicks + totalErrs;',
'',
'    workerStats[targetWorker].accuracyPct = totalOps > 0 ? Math.round((totalPicks / totalOps) * 100) : 100;',
'    workerStats[targetWorker].avgDwellSec = Math.round(workerStats[targetWorker].totalDwellSec / Math.max(1, totalOps));',
'',
'    if (workerStats[targetWorker].accuracyPct >= 90) workerStats[targetWorker].rating = "HIGH";',
'    else if (workerStats[targetWorker].accuracyPct >= 70) workerStats[targetWorker].rating = "MEDIUM";',
'    else workerStats[targetWorker].rating = "NEEDS_RETRAINING";',
'',
'    global.set("workerStats", workerStats);',
'}',
'',
'// === OPERATIONAL EVENTS (no managed incident) ===',
'if (incidentType === "AUTHORIZED_PICK" || incidentType === "MAINTENANCE_MOVEMENT") {',
'    // Complete pick session if authorized and auto-resolve open removal incidents on this shelf',
'    if (incidentType === "AUTHORIZED_PICK" && activePick) {',
'        activePick.status = "COMPLETED";',
'        global.set("activePick", activePick);',
'',
'        var incsToResolve = global.get("incidents") || [];',
'        var resolvedAny = false;',
'        for (var k = 0; k < incsToResolve.length; k++) {',
'            if ((incsToResolve[k].type === "POSSIBLE_UNAUTHORIZED_REMOVAL" || incsToResolve[k].type === "TASK_PERSONNEL_MISMATCH" || incsToResolve[k].type === "UNPLANNED_MOVEMENT") &&',
'                incsToResolve[k].source === event.source &&',
'                (incsToResolve[k].status === "OPEN" || incsToResolve[k].status === "ACKNOWLEDGED")) {',
'                incsToResolve[k].status = "RESOLVED";',
'                incsToResolve[k].resolvedAt = now;',
'                incsToResolve[k].resolutionNotes = "Auto-resolved upon authorized pick by " + (bleWorkerId || activePick.workerId);',
'                resolvedAny = true;',
'            }',
'        }',
'        if (resolvedAny) {',
'            global.set("incidents", incsToResolve);',
'        }',
'    }',
'    // Log to event timeline with classified type (operational, not incident)',
'    var opCounter = (global.get("eventCounter") || 0) + 1;',
'    global.set("eventCounter", opCounter);',
'    var opLog = global.get("eventLog") || [];',
'    opLog.unshift({',
'        time: new Date(now).toLocaleTimeString(),',
'        date: new Date(now).toLocaleDateString(),',
'        eventId: "EVT-" + String(opCounter).padStart(4, "0"),',
'        eventType: incidentType,',
'        source: event.source,',
'        severity: severity,',
'        data: event.data',
'    });',
'    opLog = opLog.slice(0, 100);',
'    global.set("eventLog", opLog);',
'    // Route as passthrough — still reaches Health Score for dashboard refresh',
'    // but does NOT create a managed incident or appear in Active Incident Queue',
'    msg.payload = { type: incidentType, severity: severity, source: event.source, details: details };',
'    msg.topic = "passthrough";',
'    return [msg, null];',
'}',
'',
'// === BUILD MANAGED INCIDENT (suspicious/fault events only) ===',
'var incCounter = (global.get("incidentCounter") || 0) + 1;',
'global.set("incidentCounter", incCounter);',
'',
'var incident = {',
'    id: "INC-" + String(incCounter).padStart(4, "0"),',
'    type: incidentType,',
'    severity: severity,',
'    status: "OPEN",',
'    openedAt: now,',
'    acknowledgedAt: null,',
'    resolvedAt: null,',
'    resolutionNotes: null,',
'    source: event.source,',
'    evidenceScore: confidence,',
'    recommendation: recommendation,',
'    details: details,',
'    eventData: event.data',
'};',
'',
'// Add to incidents list (keep all in history)',
'var incidents = global.get("incidents") || [];',
'incidents.unshift(incident);',
'incidents = incidents.slice(0, 100);',
'global.set("incidents", incidents);',
'',
'msg.payload = incident;',
'msg.topic = "incident";',
'return [msg, null];'
].join('\n');

flow.push({ id: FN_CORRELATION, type: 'function', z: T3, name: 'Correlation Engine', func: correlationCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 320, y: 160, wires: [[FN_HEALTH_SCORE, FN_DEDUP_EMAIL, FN_LED_CTRL]] });

// Event Logger
const eventLogCode = [
'// Centralized Event Logger',
'// Stores all events in chronological order (newest first)',
'// Timeline is NEVER severity-sorted, only chronological',
'var event = msg.payload;',
'if (!event || !event.eventId) return null;',
'var log = global.get("eventLog") || [];',
'log.unshift({',
'    time: new Date(event.timestamp).toLocaleTimeString(),',
'    date: new Date(event.timestamp).toLocaleDateString(),',
'    eventId: event.eventId,',
'    eventType: event.eventType,',
'    source: event.source,',
'    severity: event.severity,',
'    data: event.data',
'});',
'log = log.slice(0, 100);',
'global.set("eventLog", log);',
'msg.payload = log;',
'msg.topic = "timeline";',
'return msg;'
].join('\n');

flow.push({ id: FN_EVENT_LOG, type: 'function', z: T3, name: 'Event Logger', func: eventLogCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 300, y: 300, wires: [[LO_OUTPUTS]] });

// Health Score Calculator
const healthScoreCode = [
'// Warehouse Health Score Calculator',
'// Reads current states from global context',
'// Computes health, recommendations, and active alerts summary',
'var tempState = global.get("tempState") || "SAFE";',
'var humState = global.get("humState") || "SAFE";',
'var shelf1State = global.get("shelf1State") || "FULL";',
'var shelf2State = global.get("shelf2State") || "FULL";',
'var sc = global.get("shelfConfig") || { s1Id: "Shelf 1", s2Id: "Shelf 2" };',
'var tempValue = global.get("tempValue") || 0;',
'var humValue = global.get("humValue") || 0;',
'var shelf1Pct = global.get("shelf1Pct") || 100;',
'var shelf2Pct = global.get("shelf2Pct") || 100;',
'var shelf1Value = global.get("shelf1Value") || 0;',
'var shelf2Value = global.get("shelf2Value") || 0;',
'var incidents = global.get("incidents") || [];',
'var activeIncs = incidents.filter(function(i) { return i.status === "OPEN" || i.status === "ACKNOWLEDGED"; });',
'',
'// Health Score computation',
'var health = 100;',
'var deductions = [];',
'if (tempState === "CRITICAL") { health -= 20; deductions.push("Temperature Critical: -20"); }',
'else if (tempState === "WARNING") { health -= 10; deductions.push("Temperature Warning: -10"); }',
'if (humState === "CRITICAL") { health -= 20; deductions.push("Humidity Critical: -20"); }',
'else if (humState === "WARNING") { health -= 10; deductions.push("Humidity Warning: -10"); }',
'if (shelf1State === "EMPTY") { health -= 10; deductions.push("Shelf 1 Empty: -10"); }',
'else if (shelf1State === "LOW") { health -= 5; deductions.push("Shelf 1 Low Stock: -5"); }',
'if (shelf2State === "EMPTY") { health -= 10; deductions.push("Shelf 2 Empty: -10"); }',
'else if (shelf2State === "LOW") { health -= 5; deductions.push("Shelf 2 Low Stock: -5"); }',
'// REMEDIATION 2: Deduct for offline sensors (current-state, not cumulative)',
'var sensorHealthArr = global.get("sensorHealth") || [];',
'var offlineSensorCount = 0;',
'sensorHealthArr.forEach(function(sh) {',
'    if (sh.status === "OFFLINE") {',
'        offlineSensorCount++;',
'        deductions.push(sh.sensor + " Offline: -15");',
'    }',
'});',
'if (offlineSensorCount > 0) { health -= offlineSensorCount * 15; }',
'// Deduct for active critical incidents (excludes SENSOR_OFFLINE type to avoid double counting)',
'var critCount = activeIncs.filter(function(i) { return i.severity === "CRITICAL" && i.type !== "SENSOR_OFFLINE"; }).length;',
'if (critCount > 0) { health -= critCount * 15; deductions.push("Critical Incidents (" + critCount + "): -" + (critCount * 15)); }',
'health = Math.max(0, health);',
'',
'var healthRating, healthColor;',
'if (health >= 80) { healthRating = "Excellent"; healthColor = "#4CAF50"; }',
'else if (health >= 50) { healthRating = "Warning"; healthColor = "#FF9800"; }',
'else { healthRating = "Critical"; healthColor = "#F44336"; }',
'global.set("healthScore", health);',
'global.set("healthRating", healthRating);',
'',
'// Recommendations',
'var recommendations = [];',
'if (tempState === "CRITICAL") recommendations.push({ action: "Check Cooling System Immediately", priority: "CRITICAL", icon: "❄️" });',
'if (tempState === "WARNING") recommendations.push({ action: "Monitor Temperature Trends", priority: "MEDIUM", icon: "🌡️" });',
'if (humState === "CRITICAL") recommendations.push({ action: "Inspect Ventilation System", priority: "CRITICAL", icon: "💨" });',
'if (humState === "WARNING") recommendations.push({ action: "Check Dehumidifiers", priority: "MEDIUM", icon: "💧" });',
'if (shelf1State === "EMPTY") recommendations.push({ action: "Restock Shelf 1 Immediately", priority: "HIGH", icon: "📦" });',
'if (shelf2State === "EMPTY") recommendations.push({ action: "Restock Shelf 2 Immediately", priority: "HIGH", icon: "📦" });',
'if (shelf1State === "LOW") recommendations.push({ action: "Plan Shelf 1 Restocking", priority: "LOW", icon: "📋" });',
'if (shelf2State === "LOW") recommendations.push({ action: "Plan Shelf 2 Restocking", priority: "LOW", icon: "📋" });',
'activeIncs.forEach(function(i) {',
'    if (i.recommendation) recommendations.push({ action: i.recommendation, priority: i.severity, icon: "⚠️" });',
'});',
'if (recommendations.length === 0) recommendations.push({ action: "All Systems Normal", priority: "INFO", icon: "✅" });',
'var so = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 };',
'recommendations.sort(function(a,b) { return (so[a.priority]||4)-(so[b.priority]||4); });',
'',
'// Active Incident Queue (severity sorted, OPEN and ACKNOWLEDGED only)',
'activeIncs.sort(function(a,b) { return (so[a.severity]||4)-(so[b.severity]||4); });',
'',
'// Build output messages',
'var healthMsg = { payload: { score: health, rating: healthRating, color: healthColor, deductions: deductions,',
'    tempState: tempState, humState: humState, shelf1State: shelf1State, shelf2State: shelf2State,',
'    tempValue: tempValue, humValue: humValue, shelf1Pct: shelf1Pct, shelf2Pct: shelf2Pct,',
'    shelf1Value: shelf1Value, shelf2Value: shelf2Value, activeIncidents: activeIncs.length',
'}, topic: "health" };',
'var recommendMsg = { payload: recommendations, topic: "recommendations" };',
'var activeQMsg = { payload: activeIncs, topic: "active_queue" };',
'var alertMsg = { payload: { tempState: tempState, tempValue: tempValue, humState: humState, humValue: humValue,',
'    shelf1State: shelf1State, shelf1Pct: shelf1Pct, shelf1Value: shelf1Value, s1Id: sc.s1Id,',
'    shelf2State: shelf2State, shelf2Pct: shelf2Pct, shelf2Value: shelf2Value, s2Id: sc.s2Id,',
'    healthScore: health, healthRating: healthRating, healthColor: healthColor',
'}, topic: "alerts" };',
'',
'// Send all on output 1 sequentially',
'return [[healthMsg, recommendMsg, activeQMsg, alertMsg]];'
].join('\n');

flow.push({ id: INJ_HEALTH_TICK, type: 'inject', z: T3, name: 'Active Alerts & Health Tick (3s)', props: [{ p: 'payload' }, { p: 'topic', vt: 'str' }], repeat: '3', crontab: '', once: true, onceDelay: '1', topic: '', payload: '', payloadType: 'date', x: 320, y: 100, wires: [[FN_HEALTH_SCORE]] });
flow.push({ id: FN_HEALTH_SCORE, type: 'function', z: T3, name: 'Health & Recommendations', func: healthScoreCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 570, y: 100, wires: [[LO_OUTPUTS]] });

// Email Deduplication
const dedupEmailCode = [
'// Alert Deduplication Engine',
'// Only sends email on meaningful incident transition',
'// Prevents repeated emails for the same condition',
'var incident = msg.payload;',
'if (!incident || !incident.type) return null;',
'// Only email for CRITICAL severity incidents',
'if (incident.severity !== "CRITICAL") return null;',
'// Check if we already emailed for this type recently',
'var lastEmailKey = "lastEmail_" + incident.type + ":" + incident.source;',
'var lastEmail = global.get(lastEmailKey) || 0;',
'var now = Date.now();',
'// Deduplicate: only send if >60s since last email of same type',
'if (now - lastEmail < 60000) return null;',
'global.set(lastEmailKey, now);',
'msg.topic = "⚠️ Warehouse Alert: " + incident.type;',
'msg.payload = "CRITICAL ALERT\\n\\n" +',
'    "Incident: " + incident.id + "\\n" +',
'    "Type: " + incident.type + "\\n" +',
'    "Source: " + incident.source + "\\n" +',
'    "Details: " + incident.details + "\\n" +',
'    "Evidence Score: " + incident.evidenceScore + "/100\\n" +',
'    "Recommendation: " + incident.recommendation + "\\n" +',
'    "Time: " + new Date().toLocaleString() + "\\n\\n" +',
'    "Please investigate immediately.";',
'return msg;'
].join('\n');

flow.push({ id: FN_DEDUP_EMAIL, type: 'function', z: T3, name: 'Alert Deduplication', func: dedupEmailCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 560, y: 200, wires: [[LO_OUTPUTS]] });

const ledCtrlCode = [
'// LED Controller Logic',
'// Triggered on incident creation/acknowledgement or correlation events',
'var incidents = global.get("incidents") || [];',
'var activeIncs = incidents.filter(function(i) { return i.status === "OPEN" || i.status === "ACKNOWLEDGED"; });',
'var hasCriticalIncident = activeIncs.some(function(i) { return (i.severity === "CRITICAL" || i.severity === "HIGH") && i.type !== "SENSOR_OFFLINE"; });',
'var tempState = global.get("tempState") || "SAFE";',
'var humState = global.get("humState") || "SAFE";',
'var hasAlertEnv = (tempState === "CRITICAL" || tempState === "WARNING" || humState === "CRITICAL" || humState === "WARNING");',
'var danger = (hasCriticalIncident || hasAlertEnv);',
'var targetState = danger ? "ALERT" : "SAFE";',
'global.set("lastSentLedState", targetState);',
'var msg = { payload: danger ? "on1" : "on2" };',
'node.status({fill: danger ? "red" : "green", shape: "dot", text: danger ? "ALERT: on1" : "SAFE: on2"});',
'return [msg];'
].join('\n');

// Wire LED Controller DIRECTLY to MQTT out — bypasses the router to avoid msg.topic overriding the configured MQTT topic
flow.push({ id: FN_LED_CTRL, type: 'function', z: T3, name: 'LED Controller', func: ledCtrlCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 540, y: 300, wires: [[LO_LED]] });
flow.push({ id: LO_LED, type: 'link out', z: T3, name: 'led→T4', mode: 'link', links: [LI_LED], x: 740, y: 300, wires: [] });

// Recommend engine is inside healthScore node. Tamper history handled on T4.
// Link Out (Tab 3 → Tab 4)
flow.push({ id: LO_OUTPUTS, type: 'link out', z: T3, name: 'outputs→T4', mode: 'link', links: [LI_T4_OUTPUTS], x: 760, y: 200, wires: [] });

// ============================================================
// TAB 4: Dashboard & Outputs
// ============================================================

// Link In nodes (from Tab 1 for raw gauge data)
// S1/S2 now route through a prep function to pre-compute pct/state/color for AngularJS templates
const FN_S1_PREP = 'fn04_s1prep';
const FN_S2_PREP = 'fn04_s2prep';
const FN_DYN_TEMP = 'fn04_dyntemp';
const FN_DYN_HUM = 'fn04_dynhum';
const dynTempCode = [
    'var val = parseFloat(msg.payload);',
    'if (!isNaN(val)) {',
    '    var min = Math.min(15, Math.floor(val / 5) * 5);',
    '    var max = Math.max(40, Math.ceil(val / 5) * 5);',
    '    msg.ui_control = { min: min, max: max };',
    '}',
    'return msg;'
].join('\n');
const dynHumCode = [
    'var val = parseFloat(msg.payload);',
    'if (!isNaN(val)) {',
    '    var min = Math.min(20, Math.floor(val / 10) * 10);',
    '    var max = Math.max(100, Math.ceil(val / 10) * 10);',
    '    msg.ui_control = { min: min, max: max };',
    '}',
    'return msg;'
].join('\n');

flow.push({ id: LI_T4_TEMP, type: 'link in', z: T4, name: 'raw temp', links: [LO_TEMP], x: 80, y: 60, wires: [[FN_DYN_TEMP, CHART_TEMP, TEXT_TEMP]] });
flow.push({ id: FN_DYN_TEMP, type: 'function', z: T4, name: 'Dyn Temp Gauge', func: dynTempCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 200, y: 30, wires: [[GAUGE_TEMP]] });
flow.push({ id: LI_T4_HUM, type: 'link in', z: T4, name: 'raw hum', links: [LO_HUM], x: 80, y: 120, wires: [[FN_DYN_HUM, CHART_HUM, TEXT_HUM]] });
flow.push({ id: FN_DYN_HUM, type: 'function', z: T4, name: 'Dyn Hum Gauge', func: dynHumCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 200, y: 90, wires: [[GAUGE_HUM]] });
flow.push({ id: LI_T4_S1, type: 'link in', z: T4, name: 'raw s1', links: [LO_S1], x: 80, y: 180, wires: [[GAUGE_DIST, CHART_S1, TEXT_DIST, FN_S1_PREP]] });
flow.push({ id: LI_T4_S2, type: 'link in', z: T4, name: 'raw s2', links: [LO_S2], x: 80, y: 240, wires: [[CHART_S2, FN_S2_PREP, GAUGE_S2, TEXT_S2]] });

// BLE detected devices link in (from Tab 1 BLE receiver)
flow.push({ id: LI_T4_BLE, type: 'link in', z: T4, name: 'from BLE scan', links: [LO_BLE], x: 80, y: 300, wires: [[TMPL_BLE_DET]] });

// Shelf template prep functions: pre-compute percentage, state, color, barWidth
// This avoids using Math.* inside AngularJS templates (which is undefined in AngularJS scope)
const shelf1PrepCode = [
'var sc = global.get("shelfConfig") || { s1Id: "Shelf 1", s1Drug: "Unknown" };',
'var dist = parseFloat(msg.payload);',
'var pct = Math.max(0, Math.min(100, Math.round((1 - dist / 30) * 100)));',
'var state = dist <= 10 ? "FULL" : dist <= 20 ? "LOW" : "EMPTY";',
'var color = dist <= 10 ? "#4CAF50" : dist <= 20 ? "#FF9800" : "#F44336";',
'msg.payload = { distance: dist, pct: pct, state: state, color: color, barWidth: pct + "%", shelfId: sc.s1Id, drugName: sc.s1Drug };',
'return msg;'
].join('\n');
const shelf2PrepCode = [
'var sc = global.get("shelfConfig") || { s2Id: "Shelf 2", s2Drug: "Unknown" };',
'var dist = parseFloat(msg.payload);',
'var pct = Math.max(0, Math.min(100, Math.round((1 - dist / 30) * 100)));',
'var state = dist <= 10 ? "FULL" : dist <= 20 ? "LOW" : "EMPTY";',
'var color = dist <= 10 ? "#4CAF50" : dist <= 20 ? "#FF9800" : "#F44336";',
'msg.payload = { distance: dist, pct: pct, state: state, color: color, barWidth: pct + "%", shelfId: sc.s2Id, drugName: sc.s2Drug };',
'return msg;'
].join('\n');
flow.push({ id: FN_S1_PREP, type: 'function', z: T4, name: 'S1 Card Prep', func: shelf1PrepCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 300, y: 660, wires: [[TMPL_SHELF1]] });
flow.push({ id: FN_S2_PREP, type: 'function', z: T4, name: 'S2 Card Prep', func: shelf2PrepCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 300, y: 700, wires: [[TMPL_SHELF2]] });
flow.push({ id: LI_T4_HEALTH, type: 'link in', z: T4, name: 'sensor health', links: [LO_HEALTH], x: 80, y: 300, wires: [[TMPL_SENSOR_HP]] });

// Link In from Tab 3 outputs
flow.push({ id: LI_T4_OUTPUTS, type: 'link in', z: T4, name: 'from T3 outputs', links: [LO_OUTPUTS], x: 80, y: 380, wires: [[FN_ROUTER, 'fn_analytics01']] });

// Output Router (switches by msg.topic)
const routerCode = [
'// Output Router',
'// Routes messages from Tab 3 to the correct dashboard widget or output node',
'var topic = msg.topic || "";',
'// Output order: [health, recommendations, active_queue, alerts, timeline, led, email, incident]',
'if (topic === "health") return [msg, null, null, null, null, null, null, null];',
'if (topic === "recommendations") return [null, msg, null, null, null, null, null, null];',
'if (topic === "active_queue") return [null, null, msg, null, null, null, null, null];',
'if (topic === "alerts") return [null, null, null, msg, null, null, null, null];',
'if (topic === "timeline") return [null, null, null, null, msg, null, null, null];',
'if (topic === "led") return [null, null, null, null, null, msg, null, null];',
'// Email messages (from dedup)',
'if (msg.topic && msg.topic.indexOf("Warehouse Alert") >= 0) return [null, null, null, null, null, null, msg, null];',
'// Incident passthrough for incident management',
'if (topic === "incident") return [null, null, null, null, null, null, null, msg];',
'// Passthrough events without specific topic go to timeline',
'if (topic === "passthrough") return [null, null, null, null, null, null, null, null];',
'return [null, null, null, null, null, null, null, null];'
].join('\n');

flow.push({ id: FN_ROUTER, type: 'function', z: T4, name: 'Output Router', func: routerCode, outputs: 8, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 290, y: 380,
    wires: [
        [TMPL_HEALTH],           // 0: health
        [TMPL_RECOMMEND],        // 1: recommendations
        [TMPL_ACTIVE_Q],         // 2: active_queue
        [TMPL_ALERTS],           // 3: alerts
        [TMPL_TIMELINE],         // 4: timeline
        [LED_ALERT],             // 5: led → single MQTT out
        [EMAIL],                 // 6: email
        [TMPL_INC_MGMT]          // 7: incident
    ]
});

// Preserved Gauges (re-parented to Tab 4)
flow.push({ id: GAUGE_TEMP, type: 'ui_gauge', z: T4, name: '', group: GRP_ENV, order: 1, width: '3', height: '3', gtype: 'gage', title: 'Temperature', label: '°C', format: '{{value}}', min: '15', max: '40', colors: ['#4CAF50','#FF9800','#F44336'], seg1: '30', seg2: '32', diff: false, className: '', x: 300, y: 60, wires: [] });
flow.push({ id: GAUGE_HUM, type: 'ui_gauge', z: T4, name: '', group: GRP_ENV, order: 2, width: '3', height: '3', gtype: 'gage', title: 'Humidity', label: '%', format: '{{value}}', min: '20', max: '100', colors: ['#4CAF50','#FF9800','#F44336'], seg1: '70', seg2: '80', diff: false, className: '', x: 300, y: 120, wires: [] });
flow.push({ id: GAUGE_DIST, type: 'ui_gauge', z: T4, name: '', group: GRP_ENV, order: 3, width: '3', height: '3', gtype: 'wave', title: 'Distance S1', label: 'cm', format: '{{value}}', min: 0, max: '100', colors: ['#4CAF50','#FF9800','#F44336'], seg1: '', seg2: '', diff: false, className: '', x: 300, y: 180, wires: [] });
flow.push({ id: GAUGE_S2, type: 'ui_gauge', z: T4, name: '', group: GRP_ENV, order: 4, width: '3', height: '3', gtype: 'wave', title: 'Distance S2', label: 'cm', format: '{{value}}', min: 0, max: '100', colors: ['#4CAF50','#FF9800','#F44336'], seg1: '', seg2: '', diff: false, className: '', x: 300, y: 220, wires: [] });

// Preserved Charts (re-parented to Tab 4)
flow.push({ id: CHART_TEMP, type: 'ui_chart', z: T4, name: '', group: GRP_HIST, order: 1, width: '6', height: '4', label: 'Temperature History', chartType: 'line', legend: 'false', xformat: 'HH:mm:ss', interpolate: 'bezier', nodata: '', dot: false, ymin: '', ymax: '', removeOlder: 1, removeOlderPoints: '', removeOlderUnit: '3600', cutout: 0, useOneColor: false, useUTC: false, colors: ['#F44336','#aec7e8','#ff7f0e','#2ca02c','#98df8a','#ff0000','#ff9896','#9467bd','#c5b0d5'], outputs: 1, useDifferentColor: false, className: '', x: 540, y: 60, wires: [[]] });
flow.push({ id: CHART_HUM, type: 'ui_chart', z: T4, name: '', group: GRP_HIST, order: 2, width: '6', height: '4', label: 'Humidity History', chartType: 'line', legend: 'false', xformat: 'HH:mm:ss', interpolate: 'bezier', nodata: '', dot: false, ymin: '', ymax: '', removeOlder: 1, removeOlderPoints: '', removeOlderUnit: '3600', cutout: 0, useOneColor: false, useUTC: false, colors: ['#2196F3','#aec7e8','#ff7f0e','#2ca02c','#98df8a','#d62728','#ff9896','#9467bd','#c5b0d5'], outputs: 1, useDifferentColor: false, className: '', x: 540, y: 120, wires: [[]] });
flow.push({ id: CHART_S1, type: 'ui_chart', z: T4, name: '', group: GRP_HIST, order: 3, width: '6', height: '4', label: 'Shelf 1 Distance History', chartType: 'line', legend: 'false', xformat: 'HH:mm:ss', interpolate: 'bezier', nodata: '', dot: false, ymin: '', ymax: '', removeOlder: 1, removeOlderPoints: '', removeOlderUnit: '3600', cutout: 0, useOneColor: false, useUTC: false, colors: ['#FF9800','#aec7e8','#ff7f0e','#2ca02c','#98df8a','#d62728','#ff9896','#9467bd','#c5b0d5'], outputs: 1, useDifferentColor: false, className: '', x: 540, y: 180, wires: [[]] });
flow.push({ id: CHART_S2, type: 'ui_chart', z: T4, name: '', group: GRP_HIST, order: 4, width: '6', height: '4', label: 'Shelf 2 Distance History', chartType: 'line', legend: 'false', xformat: 'HH:mm:ss', interpolate: 'bezier', nodata: '', dot: false, ymin: '', ymax: '', removeOlder: 1, removeOlderPoints: '', removeOlderUnit: '3600', cutout: 0, useOneColor: false, useUTC: false, colors: ['#9C27B0','#aec7e8','#ff7f0e','#2ca02c','#98df8a','#d62728','#ff9896','#9467bd','#c5b0d5'], outputs: 1, useDifferentColor: false, className: '', x: 540, y: 240, wires: [[]] });

// Preserved Text displays
flow.push({ id: TEXT_TEMP, type: 'ui_text', z: T4, group: GRP_VALUES, order: 1, width: '6', height: '1', name: '', label: '🌡️ Current Temperature', format: '{{msg.payload}} °C', layout: 'row-spread', className: '', style: false, font: '', fontSize: '16', color: '#2c3e50', x: 540, y: 300, wires: [] });
flow.push({ id: TEXT_HUM, type: 'ui_text', z: T4, group: GRP_VALUES, order: 2, width: '6', height: '1', name: '', label: '💧 Current Humidity', format: '{{msg.payload}} %', layout: 'row-spread', className: '', style: false, font: '', fontSize: '16', color: '#2c3e50', x: 540, y: 340, wires: [] });
flow.push({ id: TEXT_DIST, type: 'ui_text', z: T4, group: GRP_VALUES, order: 3, width: '6', height: '1', name: '', label: '📏 Current Distance S1', format: '{{msg.payload}} cm', layout: 'row-spread', className: '', style: false, font: '', fontSize: '16', color: '#2c3e50', x: 540, y: 380, wires: [] });
flow.push({ id: TEXT_S2, type: 'ui_text', z: T4, group: GRP_VALUES, order: 4, width: '6', height: '1', name: '', label: '📏 Current Distance S2', format: '{{msg.payload}} cm', layout: 'row-spread', className: '', style: false, font: '', fontSize: '16', color: '#2c3e50', x: 540, y: 420, wires: [] });

// Preserved MQTT OUT (re-parented to Tab 4) — Single LED Control node
flow.push({ id: LI_LED, type: 'link in', z: T4, name: 'led from T2+T3', links: [LO_LED, LO_DIRECT_LED], x: 380, y: 440, wires: [[LED_ALERT]] });
flow.push({ id: LED_ALERT, type: 'mqtt out', z: T4, name: 'LED Control', topic: 'bkl/LED', qos: '1', retain: 'true', respTopic: '', contentType: '', userProps: '', correl: '', expiry: '', broker: BROKER, x: 540, y: 440, wires: [] });

// Preserved Email
flow.push({ id: EMAIL, type: 'e-mail', z: T4, server: 'smtp.gmail.com', port: '465', authtype: 'BASIC', saslformat: true, token: 'oauth2Response.access_token', secure: true, tls: false, name: 'vishalsic26@gmail.com', dname: 'Warehouse Alert', x: 540, y: 520, wires: [] });

// ============================================================
// DASHBOARD TEMPLATES
// ============================================================
const analyticsTmpl = '<style>  @import url(\'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap\');  .analytics-panel {    font-family: \'Inter\', system-ui, -apple-system, sans-serif;    color: #334155;    height: 100%;    display: flex;    flex-direction: column;    box-sizing: border-box;  }  .section-title {    font-size: 11px;    font-weight: 700;    text-transform: uppercase;    letter-spacing: 0.5px;    color: #64748b;    margin-bottom: 8px;    border-bottom: 1px solid #e2e8f0;    padding-bottom: 4px;  }  .stat-row {    display: flex;    justify-content: space-between;    align-items: center;    padding: 6px 0;    font-size: 13px;  }  .stat-val {    font-weight: 600;    color: #0f172a;  }  .stat-sub {    font-size: 11px;    color: #64748b;  }</style><div class="analytics-panel">  <div style="font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 12px;">    📊 Operations & Productivity Analytics  </div>  <div style="flex-grow: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; overflow-y: auto;">    <div>      <div class="section-title">Worker Activity</div>      <div style="max-height: 130px; overflow-y: auto;">        <div ng-repeat="(worker, stats) in msg.payload.workerStats" class="stat-row">          <div>            <span style="font-weight: 600;">{{worker}}</span>            <div class="stat-sub">Picks: {{stats.authorizedPicks}} | Dwell: {{stats.avgDwellSec}}s</div>          </div>          <div class="stat-val" ng-style="{\'color\': stats.unplannedMovements > 0 || stats.personnelMismatches > 0 ? \'#ef4444\' : \'#10b981\'}">            {{stats.rating}} ({{stats.accuracyPct}}%)          </div>        </div>        <div ng-if="!msg.payload.workerStats || (msg.payload.workerStats | json) === \'{}\'" style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px;">          No worker activity logged.        </div>      </div>    </div>    <div>      <div class="section-title">Shelf Traffic</div>      <div style="max-height: 130px; overflow-y: auto;">        <div ng-repeat="(shelf, stats) in msg.payload.shelfStats" class="stat-row">          <div>            <span style="font-weight: 600;">{{shelf === \'SHELF_1\' ? (msg.payload.shelfConfig.s1Id || \'Shelf 1\') : shelf === \'SHELF_2\' ? (msg.payload.shelfConfig.s2Id || \'Shelf 2\') : shelf}}</span>            <div class="stat-sub">Avg Dwell: {{stats.avgDwellSec}}s</div>          </div>          <div class="stat-val" style="color: #10b981;">            Picks: {{stats.authorizedPicks}}          </div>        </div>        <div ng-if="!msg.payload.shelfStats || (msg.payload.shelfStats | json) === \'{}\'" style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px;">          No traffic logged.        </div>      </div>    </div>  </div></div>';

const healthTmpl = '<style>.hc{background:#ffffff;border:1px solid #cfd8dc;border-radius:16px;padding:16px;margin:2px;position:relative;box-shadow:0 4px 12px rgba(0,0,0,0.05);height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between}.hc::before{content:"";position:absolute;top:0;left:0;right:0;height:4px;background:{{msg.payload.color || \'#4CAF50\'}}}.hs{font-size:44px;font-weight:800;letter-spacing:-1px;margin:4px 0;color:#2c3e50}.hl{font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:1.5px}.hr{font-size:15px;font-weight:600;margin-top:2px}.hd{font-size:11px;color:#546E7A;padding:4px 0;border-bottom:1px solid #eceff1;line-height:1.3}</style><div class="hc"><div><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><div class="hl">Warehouse Health</div><div class="hs" style="color:{{msg.payload.color || \'#4CAF50\'}}">{{msg.payload.score !== undefined ? msg.payload.score : 100}}%</div><div class="hr" style="color:{{msg.payload.color || \'#4CAF50\'}}">{{msg.payload.rating || \'Excellent\'}}</div></div><div style="font-size:44px;opacity:0.3">🏭</div></div></div><div ng-if="msg.payload.deductions.length > 0" style="margin-top:8px;padding-top:6px;border-top:1px solid #eceff1;max-height:140px;overflow-y:auto"><div class="hd" ng-repeat="d in msg.payload.deductions">⚠️ {{d}}</div></div><div ng-if="!msg.payload || msg.payload.deductions.length === 0" style="margin-top:8px;padding-top:6px;border-top:1px solid #eceff1"><div style="font-size:12px;color:#4CAF50">✅ No issues detected</div></div></div>';

const alertsTmpl = '<style>.ag{display:flex;flex-wrap:wrap;gap:8px;padding:5px}.ai{flex:1 1 calc(50% - 8px);min-width:130px;background:#ffffff;border:1px solid #cfd8dc;border-radius:12px;padding:14px;transition:transform 0.2s;box-shadow:0 2px 6px rgba(0,0,0,0.03)}.ai:hover{transform:translateY(-2px)}.al{font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px}.av{font-size:22px;font-weight:700;color:#2c3e50}.as{font-size:12px;font-weight:600;margin-top:4px}</style><div class="ag"><div class="ai" style="border-left:3px solid" ng-style="{\'border-left-color\':(msg.payload.tempState || \'SAFE\')===\'CRITICAL\'?\'#F44336\':(msg.payload.tempState || \'SAFE\')===\'WARNING\'?\'#FF9800\':\'#4CAF50\'}"><div class="al">🌡️ Temperature</div><div class="av">{{msg.payload.tempValue !== undefined ? msg.payload.tempValue : 0}}°C</div><div class="as" ng-style="{color:(msg.payload.tempState || \'SAFE\')===\'CRITICAL\'?\'#F44336\':(msg.payload.tempState || \'SAFE\')===\'WARNING\'?\'#FF9800\':\'#4CAF50\'}">{{msg.payload.tempState || \'SAFE\'}}</div></div><div class="ai" style="border-left:3px solid" ng-style="{\'border-left-color\':(msg.payload.humState || \'SAFE\')===\'CRITICAL\'?\'#F44336\':(msg.payload.humState || \'SAFE\')===\'WARNING\'?\'#FF9800\':\'#4CAF50\'}"><div class="al">💧 Humidity</div><div class="av">{{msg.payload.humValue !== undefined ? msg.payload.humValue : 0}}%</div><div class="as" ng-style="{color:(msg.payload.humState || \'SAFE\')===\'CRITICAL\'?\'#F44336\':(msg.payload.humState || \'SAFE\')===\'WARNING\'?\'#FF9800\':\'#4CAF50\'}">{{msg.payload.humState || \'SAFE\'}}</div></div><div class="ai" style="border-left:3px solid" ng-style="{\'border-left-color\':(msg.payload.shelf1State || \'FULL\')===\'EMPTY\'?\'#F44336\':(msg.payload.shelf1State || \'FULL\')===\'LOW\'?\'#FF9800\':\'#4CAF50\'}"><div class="al">📦 {{msg.payload.s1Id || \'Shelf 1\'}}</div><div class="av">{{msg.payload.shelf1Pct !== undefined ? msg.payload.shelf1Pct : 100}}%</div><div class="as" ng-style="{color:(msg.payload.shelf1State || \'FULL\')===\'EMPTY\'?\'#F44336\':(msg.payload.shelf1State || \'FULL\')==\'LOW\'?\'#FF9800\':\'#4CAF50\'}">{{msg.payload.shelf1State || \'FULL\'}}</div></div><div class="ai" style="border-left:3px solid" ng-style="{\'border-left-color\':(msg.payload.shelf2State || \'FULL\')===\'EMPTY\'?\'#F44336\':(msg.payload.shelf2State || \'FULL\')===\'LOW\'?\'#FF9800\':\'#4CAF50\'}"><div class="al">📦 {{msg.payload.s2Id || \'Shelf 2\'}}</div><div class="av">{{msg.payload.shelf2Pct !== undefined ? msg.payload.shelf2Pct : 100}}%</div><div class="as" ng-style="{color:(msg.payload.shelf2State || \'FULL\')===\'EMPTY\'?\'#F44336\':(msg.payload.shelf2State || \'FULL\')===\'LOW\'?\'#FF9800\':\'#4CAF50\'}">{{msg.payload.shelf2State || \'FULL\'}}</div></div></div>';

// Shelf templates now receive pre-computed { distance, pct, state, color, barWidth } from prep functions
const shelf1Tmpl = '<style>.sc1{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:8px;text-align:center;position:relative;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.sc1 .sp{font-size:24px;font-weight:800}.pb1{height:6px;background:#eceff1;border-radius:3px;margin-top:8px;overflow:hidden}.pf1{height:100%;border-radius:3px;transition:width 0.5s ease}</style><div class="sc1"><div style="font-size:24px;margin-bottom:4px">📦</div><div style="font-size:10px;color:#78909C;text-transform:uppercase;letter-spacing:1px">{{msg.payload.shelfId}}</div><div style="font-size:12px;font-weight:700;color:#1565C0;margin-bottom:2px">{{msg.payload.drugName}}</div><div class="sp" ng-style="{color:msg.payload.color || \'#4CAF50\'}">{{msg.payload.pct !== undefined ? msg.payload.pct : 100}}%</div><div style="font-size:12px;font-weight:600;margin-top:2px;color:#2c3e50" ng-style="{color:msg.payload.color || \'#4CAF50\'}">{{msg.payload.state || \'FULL\'}}</div><div class="pb1"><div class="pf1" ng-style="{width:msg.payload.barWidth || \'100%\',background:msg.payload.color || \'#4CAF50\'}"></div></div><div style="font-size:10px;color:#78909C;margin-top:4px">Dist: {{msg.payload.distance !== undefined ? msg.payload.distance : 8}} cm</div></div>';

const shelf2Tmpl = '<style>.sc2{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:8px;text-align:center;position:relative;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.sc2 .sp2{font-size:24px;font-weight:800}.pb2{height:6px;background:#eceff1;border-radius:3px;margin-top:8px;overflow:hidden}.pf2{height:100%;border-radius:3px;transition:width 0.5s ease}</style><div class="sc2"><div style="font-size:24px;margin-bottom:4px">📦</div><div style="font-size:10px;color:#78909C;text-transform:uppercase;letter-spacing:1px">{{msg.payload.shelfId}}</div><div style="font-size:12px;font-weight:700;color:#1565C0;margin-bottom:2px">{{msg.payload.drugName}}</div><div class="sp2" ng-style="{color:msg.payload.color || \'#4CAF50\'}">{{msg.payload.pct !== undefined ? msg.payload.pct : 100}}%</div><div style="font-size:12px;font-weight:600;margin-top:2px;color:#2c3e50" ng-style="{color:msg.payload.color || \'#4CAF50\'}">{{msg.payload.state || \'FULL\'}}</div><div class="pb2"><div class="pf2" ng-style="{width:msg.payload.barWidth || \'100%\',background:msg.payload.color || \'#4CAF50\'}"></div></div><div style="font-size:10px;color:#78909C;margin-top:4px">Dist: {{msg.payload.distance !== undefined ? msg.payload.distance : 8}} cm</div></div>';

const recommendTmpl = '<style>.rc{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:8px;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.ri{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;margin-bottom:6px;transition:background 0.2s;background:#fafbfc;border:1px solid #f0f2f5}.ri:hover{background:#f0f2f5}.ricon{font-size:22px;flex-shrink:0}.rtxt{font-size:13px;color:#2c3e50;flex-grow:1}.rb{font-size:9px;font-weight:700;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:0.5px;flex-shrink:0}</style><div class="rc"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:8px 12px">💡 Recommended Actions</div><div ng-repeat="r in msg.payload" class="ri" style="border-left:3px solid" ng-style="{\'border-left-color\':r.priority===\'CRITICAL\'?\'#F44336\':r.priority===\'HIGH\'?\'#FF5722\':r.priority===\'MEDIUM\'?\'#FF9800\':r.priority===\'LOW\'?\'#FFC107\':\'#4CAF50\'}"><div class="ricon">{{r.icon}}</div><div class="rtxt">{{r.action}}</div><div class="rb" ng-style="{\'background\':r.priority===\'CRITICAL\'?\'#F4433620\':r.priority===\'HIGH\'?\'#FF572220\':\'#FF980020\', \'color\':r.priority===\'CRITICAL\'?\'#F44336\':r.priority===\'HIGH\'?\'#FF5722\':\'#FF9800\'}">{{r.priority}}</div></div><div ng-if="!msg.payload||msg.payload.length===0" style="text-align:center;color:#4CAF50;padding:20px">✅ All Systems Normal</div></div>';

const timelineTmpl = '<style>.tlc{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:8px;max-height:350px;overflow-y:auto;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.tlc::-webkit-scrollbar{width:4px}.tlc::-webkit-scrollbar-thumb{background:#cfd8dc;border-radius:2px}.tli{display:flex;gap:10px;padding:8px 10px;border-left:2px solid #cfd8dc;margin-left:8px;transition:background 0.2s}.tli:hover{background:#fafbfc}.tld{width:8px;height:8px;border-radius:50%;margin-top:5px;flex-shrink:0;margin-left:-13px}</style><div class="tlc"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:8px 12px;display:flex;justify-content:space-between"><span>📋 Event Timeline (Chronological)</span><span style="color:#546E7A">{{msg.payload.length || 0}} events</span></div><div ng-repeat="e in msg.payload | limitTo:25" class="tli" ng-style="{\'border-left-color\':e.severity===\'CRITICAL\'?\'#F44336\':e.severity===\'HIGH\'?\'#FF5722\':e.severity===\'MEDIUM\'?\'#FF9800\':\'#4CAF50\'}"><div class="tld" ng-style="{background:e.severity===\'CRITICAL\'?\'#F44336\':e.severity===\'HIGH\'?\'#FF5722\':e.severity===\'MEDIUM\'?\'#FF9800\':\'#4CAF50\'}"></div><div style="flex-grow:1"><div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:12px;color:#2c3e50;font-weight:600">{{e.eventId}} {{e.eventType}}</div><div style="font-size:8px;font-weight:700;padding:2px 6px;border-radius:3px;text-transform:uppercase" ng-style="{background:e.severity===\'CRITICAL\'?\'#F4433625\':\'#FF980025\',color:e.severity===\'CRITICAL\'?\'#F44336\':e.severity===\'HIGH\'?\'#FF5722\':\'#FF9800\'}">{{e.severity}}</div></div><div style="display:flex;justify-content:space-between"><div style="font-size:10px;color:#78909C">{{e.source}}</div><div style="font-size:10px;color:#546E7A">{{e.time}}</div></div></div></div><div ng-if="!msg.payload||msg.payload.length===0" style="text-align:center;color:#546E7A;padding:30px">No events recorded yet</div></div>';

const activeQTmpl = '<style>.aqc{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:8px;max-height:350px;overflow-y:auto;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.aqi{padding:10px 12px;border-radius:10px;margin-bottom:6px;background:#fafbfc;border:1px solid #eceff1;transition:background 0.2s}.aqi:hover{background:#f0f2f5}.aqtitle{font-size:13px;font-weight:700;color:#2c3e50;flex:1;min-width:0;word-break:break-word;padding-right:8px}.aqbadge{font-size:9px;font-weight:700;padding:3px 8px;border-radius:4px;text-transform:uppercase;flex-shrink:0;white-space:nowrap}</style><div class="aqc"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:8px 12px;display:flex;justify-content:space-between"><span>🚨 Active Incident Queue (Severity Sorted)</span><span style="color:#546E7A">{{(msg.payload && msg.payload.length) || 0}} active</span></div><div ng-repeat="i in msg.payload" class="aqi" style="border-left:3px solid" ng-style="{\'border-left-color\':i.severity===\'CRITICAL\'?\'#F44336\':i.severity===\'HIGH\'?\'#FF5722\':\'#FF9800\'}"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div class="aqtitle">{{i.id || i.incidentId || "INC-????"}} — {{i.type}}</div><div class="aqbadge" ng-style="{background:i.severity===\'CRITICAL\'?\'#F4433620\':\'#FF572220\',color:i.severity===\'CRITICAL\'?\'#F44336\':i.severity===\'HIGH\'?\'#FF5722\':\'#FF9800\'}">{{i.severity}}</div></div><div style="font-size:11px;color:#546e7a;margin-top:4px">{{i.details}}</div><div style="display:flex;justify-content:space-between;margin-top:6px"><div style="font-size:10px;color:#78909c">Confidence: {{i.evidenceScore !== undefined ? i.evidenceScore : (i.confidence !== undefined ? i.confidence : 85)}}/100</div><div style="font-size:10px;font-weight:600" ng-style="{color:i.status===\'OPEN\'?\'#F44336\':\'#FF9800\'}">{{i.status}}</div></div></div><div ng-if="!msg.payload || !msg.payload.length" style="text-align:center;padding:30px"><div style="font-size:40px;margin-bottom:10px">✅</div><div style="color:#4CAF50;font-size:14px;font-weight:600">No Active Incidents</div></div></div>';

const incMgmtTmpl = '<style>.imc{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.imbtn{padding:8px 16px;border:none;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;margin:4px;text-transform:uppercase}</style><div class="imc"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;margin-bottom:12px">🔧 Incident Management</div><div ng-if="msg.payload && msg.payload.type && msg.payload.status !== \'RESOLVED\'"><div style="font-size:14px;font-weight:600;color:#2c3e50;margin-bottom:8px">{{msg.payload.id || msg.payload.incidentId}} — {{msg.payload.type}}</div><div style="font-size:11px;color:#546e7a;margin-bottom:4px">Source: {{msg.payload.source}} | Confidence: {{msg.payload.evidenceScore !== undefined ? msg.payload.evidenceScore : (msg.payload.confidence !== undefined ? msg.payload.confidence : 85)}}/100</div><div style="font-size:11px;color:#37474f;margin-bottom:8px">{{msg.payload.details}}</div><div style="font-size:11px;color:#37474f;margin-bottom:8px">Recommendation: {{msg.payload.recommendation}}</div><div style="font-size:12px;font-weight:600;margin-bottom:8px" ng-style="{color:msg.payload.status===\'OPEN\'?\'#F44336\':msg.payload.status===\'ACKNOWLEDGED\'?\'#FF9800\':\'#4CAF50\'}">Status: {{msg.payload.status}}</div></div><div ng-if="!msg.payload || !msg.payload.type || msg.payload.status === \'RESOLVED\'" style="text-align:center;color:#4CAF50;padding:20px"><div style="font-size:36px;margin-bottom:8px">✅</div><div style="font-size:13px;font-weight:600">All Incidents Resolved — Systems Secure</div></div></div>';

const sensorHpTmpl = '<style>.shc{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:8px;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.shi{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;margin-bottom:4px;background:#fafbfc;border:1px solid #f0f2f5}.shi:hover{background:#f0f2f5}</style><div class="shc"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:8px 12px">🔌 Sensor Health</div><div ng-repeat="s in msg.payload" class="shi" style="border-left:3px solid" ng-style="{\'border-left-color\':s.status===\'ONLINE\'?\'#4CAF50\':s.status===\'OFFLINE\'?\'#F44336\':\'#78909C\'}"><div style="font-size:20px">{{s.status==="ONLINE"?"🟢":s.status==="OFFLINE"?"🔴":"⚪"}}</div><div style="flex-grow:1"><div style="font-size:13px;color:#2c3e50">{{s.sensor}}</div><div style="font-size:10px;color:#78909C">{{s.status}} {{s.timeSinceS !== null ? "(" + s.timeSinceS + "s ago)" : ""}}</div></div></div></div>';

const tamperTmpl = '<style>.tc2{background:#ffffff;border:1px solid #cfd8dc;border-radius:14px;padding:10px;overflow-x:auto;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.tt2{width:100%;border-collapse:collapse;font-size:12px}.tt2 th{background:#1565C0;color:white;padding:10px 8px;text-align:left;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.5px}.tt2 th:first-child{border-radius:8px 0 0 0}.tt2 th:last-child{border-radius:0 8px 0 0}.tt2 td{padding:8px;border-bottom:1px solid #eceff1;color:#2c3e50}.tt2 tr:hover td{background:#fafbfc}</style><div class="tc2"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:8px 4px 12px;display:flex;justify-content:space-between"><span>🔐 Tamper History</span><span style="color:#546E7A">{{msg.payload.length || 0}} records</span></div><table class="tt2"><thead><tr><th>Time</th><th>Shelf</th><th>Before</th><th>After</th><th>Event</th><th>Severity</th></tr></thead><tbody><tr ng-repeat="x in msg.payload"><td style="color:#78909C">{{x.time}}</td><td>{{x.shelf}}</td><td>{{x.previous}} cm</td><td>{{x.current}} cm</td><td>{{x.status}}</td><td ng-style="{color:x.severity===\'CRITICAL\'?\'#F44336\':x.severity===\'HIGH\'?\'#FF5722\':x.severity===\'FFC107\',\'font-weight\':700}">{{x.severity}}</td></tr></tbody></table><div ng-if="!msg.payload||msg.payload.length===0" style="text-align:center;color:#546E7A;padding:30px"><div style="font-size:30px;margin-bottom:8px">🔒</div><div>No tamper events recorded</div></div></div>';

// Dashboard Template Nodes
flow.push({ id: TMPL_HEALTH, type: 'ui_template', z: T4, group: GRP_SUMMARY, name: 'Warehouse Health Card', order: 1, width: '6', height: '6', format: healthTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 580, wires: [[]] });
flow.push({ id: 'fn_analytics01', type: 'function', z: T4, name: 'Analytics Parser', func: 'var workerStats = global.get("workerStats") || {};\nvar shelfStats = global.get("shelfStats") || {};\nvar sc = global.get("shelfConfig") || {s1Id:"Shelf 1",s2Id:"Shelf 2"};\nmsg.payload = { workerStats: workerStats, shelfStats: shelfStats, shelfConfig: sc };\nreturn msg;', outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 290, y: 500, wires: [['tmpl_analytics01']] });
flow.push({ id: 'tmpl_analytics01', type: 'ui_template', z: T4, group: GRP_SUMMARY, name: 'Warehouse Analytics Card', order: 2, width: '6', height: '5', format: analyticsTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 500, wires: [[]] });
flow.push({ id: TMPL_ALERTS, type: 'ui_template', z: T4, group: GRP_ALERTS, name: 'Active Alerts Card', order: 1, width: '6', height: '6', format: alertsTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 620, wires: [[]] });
flow.push({ id: TMPL_SHELF1, type: 'ui_template', z: T4, group: GRP_INV, name: 'Vaccine Storage Card', order: 1, width: '3', height: 4, format: shelf1Tmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 660, wires: [[]] });
flow.push({ id: TMPL_SHELF2, type: 'ui_template', z: T4, group: GRP_INV, name: 'Controlled Substances Card', order: 2, width: '3', height: 4, format: shelf2Tmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 700, wires: [[]] });
flow.push({ id: TMPL_RECOMMEND, type: 'ui_template', z: T4, group: GRP_RECOMMEND, name: 'Recommendations Card', order: 1, width: '6', height: '6', format: recommendTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 740, wires: [[]] });
flow.push({ id: TMPL_ACTIVE_Q, type: 'ui_template', z: T4, group: GRP_ACTIVE_Q, name: 'Active Incident Queue', order: 1, width: '6', height: '6', format: activeQTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 780, wires: [[]] });
flow.push({ id: TMPL_TIMELINE, type: 'ui_template', z: T4, group: GRP_TIMELINE, name: 'Incident Timeline', order: 1, width: '6', height: '8', format: timelineTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 820, wires: [[]] });
flow.push({ id: TMPL_INC_MGMT, type: 'ui_template', z: T4, group: GRP_INC_MGMT, name: 'Incident Management', order: 1, width: '6', height: '5', format: incMgmtTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 860, wires: [[]] });
flow.push({ id: TMPL_SENSOR_HP, type: 'ui_template', z: T4, group: GRP_SENSOR_HP, name: 'Sensor Health Panel', order: 1, width: '6', height: '5', format: sensorHpTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 900, wires: [[]] });
flow.push({ id: TMPL_TAMPER, type: 'ui_template', z: T4, group: GRP_TAMPER, name: 'Tamper Log Table', order: 1, width: '12', height: '8', format: tamperTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 940, wires: [[]] });

// ============================================================
// BLE WORKER REGISTRATION PANEL
// ============================================================

const bleDetectedTmpl = '<style>.bld{background:#fff;border:1px solid #cfd8dc;border-radius:14px;padding:12px;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.bldi{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;margin-bottom:4px;background:#fafbfc;border:1px solid #f0f2f5;transition:all 0.2s}.bldi:hover{background:#e3f2fd}.bldi.sel{background:#e3f2fd;border-color:#2196F3}.blreg{background:#e8f5e9;border-color:#4CAF50}.bsig{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:#fff}.bsel{padding:4px 10px;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;text-transform:uppercase}</style><div class="bld"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:6px 8px;display:flex;justify-content:space-between"><span>📡 Detected BLE Devices</span><span style="color:#546E7A">{{msg.payload.length || 0}} nearby</span></div><div ng-repeat="d in msg.payload track by d.mac" class="bldi" ng-class="{sel: d.mac === msg.selectedMac, blreg: d.registered}"><div class="bsig" ng-style="{background: d.rssi > -75 ? \'#4CAF50\' : d.rssi > -85 ? \'#FF9800\' : \'#F44336\'}">{{d.rssi}}</div><div style="flex-grow:1"><div style="font-size:12px;color:#2c3e50;font-weight:600">{{d.name || \'Unknown\'}}</div><div style="font-size:10px;color:#78909C;font-family:monospace">{{d.mac}}</div><div ng-if="d.registered" style="font-size:10px;color:#4CAF50;font-weight:600">✅ {{d.workerId}}</div></div><button ng-if="!d.registered" class="bsel" style="background:#2196F3;color:#fff" ng-click="msg.selectedMac=d.mac;send({payload:{action:\'select\',mac:d.mac}})">Select</button><span ng-if="d.registered" style="font-size:10px;color:#4CAF50;font-weight:700">REGISTERED</span></div><div ng-if="!msg.payload||msg.payload.length===0" style="text-align:center;color:#78909C;padding:20px"><div style="font-size:28px;margin-bottom:6px">📡</div><div style="font-size:12px">No BLE devices detected. Make sure your ESP32 BLE scanner is running.</div></div></div>';

const bleWhitelistTmpl = '<style>.blw{background:#fff;border:1px solid #cfd8dc;border-radius:14px;padding:12px;box-shadow:0 2px 8px rgba(0,0,0,0.04)}.blwi{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;margin-bottom:4px;background:#e8f5e9;border:1px solid #c8e6c9}.brem{padding:4px 10px;border:none;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;background:#F44336;color:#fff;text-transform:uppercase}</style><div class="blw"><div style="font-size:11px;color:#78909C;text-transform:uppercase;letter-spacing:2px;padding:6px 8px;display:flex;justify-content:space-between"><span>✅ Registered Workers</span><span style="color:#546E7A">{{msg.payload.length || 0}} registered</span></div><div ng-repeat="w in msg.payload" class="blwi"><div style="width:36px;height:36px;border-radius:50%;background:#4CAF50;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:700">👷</div><div style="flex-grow:1"><div style="font-size:13px;color:#2c3e50;font-weight:600">{{w.workerId}}</div><div ng-if="w.customName" style="font-size:11px;color:#1565C0;font-weight:600">📱 {{w.customName}}</div><div style="font-size:10px;color:#78909C;font-family:monospace">{{w.mac}}</div></div><button class="brem" ng-click="send({payload:{action:\'remove\',mac:w.mac}})">✕ Remove</button></div><div ng-if="!msg.payload||msg.payload.length===0" style="text-align:center;color:#78909C;padding:20px"><div style="font-size:12px">No workers registered yet. Select a device above and click Register.</div></div></div>';

// BLE Registration templates wired to registration handler
flow.push({ id: TMPL_BLE_DET, type: 'ui_template', z: T4, group: GRP_BLE_REG, name: 'Detected BLE Devices', order: 1, width: '6', height: '6', format: bleDetectedTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 980, wires: [[FN_BLE_REG]] });
flow.push({ id: TMPL_BLE_WL, type: 'ui_template', z: T4, group: GRP_BLE_REG, name: 'Registered Workers', order: 5, width: '6', height: '5', format: bleWhitelistTmpl, storeOutMessages: true, fwdInMessages: true, resendOnRefresh: true, templateScope: 'local', className: '', x: 540, y: 1020, wires: [[FN_BLE_REM]] });

// Worker ID dropdown for BLE registration
const UI_BLE_WORKER_DD = 'ui_blewkdd01';
flow.push({ id: UI_BLE_WORKER_DD, type: 'ui_text_input', z: T4, name: 'BLE Worker ID', label: '👷 Assign Worker ID', tooltip: '', group: GRP_BLE_REG, order: 2, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, payload: '', topic: 'ble_worker', className: '', x: 160, y: 1060, wires: [['fn04_blewkstore']] });
flow.push({ id: 'fn04_blewkstore', type: 'function', z: T4, name: 'BLE Worker Store', func: 'global.set("bleRegWorker", msg.payload);\nreturn msg;', outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 380, y: 1060, wires: [[]] });

// Custom device name text input
const UI_BLE_NAME = 'ui_blename01';
flow.push({ id: UI_BLE_NAME, type: 'ui_text_input', z: T4, name: 'Device Name', label: '📝 Device Name', tooltip: '', group: GRP_BLE_REG, order: 3, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, topic: 'ble_name', className: '', x: 160, y: 1080, wires: [['fn04_blenamestore']] });
flow.push({ id: 'fn04_blenamestore', type: 'function', z: T4, name: 'BLE Name Store', func: 'global.set("bleRegName", msg.payload);\nreturn msg;', outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 380, y: 1080, wires: [[]] });

// Register button
const UI_BLE_REG_BTN = 'ui_bleregbtn01';
flow.push({ id: UI_BLE_REG_BTN, type: 'ui_button', z: T4, name: '', group: GRP_BLE_REG, order: 4, width: '6', height: '1', passthru: false, label: '✓ REGISTER WORKER', tooltip: 'Register the selected BLE device as a worker', color: '#ffffff', bgcolor: '#4CAF50', className: '', icon: '', payload: 'register', payloadType: 'str', topic: 'ble_register', topicType: 'str', x: 160, y: 1100, wires: [[FN_BLE_REG]] });

// BLE Registration Handler
const bleRegCode = [
'// BLE Worker Registration Handler',
'// Handles: select (store MAC), register (add to whitelist), and button register',
'var action = "";',
'var mac = "";',
'if (msg.payload && typeof msg.payload === "object" && msg.payload.action) {',
'    action = msg.payload.action;',
'    mac = msg.payload.mac || "";',
'} else if (msg.payload === "register") {',
'    action = "register";',
'}',
'var whitelist = global.get("bleWhitelist") || [];',
'',
'if (action === "select") {',
'    global.set("selectedBleMac", mac);',
'    node.status({fill:"blue",shape:"dot",text:"Selected: " + mac});',
'    return null;',
'}',
'',
'if (action === "register") {',
'    mac = global.get("selectedBleMac") || "";',
'    var workerId = global.get("bleRegWorker") || "W-104";',
'    var customName = global.get("bleRegName") || "";',
'    if (!mac) {',
'        node.warn("No device selected. Click Select on a detected device first.");',
'        node.status({fill:"red",shape:"ring",text:"No device selected"});',
'        return null;',
'    }',
'    // Check if already registered',
'    var exists = whitelist.some(function(w) { return w.mac === mac; });',
'    if (exists) {',
'        node.warn("Device " + mac + " is already registered.");',
'        node.status({fill:"yellow",shape:"ring",text:"Already registered"});',
'        return null;',
'    }',
'    whitelist.push({ mac: mac, workerId: workerId, customName: customName, registeredAt: Date.now() });',
'    global.set("bleWhitelist", whitelist);',
'    global.set("selectedBleMac", null);',
'    global.set("bleRegName", "");',
'    node.status({fill:"green",shape:"dot",text:"Registered: " + workerId + " (" + (customName || mac) + ")"});',
'    node.warn("Registered worker " + workerId + " as " + (customName || mac));',
'}',
'',
'// Send updated whitelist to the registered workers template',
'msg.payload = whitelist;',
'msg.topic = "ble_whitelist";',
'return msg;'
].join('\n');

flow.push({ id: FN_BLE_REG, type: 'function', z: T4, name: 'BLE Registration', func: bleRegCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 760, y: 980, wires: [[TMPL_BLE_WL]] });

// BLE Remove Handler
const bleRemCode = [
'// BLE Worker Removal Handler',
'// Removes a worker from the whitelist by MAC address',
'if (!msg.payload || typeof msg.payload !== "object" || msg.payload.action !== "remove") return null;',
'var mac = msg.payload.mac;',
'var whitelist = global.get("bleWhitelist") || [];',
'whitelist = whitelist.filter(function(w) { return w.mac !== mac; });',
'global.set("bleWhitelist", whitelist);',
'node.status({fill:"yellow",shape:"ring",text:"Removed: " + mac});',
'node.warn("Removed worker with MAC " + mac);',
'msg.payload = whitelist;',
'return msg;'
].join('\n');

flow.push({ id: FN_BLE_REM, type: 'function', z: T4, name: 'BLE Remove Worker', func: bleRemCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 760, y: 1020, wires: [[TMPL_BLE_WL]] });

// ============================================================
// MANAGER CONFIG PANEL
// ============================================================
const modeStoreCode = [
'// Operating Mode Store',
'// Saves the selected mode to global context',
'global.set("operatingMode", msg.payload);',
'node.status({fill:msg.payload==="LOCKDOWN"?"red":msg.payload==="MAINTENANCE"?"yellow":"green",shape:"dot",text:msg.payload});',
'return msg;'
].join('\n');

flow.push({ id: UI_MODE, type: 'ui_dropdown', z: T4, name: 'Operating Mode', label: '🔒 Operating Mode', tooltip: '', place: 'Select mode', group: GRP_CONFIG, order: 1, width: '6', height: '1', passthru: true, multiple: false, options: [{ label: 'NORMAL', value: 'NORMAL', type: 'str' },{ label: 'MAINTENANCE', value: 'MAINTENANCE', type: 'str' },{ label: 'LOCKDOWN', value: 'LOCKDOWN', type: 'str' }], payload: '', topic: 'mode', topicType: 'str', className: '', x: 300, y: 1000, wires: [[FN_MODE_STORE]] });
flow.push({ id: FN_MODE_STORE, type: 'function', z: T4, name: 'Mode Store', func: modeStoreCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 500, y: 1000, wires: [[]] });

const threshStoreCode = [
'// Dynamic Threshold Store',
'// Saves slider values to global context',
    '// REMEDIATION 4: Re-evaluates semantic state immediately using latest stored sensor value',
    'var topic = msg.topic || "";',
    'var nextValue = parseFloat(msg.payload);',
    'if (!Number.isFinite(nextValue)) return null;',
    'if (topic === "twarn") global.set("tempWarningLimit", nextValue);',
    'if (topic === "tcrit") global.set("tempCriticalLimit", nextValue);',
    'if (topic === "hwarn") global.set("humWarningLimit", nextValue);',
    'if (topic === "hcrit") global.set("humCriticalLimit", nextValue);',
'node.status({text: topic + ": " + nextValue});',
'',
'// Immediate re-evaluation for temperature thresholds',
'if (topic === "twarn" || topic === "tcrit") {',
'    var tVal = Number(global.get("tempValue"));',
'    if (!isNaN(tVal) && tVal !== null) {',
    '        var tWarn = Number(global.get("tempWarningLimit") == null ? 30 : global.get("tempWarningLimit"));',
    '        var tCrit = Number(global.get("tempCriticalLimit") == null ? 32 : global.get("tempCriticalLimit"));',
'        var tPrevState = global.get("tempState") || "SAFE";',
'        var tState, tSev;',
'        if (tVal < tWarn) { tState = "SAFE"; tSev = "INFO"; }',
'        else if (tVal < tCrit) { tState = "WARNING"; tSev = "MEDIUM"; }',
'        else { tState = "CRITICAL"; tSev = "HIGH"; }',
'        global.set("tempState", tState);',
'        if (tState !== tPrevState) {',
'            if (tState === "CRITICAL" && tPrevState !== "CRITICAL") {',
'                global.set("tempCriticalSince", Date.now());',
'            } else if (tState !== "CRITICAL") {',
'                global.set("tempCriticalSince", null);',
'                global.set("tempPersistFired", false);',
'            }',
'            var counter = (global.get("eventCounter") || 0) + 1;',
'            global.set("eventCounter", counter);',
'            var evt = {',
'                eventId: "EVT-" + String(counter).padStart(4, "0"),',
'                eventType: (tPrevState === "CRITICAL" && tState !== "CRITICAL") ? "ENVIRONMENT_RECOVERY" : "ENVIRONMENT_STATE_CHANGE",',
'                source: "TEMPERATURE",',
'                timestamp: Date.now(),',
'                severity: (tPrevState === "CRITICAL" && tState !== "CRITICAL") ? "INFO" : tSev,',
'                data: { previousState: tPrevState, currentState: tState, value: tVal, unit: "°C", trigger: "THRESHOLD_CHANGE" }',
'            };',
'            return { payload: evt };',
'        }',
'    }',
'}',
'// Immediate re-evaluation for humidity thresholds',
'if (topic === "hwarn" || topic === "hcrit") {',
'    var hVal = global.get("humValue");',
'    if (hVal !== undefined && hVal !== null) {',
    '        var hWarn = global.get("humWarningLimit") == null ? 70 : global.get("humWarningLimit");',
    '        var hCrit = global.get("humCriticalLimit") == null ? 80 : global.get("humCriticalLimit");',
'        var hPrevState = global.get("humState") || "SAFE";',
'        var hState, hSev;',
'        if (hVal < hWarn) { hState = "SAFE"; hSev = "INFO"; }',
'        else if (hVal <= hCrit) { hState = "WARNING"; hSev = "MEDIUM"; }',
'        else { hState = "CRITICAL"; hSev = "HIGH"; }',
'        if (hState !== hPrevState) {',
'            global.set("humState", hState);',
'            if (hState === "CRITICAL" && hPrevState !== "CRITICAL") {',
'                global.set("humCriticalSince", Date.now());',
'            } else if (hState !== "CRITICAL") {',
'                global.set("humCriticalSince", null);',
'                global.set("humPersistFired", false);',
'            }',
'            var counter2 = (global.get("eventCounter") || 0) + 1;',
'            global.set("eventCounter", counter2);',
'            var evt2 = {',
'                eventId: "EVT-" + String(counter2).padStart(4, "0"),',
'                eventType: (hPrevState === "CRITICAL" && hState !== "CRITICAL") ? "ENVIRONMENT_RECOVERY" : "ENVIRONMENT_STATE_CHANGE",',
'                source: "HUMIDITY",',
'                timestamp: Date.now(),',
'                severity: (hPrevState === "CRITICAL" && hState !== "CRITICAL") ? "INFO" : hSev,',
'                data: { previousState: hPrevState, currentState: hState, value: hVal, unit: "%", trigger: "THRESHOLD_CHANGE" }',
'            };',
'            return { payload: evt2 };',
'        }',
'    }',
'}',
'return null;'
].join('\n');

flow.push({ id: UI_TWARN, type: 'ui_text_input', z: T4, name: '', label: '🌡️ Temp Warning (°C)', tooltip: '', group: GRP_CONFIG, order: 2, width: '6', height: '1', passthru: true, mode: 'number', delay: 300, topic: 'twarn', className: '', x: 300, y: 1050, wires: [[FN_THRESH_STORE]] });
flow.push({ id: UI_TCRIT, type: 'ui_text_input', z: T4, name: '', label: '🌡️ Temp Critical (°C)', tooltip: '', group: GRP_CONFIG, order: 3, width: '6', height: '1', passthru: true, mode: 'number', delay: 300, topic: 'tcrit', className: '', x: 300, y: 1090, wires: [[FN_THRESH_STORE]] });
flow.push({ id: UI_HWARN, type: 'ui_text_input', z: T4, name: '', label: '💧 Hum Warning (%)', tooltip: '', group: GRP_CONFIG, order: 4, width: '6', height: '1', passthru: true, mode: 'number', delay: 300, topic: 'hwarn', className: '', x: 300, y: 1130, wires: [[FN_THRESH_STORE]] });
flow.push({ id: UI_HCRIT, type: 'ui_text_input', z: T4, name: '', label: '💧 Hum Critical (%)', tooltip: '', group: GRP_CONFIG, order: 5, width: '6', height: '1', passthru: true, mode: 'number', delay: 300, topic: 'hcrit', className: '', x: 300, y: 1170, wires: [[FN_THRESH_STORE]] });

// System Reset Handler
const resetDataCode = [
'// System Data Reset Handler',
'// Wipes all recorded incidents, timeline logs, tamper history, health logs, worker/shelf stats, and active picks',
'global.set("incidents", []);',
'global.set("eventLog", []);',
'global.set("tamperHistory", []);',
'global.set("sensorHealth", []);',
'global.set("workerStats", {});',
'global.set("shelfStats", {});',
'global.set("eventCounter", 0);',
'global.set("incidentCounter", 0);',
'global.set("taskCounter", 0);',
'global.set("activePick", null);',
'global.set("tempState", "SAFE");',
'global.set("humState", "SAFE");',
'global.set("lastSentLedState", "SAFE");',
'node.status({fill:"green",shape:"dot",text:"All data reset successfully"});',

'var ledMsg = { payload: "on2" };',
'var toastMsg = { payload: "🧹 System Data & Incident History Reset Successfully!" };',
'var trigMsg = { payload: { action: "recalculate_health", eventType: "SYSTEM_TRIGGER" }, topic: "passthrough" };',
'var clearMsg = { payload: [] };',
'return [ledMsg, toastMsg, trigMsg, clearMsg];'
].join('\n');

flow.push({ id: UI_RESET_BTN, type: 'ui_button', z: T4, name: '', group: GRP_CONFIG, order: 6, width: '6', height: '1', passthru: false, label: '🧹 RESET ALL SYSTEM DATA', tooltip: 'Wipe all recorded incidents, logs, analytics, and reset system to clean state', color: '#ffffff', bgcolor: '#D32F2F', className: '', icon: 'delete_forever', payload: 'reset_all', payloadType: 'str', topic: 'reset', topicType: 'str', x: 300, y: 1200, wires: [[FN_RESET_DATA]] });
flow.push({ id: FN_RESET_DATA, type: 'function', z: T4, name: 'Reset All Data', func: resetDataCode, outputs: 4, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 500, y: 1200, wires: [[LED_ALERT], [UI_FDA_TOAST], [LO_T4_EVENTS], [TMPL_ACTIVE_Q, TMPL_INC_MGMT, TMPL_TIMELINE, TMPL_TAMPER]] });

// FDA Integration Nodes
const GRP_FDA = 'ui_grp_fda01';

const fdaParseCode = [
'// OpenFDA Parser & Dynamic Threshold Applicator',
'if (!msg.payload || !msg.payload.results || msg.payload.results.length === 0) {',
'    return [null, null, { payload: "OpenFDA: Drug not found or no storage info." }];',
'}',
'var text = msg.payload.results[0].storage_and_handling ? msg.payload.results[0].storage_and_handling.join(" ") : JSON.stringify(msg.payload.results[0]);',
'var tWarn = null;',
'var tCrit = null;',
'var matchC = text.match(/(\\d+)[^\\d]*?(to|-|–|—|and)[^\\d]*?(\\d+)[^\\d]*?(C|Celsius|deg)/i);',
'var matchF = text.match(/(\\d+)[^\\d]*?(to|-|–|—|and)[^\\d]*?(\\d+)[^\\d]*?(F|Fahrenheit)/i);',
'var matchSingleC = text.match(/(?:store\\s+at|below|exceed|above|temperature\\s+of)\\s*(\\d+)[^\\d]*?(C|Celsius|deg)/i);',
'if (matchC) {',
'    var maxC = parseInt(matchC[3], 10);',
'    tWarn = maxC;',
'    tCrit = maxC + 2;',
'} else if (matchF) {',
'    var maxF = parseInt(matchF[3], 10);',
'    var maxCFromF = Math.round((maxF - 32) * 5 / 9);',
'    tWarn = maxCFromF;',
'    tCrit = maxCFromF + 2;',
'} else if (matchSingleC) {',
'    var singleC = parseInt(matchSingleC[1], 10);',
'    tWarn = singleC;',
'    tCrit = singleC + 2;',
'}',
'if (tWarn !== null && !isNaN(tWarn)) {',
'    global.set("tempWarningLimit", tWarn);',
'    global.set("tempCriticalLimit", tCrit);',
'    var tVal = Number(global.get("tempValue"));',
'    if (!isNaN(tVal) && tVal !== null) {',
'        var tState;',
'        if (tVal < tWarn) { tState = "SAFE"; }',
'        else if (tVal < tCrit) { tState = "WARNING"; }',
'        else { tState = "CRITICAL"; }',
'        global.set("tempState", tState);',
'    }',
'    var toastMsg = "OpenFDA Configured: Warning @ " + tWarn + "°C, Critical @ " + tCrit + "°C";',
'    return [{ payload: tWarn, topic: "twarn" }, { payload: tCrit, topic: "tcrit" }, { payload: toastMsg }];',
'} else {',
'    return [null, null, { payload: "OpenFDA: Storage info found, but could not parse temperature from label." }];',
'}'
].join('\n');

flow.push({ id: UI_FDA_FORM, type: 'ui_form', z: T4, name: 'Drug Auto-Config', label: 'Drug Auto-Config (OpenFDA)', group: GRP_FDA, order: 1, width: '6', height: '3', options: [{ label: 'Drug Name (e.g. insulin)', value: 'drug', type: 'text', required: true, rows: null }], formValue: { drug: '' }, payload: '', submit: 'Fetch', cancel: '', topic: 'fda_lookup', className: '', x: 300, y: 1210, wires: [[FN_FDA_REQ]] });
flow.push({ id: FN_FDA_REQ, type: 'function', z: T4, name: 'Format FDA URL', func: 'if (!msg.payload || !msg.payload.drug) return null;\nvar drug = msg.payload.drug;\nmsg.url = "https://api.fda.gov/drug/label.json?search=openfda.generic_name:\\"" + encodeURIComponent(drug) + "\\"+AND+_exists_:storage_and_handling&limit=1";\nreturn [msg, { payload: "Fetching OpenFDA data for " + drug + "..." }];', outputs: 2, x: 500, y: 1210, wires: [[HTTP_FDA], [UI_FDA_TOAST]] });
flow.push({ id: HTTP_FDA, type: 'http request', z: T4, name: 'OpenFDA API', method: 'GET', ret: 'obj', paytoqs: 'ignore', url: '', tls: '', persist: false, proxy: '', authType: '', x: 680, y: 1210, wires: [[FN_FDA_PARSE]] });
flow.push({ id: FN_FDA_PARSE, type: 'function', z: T4, name: 'Parse FDA Storage', func: fdaParseCode, outputs: 3, x: 860, y: 1210, wires: [[UI_TWARN, FN_THRESH_STORE], [UI_TCRIT, FN_THRESH_STORE], [UI_FDA_TOAST]] });
flow.push({ id: UI_FDA_TOAST, type: 'ui_toast', z: T4, position: 'top right', displayTime: '3', highlight: '', sendall: true, outputs: 0, ok: 'OK', cancel: '', raw: false, className: '', topic: '', name: 'FDA Notification', x: 1080, y: 1210, wires: [] });

flow.push({ id: FN_THRESH_STORE, type: 'function', z: T4, name: 'Threshold Store', func: threshStoreCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 540, y: 1090, wires: [[LO_THRESH_REEVAL]] });
flow.push({ id: LO_THRESH_REEVAL, type: 'link out', z: T4, name: 'threshEvt→T2events', mode: 'link', links: [LI_T3_EVENTS], x: 740, y: 1090, wires: [] });

// ============================================================
// MOBILE PICK SIMULATION PANEL
// ============================================================
const pickFuncCode = [
'// Pick Session Creator',
'// Creates an active pick session with configurable duration from dashboard inputs',
'var worker = global.get("simWorker") || "W-104";',
'var shelf = global.get("simShelf") || "SHELF_1";',
'var durMs = global.get("simPickDuration");',
'if (durMs === undefined || durMs === null) durMs = 300000; // Default 5 mins',
'var isPermanent = (Number(durMs) === 0);',
'var now = Date.now();',
'var expiresAt = isPermanent ? 9999999999999 : (now + Number(durMs));',
'var durLabel = isPermanent ? "Permanent (No Expiration)" : (Math.round(Number(durMs) / 60000) + "m");',
'var ws = global.get("warehouseState") || {};',
'var shelves = ws.shelves || {};',
'var shelfData = shelf === "SHELF_1" ? (shelves.shelf1 || {}) : (shelves.shelf2 || {});',
'var taskCounter = (global.get("taskCounter") || 0) + 1;',
'global.set("taskCounter", taskCounter);',
'var session = {',
'    taskId: "PICK-" + String(taskCounter).padStart(3, "0"),',
'    workerId: worker,',
'    shelfId: shelf,',
'    targetShelf: shelf,',
'    startedAt: now,',
'    assignedAt: now,',
'    expiresAt: expiresAt,',
'    isPermanent: isPermanent,',
'    initialDistance: shelfData.distance || 0,',
'    status: "ACTIVE"',
'};',
'global.set("activePick", session);',
'node.status({fill:"green",shape:"dot",text:session.taskId + " " + worker + " → " + shelf + " (" + durLabel + ")"});',
'var toastMsg = { payload: "📋 Active Task Created: " + session.taskId + " for " + worker + " on " + (shelf === "SHELF_1" ? "Shelf 1" : "Shelf 2") + " (" + durLabel + ")" };',
'return [session, toastMsg];'
].join('\n');

const bleFuncCode = [
'// BLE Simulator Store (Manual Override)',
'// Tags state with source=SIMULATOR so real hardware can coexist',
'var isActive = msg.payload;',
'var worker = global.get("simWorker") || "W-104";',
'var existingBle = global.get("bleState") || {};',
'if (isActive) {',
'    var firstSeen = (existingBle.workerId === worker && existingBle.firstSeen) ? existingBle.firstSeen : Date.now();',
'    global.set("bleState", {',
'        active: true,',
'        workerId: worker,',
'        rssi: -45,',
'        firstSeen: firstSeen,',
'        lastSeen: Date.now(),',
'        source: "SIMULATOR"',
'    });',
'    node.status({fill:"green",shape:"dot",text:worker + " NEARBY (Simulated)"});',
'} else {',
'    global.set("bleState", { active: false, workerId: null, rssi: -100, firstSeen: 0, lastSeen: 0, source: "SIMULATOR" });',
'    node.status({fill:"red",shape:"ring",text:"No worker nearby (Simulated)"});',
'}',
'return msg;'
].join('\n');

flow.push({ id: UI_WORKER_DD, type: 'ui_text_input', z: T4, name: 'Worker Select', label: '👷 Worker ID (e.g. W-106)', tooltip: '', group: GRP_PICK_SIM, order: 1, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, payload: '', topic: 'worker', className: '', x: 140, y: 1260, wires: [['fn04_wkstore']] });
flow.push({ id: 'fn04_wkstore', type: 'function', z: T4, name: 'Worker Store', func: 'global.set("simWorker", msg.payload);\nreturn msg;', outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 340, y: 1260, wires: [[]] });
flow.push({ id: UI_SHELF_DD, type: 'ui_dropdown', z: T4, name: 'Shelf Select', label: '📦 Target Shelf', tooltip: '', place: 'Select shelf', group: GRP_PICK_SIM, order: 2, width: '6', height: '1', passthru: true, multiple: false, options: [{ label: 'Shelf 1', value: 'SHELF_1', type: 'str' },{ label: 'Shelf 2', value: 'SHELF_2', type: 'str' }], payload: '', topic: 'shelf', topicType: 'str', className: '', x: 140, y: 1310, wires: [['fn04_shstore']] });
flow.push({ id: 'fn04_shstore', type: 'function', z: T4, name: 'Shelf Store', func: 'global.set("simShelf", msg.payload);\nreturn msg;', outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 340, y: 1310, wires: [[]] });
flow.push({ id: UI_PICK_DURATION, type: 'ui_dropdown', z: T4, name: 'Duration Select', label: '⏳ Task Duration', tooltip: 'Select task validity duration', place: 'Select duration', group: GRP_PICK_SIM, order: 3, width: '6', height: '1', passthru: true, multiple: false, options: [{ label: '⏱️ 5 Minutes', value: 300000, type: 'num' },{ label: '⏱️ 15 Minutes', value: 900000, type: 'num' },{ label: '⏱️ 1 Hour', value: 3600000, type: 'num' },{ label: '♾️ Permanent (No Expiration)', value: 0, type: 'num' }], payload: '', topic: 'duration', topicType: 'str', className: '', x: 140, y: 1335, wires: [['fn04_durstore']] });
flow.push({ id: 'fn04_durstore', type: 'function', z: T4, name: 'Duration Store', func: 'global.set("simPickDuration", Number(msg.payload));\nreturn msg;', outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 340, y: 1335, wires: [[]] });
flow.push({ id: UI_START_PICK, type: 'ui_button', z: T4, name: '', group: GRP_PICK_SIM, order: 4, width: '6', height: '1', passthru: false, label: '▶ START PICK', tooltip: 'Create an active pick session', color: '#ffffff', bgcolor: '#4CAF50', className: '', icon: '', payload: 'true', payloadType: 'bool', topic: 'start_pick', topicType: 'str', x: 140, y: 1360, wires: [[FN_PICK_FUNC]] });
flow.push({ id: FN_PICK_FUNC, type: 'function', z: T4, name: 'Pick Session Creator', func: pickFuncCode, outputs: 2, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 360, y: 1360, wires: [[], [UI_FDA_TOAST]] });
flow.push({ id: UI_BLE_TOG, type: 'ui_switch', z: T4, name: 'BLE Toggle', label: '📡 BLE Beacon Nearby', tooltip: 'Simulate worker BLE beacon', group: GRP_PICK_SIM, order: 4, width: '6', height: '1', passthru: true, decouple: 'false', topic: 'ble', topicType: 'str', style: '', onvalue: 'true', onvalueType: 'bool', onicon: '', onlabel: 'ON', oncolor: '#4CAF50', offvalue: 'false', offvalueType: 'bool', officon: '', offlabel: 'OFF', offcolor: '#F44336', animate: true, className: '', x: 160, y: 1410, wires: [[FN_BLE_FUNC]] });

// ============================================================
// SHELF CONFIGURATION PANEL
// ============================================================
const UI_S1_ID = 'ui_s1_id01';
const UI_S1_DRUG = 'ui_s1_drug01';
const UI_S2_ID = 'ui_s2_id01';
const UI_S2_DRUG = 'ui_s2_drug01';
const FN_SHELF_CFG_STORE = 'fn04_shelfcfgstore';

flow.push({ id: UI_S1_ID, type: 'ui_text_input', z: T4, name: 'Shelf 1 ID', label: '📦 Shelf 1 ID', tooltip: '', group: GRP_SHELF_CFG, order: 1, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, topic: 's1Id', className: '', x: 300, y: 1450, wires: [[FN_SHELF_CFG_STORE]] });
flow.push({ id: UI_S1_DRUG, type: 'ui_text_input', z: T4, name: 'Shelf 1 Drug', label: '💊 Shelf 1 Drug', tooltip: '', group: GRP_SHELF_CFG, order: 2, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, topic: 's1Drug', className: '', x: 300, y: 1490, wires: [[FN_SHELF_CFG_STORE]] });
flow.push({ id: UI_S2_ID, type: 'ui_text_input', z: T4, name: 'Shelf 2 ID', label: '📦 Shelf 2 ID', tooltip: '', group: GRP_SHELF_CFG, order: 3, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, topic: 's2Id', className: '', x: 300, y: 1530, wires: [[FN_SHELF_CFG_STORE]] });
flow.push({ id: UI_S2_DRUG, type: 'ui_text_input', z: T4, name: 'Shelf 2 Drug', label: '⚕️ Shelf 2 Drug', tooltip: '', group: GRP_SHELF_CFG, order: 4, width: '6', height: '1', passthru: true, mode: 'text', delay: 300, topic: 's2Drug', className: '', x: 300, y: 1570, wires: [[FN_SHELF_CFG_STORE]] });

const UI_CALIB_S1_E = 'ui_calib_s1_e';
const UI_CALIB_S1_F = 'ui_calib_s1_f';
const UI_CALIB_S2_E = 'ui_calib_s2_e';
const UI_CALIB_S2_F = 'ui_calib_s2_f';
const FN_SHELF_CALIB = 'fn04_shelfcalib';

const shelfCalibCode = [
    'var action = msg.topic;',
    'var ws = global.get("warehouseState") || {};',
    'if (action === "s1_empty") {',
    '    var val = ws.shelves && ws.shelves.shelf1 ? ws.shelves.shelf1.distance : 30;',
    '    global.set("shelf1MaxDepth", val);',
    '} else if (action === "s1_full") {',
    '    var val = ws.shelves && ws.shelves.shelf1 ? ws.shelves.shelf1.distance : 5;',
    '    global.set("shelf1MinDepth", val);',
    '} else if (action === "s2_empty") {',
    '    var val = ws.shelves && ws.shelves.shelf2 ? ws.shelves.shelf2.distance : 30;',
    '    global.set("shelf2MaxDepth", val);',
    '} else if (action === "s2_full") {',
    '    var val = ws.shelves && ws.shelves.shelf2 ? ws.shelves.shelf2.distance : 5;',
    '    global.set("shelf2MinDepth", val);',
    '}',
    'node.status({fill:"green",shape:"dot",text:"Calibrated " + action + " to " + val});',
    'return msg;'
].join('\n');

flow.push({ id: UI_CALIB_S1_E, type: 'ui_button', z: T4, name: '', group: GRP_SHELF_CALIB, order: 1, width: '3', height: '1', passthru: false, label: '📥 S1 Set Empty', tooltip: 'Sets S1 empty depth to current sensor value', color: '#ffffff', bgcolor: '#F44336', className: '', icon: '', payload: '', payloadType: 'str', topic: 's1_empty', topicType: 'str', x: 140, y: 1600, wires: [[FN_SHELF_CALIB]] });
flow.push({ id: UI_CALIB_S1_F, type: 'ui_button', z: T4, name: '', group: GRP_SHELF_CALIB, order: 2, width: '3', height: '1', passthru: false, label: '📥 S1 Set Full', tooltip: 'Sets S1 full depth to current sensor value', color: '#ffffff', bgcolor: '#4CAF50', className: '', icon: '', payload: '', payloadType: 'str', topic: 's1_full', topicType: 'str', x: 140, y: 1640, wires: [[FN_SHELF_CALIB]] });
flow.push({ id: UI_CALIB_S2_E, type: 'ui_button', z: T4, name: '', group: GRP_SHELF_CALIB, order: 3, width: '3', height: '1', passthru: false, label: '📥 S2 Set Empty', tooltip: 'Sets S2 empty depth to current sensor value', color: '#ffffff', bgcolor: '#F44336', className: '', icon: '', payload: '', payloadType: 'str', topic: 's2_empty', topicType: 'str', x: 140, y: 1680, wires: [[FN_SHELF_CALIB]] });
flow.push({ id: UI_CALIB_S2_F, type: 'ui_button', z: T4, name: '', group: GRP_SHELF_CALIB, order: 4, width: '3', height: '1', passthru: false, label: '📥 S2 Set Full', tooltip: 'Sets S2 full depth to current sensor value', color: '#ffffff', bgcolor: '#4CAF50', className: '', icon: '', payload: '', payloadType: 'str', topic: 's2_full', topicType: 'str', x: 140, y: 1720, wires: [[FN_SHELF_CALIB]] });
flow.push({ id: FN_SHELF_CALIB, type: 'function', z: T4, name: 'Shelf Auto-Calibration', func: shelfCalibCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 360, y: 1660, wires: [[]] });

const shelfCfgStoreCode = [
'var sc = global.get("shelfConfig") || { s1Id: "Shelf 1", s1Drug: "Unknown", s2Id: "Shelf 2", s2Drug: "Unknown" };',
'if (msg.topic === "s1Id") sc.s1Id = msg.payload;',
'if (msg.topic === "s1Drug") sc.s1Drug = msg.payload;',
'if (msg.topic === "s2Id") sc.s2Id = msg.payload;',
'if (msg.topic === "s2Drug") sc.s2Drug = msg.payload;',
'global.set("shelfConfig", sc);',
'return null;'
].join('\n');
flow.push({ id: FN_SHELF_CFG_STORE, type: 'function', z: T4, name: 'Shelf Config Store', func: shelfCfgStoreCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 540, y: 1510, wires: [[]] });flow.push({ id: FN_BLE_FUNC, type: 'function', z: T4, name: 'BLE Simulator', func: bleFuncCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 360, y: 1410, wires: [[]] });

// BLE Heartbeat: refreshes lastSeen every 5s while BLE toggle is ON
// This prevents the correlation engine from treating an active BLE toggle as stale after 10s
const FN_BLE_HEARTBEAT = 'fn04_blehb';
const INJ_BLE_HB = 'inj_blehb';
const bleHeartbeatCode = [
    '// BLE Heartbeat & Role Clearance Check',
    'var bleState = global.get("bleState");',
    'var activePick = global.get("activePick");',
    'var now = Date.now();',
    '',
    'if (bleState && bleState.active) {',
    '    bleState.lastSeen = now;',
    '    global.set("bleState", bleState);',
    '',
    '    // Role Clearance Warning check: Junior worker lingering near Shelf 2 (Narcotics) without task',
    '    var workerId = bleState.workerId || "W-105";',
    '    var wl = global.get("bleWhitelist") || [];',
    '    var workerEntry = wl.find(function(w) { return w.workerId === workerId; }) || { role: (workerId === "W-105" ? "JUNIOR" : "SENIOR") };',
    '    var role = workerEntry.role || (workerId === "W-105" ? "JUNIOR" : "SENIOR");',
    '    var simShelf = global.get("simShelf") || "SHELF_1";',
    '',
    '    var isLingering = bleState.firstSeen && (now - bleState.firstSeen >= 10000); // > 10s lingering',
    '    var isNarcoticsShelf = simShelf === "SHELF_2";',
    '    var hasActiveTaskOnShelf2 = activePick && activePick.workerId === workerId && activePick.targetShelf === "SHELF_2";',
    '',
    '    if (role === "JUNIOR" && isNarcoticsShelf && isLingering && !hasActiveTaskOnShelf2) {',
    '        var lastWarn = global.get("lastClearanceWarn") || 0;',
    '        if (now - lastWarn > 30000) {',
    '            global.set("lastClearanceWarn", now);',
    '            var sc = global.get("shelfConfig") || { s2Id: "Shelf 2" };',
    '            var incCounter = (global.get("incidentCounter") || 0) + 1;',
    '            global.set("incidentCounter", incCounter);',
    '            var incident = {',
    '                id: "INC-" + String(incCounter).padStart(4, "0"),',
    '                type: "ROLE_CLEARANCE_WARNING",',
    '                severity: "HIGH",',
    '                status: "OPEN",',
    '                openedAt: now,',
    '                acknowledgedAt: null,',
    '                resolvedAt: null,',
    '                resolutionNotes: null,',
    '                source: "SHELF_2",',
    '                evidenceScore: 90,',
    '                recommendation: "Verify Junior worker " + workerId + " clearance for Controlled Substances zone.",',
    '                details: "Junior worker " + workerId + " detected lingering near " + (sc.s2Id || "Shelf 2") + " without an authorized task.",',
    '                eventData: { workerId: workerId, role: role, shelf: "SHELF_2", dwellTimeSec: Math.round((now - bleState.firstSeen)/1000) }',
    '            };',
    '            var incs = global.get("incidents") || [];',
    '            incs.unshift(incident);',
    '            incs = incs.slice(0, 100);',
    '            global.set("incidents", incs);',
    '        }',
    '    }',
    '}',
    'return null;'
].join('\n');
flow.push({ id: INJ_BLE_HB, type: 'inject', z: T4, name: 'BLE Heartbeat (5s)', props: [{ p: 'payload' }, { p: 'topic', vt: 'str' }], repeat: '5', crontab: '', once: true, onceDelay: '5', topic: '', payload: '', payloadType: 'date', x: 160, y: 1450, wires: [[FN_BLE_HEARTBEAT]] });
flow.push({ id: FN_BLE_HEARTBEAT, type: 'function', z: T4, name: 'BLE Heartbeat', func: bleHeartbeatCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 360, y: 1450, wires: [[]] });

// ============================================================
// INCIDENT ACKNOWLEDGE/RESOLVE (via Tamper chain as proxy)
// ============================================================
// Tamper history chain is important to preserve for the demo
const incAckCode = [
'// Incident Acknowledge/Resolve Handler',
'// REMEDIATION 3: Re-reads incidents at mutation time',
'// Supports: acknowledge, resolve, auto_resolve (sensor recovery)',
'var action = msg.payload;',
'var autoResolveType = null;',
'var autoResolveSource = null;',
'if (typeof action === "object" && action.action === "auto_resolve") {',
'    autoResolveType = action.type;',
'    autoResolveSource = action.source;',
'    action = "auto_resolve";',
'}',
'// Re-read incidents from global at mutation time (REMEDIATION 3)',
'var incidents = global.get("incidents") || [];',
'if (incidents.length === 0 && action !== "auto_resolve") return null;',
'var target = null;',
'if (action === "acknowledge") {',
'    for (var i = 0; i < incidents.length; i++) {',
'        if (incidents[i].status === "OPEN") { target = incidents[i]; break; }',
'    }',
'    if (target) {',
'        target.status = "ACKNOWLEDGED";',
'        target.acknowledgedAt = Date.now();',
'    }',
'} else if (action === "resolve") {',
'    for (var j = 0; j < incidents.length; j++) {',
'        if (incidents[j].status === "ACKNOWLEDGED" || incidents[j].status === "OPEN") { target = incidents[j]; break; }',
'    }',
'    if (target) {',
'        target.status = "RESOLVED";',
'        target.resolvedAt = Date.now();',
'        target.resolutionNotes = "Resolved via dashboard.";',
'    }',
'} else if (action === "auto_resolve") {',
'    // Auto-resolve matching SENSOR_OFFLINE incidents on recovery',
'    for (var k = 0; k < incidents.length; k++) {',
'        if (incidents[k].type === autoResolveType && incidents[k].source === autoResolveSource &&',
'            (incidents[k].status === "OPEN" || incidents[k].status === "ACKNOWLEDGED")) {',
'            incidents[k].status = "RESOLVED";',
'            incidents[k].resolvedAt = Date.now();',
'            incidents[k].resolutionNotes = "Sensor telemetry recovered.";',
'            target = incidents[k];',
'        }',
'    }',
'}',
'global.set("incidents", incidents);',
'// Update active queue',
'var activeQ = incidents.filter(function(i) { return i.status === "OPEN" || i.status === "ACKNOWLEDGED"; });',
'var so = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 };',
'activeQ.sort(function(a,b) { return (so[a.severity]||4)-(so[b.severity]||4); });',
'msg.payload = activeQ;',
'msg.topic = "active_queue";',
'// Port 1: send the modified incident to refresh the management card',
'var mgmtMsg = target ? { payload: target } : null;',
'// Port 2: trigger LED controller to re-evaluate alarm state',
    'var ledMsg = { payload: "refresh" };',
'var trigMsg = { payload: { action: "recalculate_health", eventType: "SYSTEM_TRIGGER" }, topic: "passthrough" };',
    'return [msg, mgmtMsg, ledMsg, trigMsg];'
].join('\n');

const UI_ACK_BTN = 'ui_ackbtn01';
const UI_RES_BTN = 'ui_resbtn01';
flow.push({ id: UI_ACK_BTN, type: 'ui_button', z: T4, name: '', group: GRP_INC_MGMT, order: 2, width: '3', height: '1', passthru: false, label: '✓ ACKNOWLEDGE', tooltip: 'Acknowledge the oldest OPEN incident', color: '#ffffff', bgcolor: '#FF9800', className: '', icon: '', payload: 'acknowledge', payloadType: 'str', topic: 'inc_action', topicType: 'str', x: 160, y: 1510, wires: [[FN_INC_ACK]] });
flow.push({ id: UI_RES_BTN, type: 'ui_button', z: T4, name: '', group: GRP_INC_MGMT, order: 3, width: '3', height: '1', passthru: false, label: '✓ RESOLVE', tooltip: 'Resolve the oldest active incident', color: '#ffffff', bgcolor: '#4CAF50', className: '', icon: '', payload: 'resolve', payloadType: 'str', topic: 'inc_action', topicType: 'str', x: 160, y: 1560, wires: [[FN_INC_ACK]] });
// Outputs: active queue, incident management, LED refresh, health recalculation
flow.push({ id: FN_INC_ACK, type: 'function', z: T4, name: 'Incident Handler', func: incAckCode, outputs: 4, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 360, y: 1530, wires: [[TMPL_ACTIVE_Q], [TMPL_INC_MGMT], [FN_LED_CTRL], [LO_T4_EVENTS]] });
flow.push({ id: LO_T4_EVENTS, type: 'link out', z: T4, name: 'incack→T3', mode: 'link', links: [LI_T3_EVENTS], x: 560, y: 1530, wires: [] });

// Tamper History Collector (preserved logic, re-parented to Tab 4)
const tamperHistCode = [
'// Tamper History Collector',
'// Receives events from the event log and filters tamper-related ones',
'// Maintains tamper-specific history for the Tamper Log table',
'var event = msg.payload;',
'if (!event) return null;',
'// Only process inventory change events with significant delta',
'if (event.eventType !== "INVENTORY_DECREASE" && event.eventType !== "INVENTORY_INCREASE") return null;',
'if (!event.data || event.data.delta < 5) return null;',
'var history = global.get("tamperHistory") || [];',
'var sc = global.get("shelfConfig") || {s1Id:"Shelf 1",s2Id:"Shelf 2"};',
'history.unshift({',
'    time: new Date(event.timestamp).toLocaleTimeString(),',
'    shelf: event.source === "SHELF_1" ? sc.s1Id : sc.s2Id,',
'    previous: event.data.previousDistance,',
'    current: event.data.currentDistance,',
'    status: event.data.magnitude,',
'    severity: event.severity',
'});',
'history = history.slice(0, 20);',
'global.set("tamperHistory", history);',
'msg.payload = history;',
'return msg;'
].join('\n');

// Tamper history connects from the event logger output
const LI_T4_TAMPER = 'li04_tamper';
const LO_TAMPER = 'lo03_tamper';
// Add a link from Tab 3 event logger to Tab 4 tamper
flow.push({ id: LO_TAMPER, type: 'link out', z: T3, name: 'tamper→T4', mode: 'link', links: [LI_T4_TAMPER], x: 460, y: 300, wires: [] });
flow.push({ id: LI_T4_TAMPER, type: 'link in', z: T4, name: 'from T3 tamper', links: [LO_TAMPER], x: 80, y: 940, wires: [[FN_TAMPER_HIST]] });
flow.push({ id: FN_TAMPER_HIST, type: 'function', z: T4, name: 'Tamper History', func: tamperHistCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 280, y: 940, wires: [[TMPL_TAMPER]] });

// Fix: Event Logger needs to also wire to tamper link out
// We need to update the Event Logger wiring to include LO_TAMPER
// Find and update the event logger node
for (let i = 0; i < flow.length; i++) {
    if (flow[i].id === FN_EVENT_LOG) {
        flow[i].wires = [[LO_OUTPUTS, LO_TAMPER]];
        break;
    }
}

// ============================================================
// STARTUP INITIALIZATION
// Populates all global context defaults on deploy/restart
// ============================================================
const INJ_STARTUP = 'inj_startup01';
const FN_STARTUP = 'fn04_startup';
const startupCode = [
'// Startup Initialization',
'// Sets sensible defaults for all global context variables',
'// Only sets values that are currently undefined (preserves persisted state)',
'var defaults = {',
'    operatingMode: "NORMAL",',
'    tempWarningLimit: 30,',
'    tempCriticalLimit: 32,',
'    humWarningLimit: 70,',
'    humCriticalLimit: 80,',
'    tempState: "SAFE",',
'    humState: "SAFE",',
'    shelf1State: "FULL",',
'    shelf2State: "FULL",',
'    shelf1Pct: 100,',
'    shelf2Pct: 100,',
'    tempValue: 0,',
'    humValue: 0,',
'    shelf1Value: 0,',
'    shelf2Value: 0,',
'    incidents: [],',
'    eventLog: [],',
'    tamperHistory: [],',
'    eventCounter: 0,',
'    incidentCounter: 0,',
'    taskCounter: 0,',
'    sensorHealth: [],',
'    prevSensorHealthStates: {},',
'    healthScore: 100,',
'    healthRating: "Excellent",',
'    simWorker: "W-104",',
'    simShelf: "SHELF_1",',
'    bleState: { active: false, workerId: null, rssi: -100, lastSeen: 0 },',
'    bleWhitelist: [ { mac: "AA:BB:CC:DD:EE:01", workerId: "W-104", customName: "Senior Operator", role: "SENIOR" }, { mac: "AA:BB:CC:DD:EE:02", workerId: "W-105", customName: "Junior Operator", role: "JUNIOR" }, { mac: "AA:BB:CC:DD:EE:03", workerId: "W-101", customName: "Store Manager", role: "ADMIN" } ],',
'    detectedDevices: [],',
'    selectedBleMac: null,',
'    bleRegWorker: "W-104",',
'    bleRegName: "",',
'    shelfConfig: { s1Id: "Shelf 1", s1Drug: "Unknown", s2Id: "Shelf 2", s2Drug: "Unknown" },',
'    activePick: null,',
'    warehouseState: { temperature: {}, humidity: {}, shelves: { shelf1: {}, shelf2: {} } },',
'    shelfStats: {},',
'    spoilageRiskActive: false,',
'    tempOver30Since: null',
'};',
'var keys = Object.keys(defaults);',
'var initialized = [];',
'for (var i = 0; i < keys.length; i++) {',
'    var k = keys[i];',
'    if (global.get(k) === undefined) {',
'        global.set(k, defaults[k]);',
'        initialized.push(k);',
'    }',
'}',
'if (initialized.length > 0) {',
'    node.warn("Initialized " + initialized.length + " context variables: " + initialized.join(", "));',
'} else {',
'    node.warn("All context variables already initialized (persisted state detected).");',
'}'
].join('\n');
flow.push({ id: INJ_STARTUP, type: 'inject', z: T4, name: 'Startup Init', props: [{ p: 'payload' }, { p: 'topic', vt: 'str' }], repeat: '', crontab: '', once: true, onceDelay: '0.5', topic: '', payload: '', payloadType: 'date', x: 160, y: 1600, wires: [[FN_STARTUP]] });
flow.push({ id: FN_STARTUP, type: 'function', z: T4, name: 'Context Initializer', func: startupCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 360, y: 1600, wires: [[]] });

// ============================================================
// INFRASTRUCTURE: MQTT Broker, UI Tab, UI Groups, Global Config
// ============================================================

// Preserved MQTT Broker
flow.push({ id: BROKER, type: 'mqtt-broker', name: 'EMQX Server', broker: 'broker.emqx.io', port: 1883, clientid: '', autoConnect: true, usetls: false, protocolVersion: 4, keepalive: 60, cleansession: true, autoUnsubscribe: true, birthTopic: '', birthQos: '0', birthRetain: 'false', birthPayload: '', birthMsg: {}, closeTopic: '', closeQos: '0', closeRetain: 'false', closePayload: '', closeMsg: {}, willTopic: '', willQos: '0', willRetain: 'false', willPayload: '', willMsg: {}, userProps: '', sessionExpiry: '' });

// Dashboard UI Groups
// Tab 1: Command Center (Width 6 left, Width 6 right)
flow.push({ id: GRP_SUMMARY, type: 'ui_group', name: 'Vault Security Summary', tab: UI_TAB, order: 1, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_ACTIVE_Q, type: 'ui_group', name: 'Active Incident Queue', tab: UI_TAB, order: 2, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_INC_MGMT, type: 'ui_group', name: 'Incident Management', tab: UI_TAB, order: 3, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_ALERTS, type: 'ui_group', name: 'Active Alerts', tab: UI_TAB, order: 4, disp: true, width: '6', collapse: false, className: '' });

// Tab 2: Telemetry & Stock (3D Twin Width 12 Top, then Width 6 left/right)
flow.push({ id: GRP_ENV, type: 'ui_group', name: 'Environment Monitoring', tab: UI_TAB_TELEMETRY, order: 2, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_INV, type: 'ui_group', name: 'Inventory Management', tab: UI_TAB_TELEMETRY, order: 2, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_RECOMMEND, type: 'ui_group', name: 'Recommendations', tab: UI_TAB_TELEMETRY, order: 3, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_SENSOR_HP, type: 'ui_group', name: 'Sensor Health', tab: UI_TAB_TELEMETRY, order: 4, disp: true, width: '6', collapse: false, className: '' });

// Tab 3: Security & Audit Logs (Width 6 left, Width 6 right, Width 12 bottom)
flow.push({ id: GRP_TIMELINE, type: 'ui_group', name: 'Incident Timeline', tab: UI_TAB_INCIDENTS, order: 1, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_TAMPER, type: 'ui_group', name: 'Tamper Log', tab: UI_TAB_INCIDENTS, order: 2, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_HIST, type: 'ui_group', name: 'Sensor History', tab: UI_TAB_INCIDENTS, order: 3, disp: true, width: '12', collapse: false, className: '' });
flow.push({ id: GRP_VALUES, type: 'ui_group', name: 'Latest Values', tab: UI_TAB_INCIDENTS, order: 4, disp: true, width: '12', collapse: false, className: '' });

// Tab 4: System Config (Clean 2-Column Grid of 6-unit cards)
flow.push({ id: GRP_CONFIG, type: 'ui_group', name: 'Manager Configuration', tab: UI_TAB_CONFIG, order: 1, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_PICK_SIM, type: 'ui_group', name: 'Mobile Pick Simulation', tab: UI_TAB_CONFIG, order: 2, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_FDA, type: 'ui_group', name: '💊 OpenFDA Storage Lookup', tab: UI_TAB_CONFIG, order: 3, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_SHELF_CFG, type: 'ui_group', name: 'Shelf Assignment', tab: UI_TAB_CONFIG, order: 4, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_SHELF_CALIB, type: 'ui_group', name: 'Auto-Calibration', tab: UI_TAB_CONFIG, order: 5, disp: true, width: '6', collapse: false, className: '' });
flow.push({ id: GRP_BLE_REG, type: 'ui_group', name: 'Worker Registration & BLE', tab: UI_TAB_CONFIG, order: 6, disp: true, width: '6', collapse: false, className: '' });



// Preserved UI Tabs
flow.push({ id: UI_TAB, type: 'ui_tab', name: 'Command Center', icon: 'dashboard', order: 1, disabled: false, hidden: false });
flow.push({ id: UI_TAB_TELEMETRY, type: 'ui_tab', name: 'Telemetry & Stock', icon: 'show_chart', order: 2, disabled: false, hidden: false });
flow.push({ id: UI_TAB_INCIDENTS, type: 'ui_tab', name: 'Audit & Logs', icon: 'history', order: 3, disabled: false, hidden: false });
flow.push({ id: UI_TAB_CONFIG, type: 'ui_tab', name: 'Configuration', icon: 'settings', order: 4, disabled: false, hidden: false });


// Preserved Global Config
flow.push({ id: GLOBAL_CFG, type: 'global-config', env: [], modules: { 'node-red-dashboard': '3.6.6', 'node-red-node-email': '5.2.4' } });


// ============================================================
// HTTP API ENDPOINTS
// Serves warehouse state as JSON for external website consumption
// ============================================================

const httpDashFnCode = [
    '// Optional API key protection for deployments that expose Node-RED beyond localhost',
    'var apiKey = env.get("FLOW_API_KEY");',
    'var suppliedKey = msg.req && msg.req.headers ? msg.req.headers["x-api-key"] : "";',
    'if (apiKey && suppliedKey !== apiKey) {',
    '    msg.statusCode = 401;',
    '    msg.payload = { error: "Unauthorized" };',
    '    msg.headers = { "Content-Type": "application/json" };',
    '    return msg;',
    '}',
    'var allowedOrigin = env.get("FLOW_ALLOWED_ORIGIN");',
    '// Dashboard API — returns full warehouse state snapshot',
'var response = {',
'    health: {',
'        score: global.get("healthScore") || 0,',
'        rating: global.get("healthRating") || "Unknown"',
'    },',
'    environment: {',
'        temperature: {',
'            value: global.get("tempValue") || 0,',
'            state: global.get("tempState") || "SAFE",',
'            warningLimit: global.get("tempWarningLimit") || 30,',
'            criticalLimit: global.get("tempCriticalLimit") || 32',
'        },',
'        humidity: {',
'            value: global.get("humValue") || 0,',
'            state: global.get("humState") || "SAFE",',
'            warningLimit: global.get("humWarningLimit") || 70,',
'            criticalLimit: global.get("humCriticalLimit") || 80',
'        }',
'    },',
'    inventory: {',
'        shelf1: {',
'            state: global.get("shelf1State") || "FULL",',
    '            pct: global.get("shelf1Pct") == null ? 100 : global.get("shelf1Pct"),',
    '            distance: global.get("shelf1Value") == null ? 0 : global.get("shelf1Value")',
'        },',
'        shelf2: {',
'            state: global.get("shelf2State") || "FULL",',
    '            pct: global.get("shelf2Pct") == null ? 100 : global.get("shelf2Pct"),',
    '            distance: global.get("shelf2Value") == null ? 0 : global.get("shelf2Value")',
'        }',
'    },',
'    incidents: global.get("incidents") || [],',
'    eventLog: global.get("eventLog") || [],',
'    sensorHealth: global.get("sensorHealth") || [],',
'    tamperHistory: global.get("tamperHistory") || [],',
'    operatingMode: global.get("operatingMode") || "NORMAL",',
'    bleWhitelist: global.get("bleWhitelist") || [],',
'    detectedDevices: (global.get("detectedDevices") || []).map(function(d) {',
'        return Object.assign({}, d, { active: Date.now() - (d.lastSeen || 0) <= 15000 });',
'    }),',
'    activePick: global.get("activePick") || null,',
'    workerStats: global.get("workerStats") || {},',
'    shelfStats: global.get("shelfStats") || {},',
'    shelfConfig: global.get("shelfConfig") || { s1Id: "Shelf 1", s2Id: "Shelf 2" },',
'    mktTemp: global.get("mktTemp") || 4.2,',
'    vaccinePotencyPct: global.get("vaccinePotencyPct") == null ? 100 : global.get("vaccinePotencyPct"),',
'    batchInfo: {',
'        shelf1: global.get("shelf1Batch") || { batchId: "BATCH-V2026", expDays: 14, drug: "Insulin Vaccine" },',
'        shelf2: global.get("shelf2Batch") || { batchId: "BATCH-N2026", expDays: 180, drug: "Controlled Narcotics" }',
'    },',
'    reorderPOs: global.get("reorderPOs") || [],',
'    timestamp: Date.now()',
'};',
'msg.payload = response;',
'msg.headers = {',
'    "Access-Control-Allow-Origin": allowedOrigin || "*",',
'    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",',
'    "Access-Control-Allow-Headers": "Content-Type, x-api-key",',
'    "Content-Type": "application/json"',
'};',
'msg.statusCode = 200;',
'return msg;'
].join('\n');

const httpIncFnCode = [
    'var apiKey = env.get("FLOW_API_KEY");',
    'var suppliedKey = msg.req && msg.req.headers ? msg.req.headers["x-api-key"] : "";',
    'if (apiKey && suppliedKey !== apiKey) { msg.statusCode = 401; msg.payload = { error: "Unauthorized" }; msg.headers = { "Content-Type": "application/json" }; return msg; }',
    'var allowedOrigin = env.get("FLOW_ALLOWED_ORIGIN");',
'// Incidents API — returns active incidents only',
'var incidents = global.get("incidents") || [];',
'var active = incidents.filter(function(i) {',
'    return i.status === "OPEN" || i.status === "ACKNOWLEDGED";',
'});',
'msg.payload = { active: active, total: incidents.length, all: incidents };',
'msg.headers = { ',
'    "Access-Control-Allow-Origin": allowedOrigin || "*",',
'    "Content-Type": "application/json", ',
'    "Access-Control-Allow-Methods": "GET,POST,OPTIONS", ',
'    "Access-Control-Allow-Headers": "Content-Type, x-api-key" ',
'};',
'msg.statusCode = 200;',
'return msg;'
].join('\n');

const httpEvtFnCode = [
    'var apiKey = env.get("FLOW_API_KEY");',
    'var suppliedKey = msg.req && msg.req.headers ? msg.req.headers["x-api-key"] : "";',
    'if (apiKey && suppliedKey !== apiKey) { msg.statusCode = 401; msg.payload = { error: "Unauthorized" }; msg.headers = { "Content-Type": "application/json" }; return msg; }',
    'var allowedOrigin = env.get("FLOW_ALLOWED_ORIGIN");',
'// Events API — returns event timeline',
'var eventLog = global.get("eventLog") || [];',
'msg.payload = { events: eventLog, count: eventLog.length };',
'msg.headers = { ',
'    "Access-Control-Allow-Origin": allowedOrigin || "*",',
'    "Content-Type": "application/json",',
'    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",',
'    "Access-Control-Allow-Headers": "Content-Type, x-api-key"',
'};',
'msg.statusCode = 200;',
'return msg;'
].join('\n');

// Dashboard endpoint
flow.push({ id: HTTP_IN_DASH, type: 'http in', z: T4, name: 'GET /api/dashboard', url: '/api/dashboard', method: 'get', upload: false, swaggerDoc: '', x: 160, y: 1700, wires: [[HTTP_FN_DASH]] });
flow.push({ id: HTTP_FN_DASH, type: 'function', z: T4, name: 'Build Dashboard JSON', func: httpDashFnCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 1700, wires: [[HTTP_RES_DASH]] });
flow.push({ id: HTTP_RES_DASH, type: 'http response', z: T4, name: 'JSON Response', statusCode: '', headers: {}, x: 620, y: 1700, wires: [] });

// Incidents endpoint
flow.push({ id: HTTP_IN_INC, type: 'http in', z: T4, name: 'GET /api/incidents', url: '/api/incidents', method: 'get', upload: false, swaggerDoc: '', x: 160, y: 1740, wires: [[HTTP_FN_INC]] });
flow.push({ id: HTTP_FN_INC, type: 'function', z: T4, name: 'Build Incidents JSON', func: httpIncFnCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 1740, wires: [[HTTP_RES_INC]] });
flow.push({ id: HTTP_RES_INC, type: 'http response', z: T4, name: 'JSON Response', statusCode: '', headers: {}, x: 620, y: 1740, wires: [] });

// Events endpoint
flow.push({ id: HTTP_IN_EVT, type: 'http in', z: T4, name: 'GET /api/events', url: '/api/events', method: 'get', upload: false, swaggerDoc: '', x: 160, y: 1780, wires: [[HTTP_FN_EVT]] });
flow.push({ id: HTTP_FN_EVT, type: 'function', z: T4, name: 'Build Events JSON', func: httpEvtFnCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 1780, wires: [[HTTP_RES_EVT]] });
flow.push({ id: HTTP_RES_EVT, type: 'http response', z: T4, name: 'JSON Response', statusCode: '', headers: {}, x: 620, y: 1780, wires: [] });

// CORS preflight for cross-origin dashboard deployments
const httpOptionsFnCode = [
    'var allowedOrigin = env.get("FLOW_ALLOWED_ORIGIN");',
    'msg.statusCode = 204;',
    'msg.payload = "";',
    'msg.headers = { ',
    '    "Access-Control-Allow-Origin": allowedOrigin || "*",',
    '    "Access-Control-Allow-Methods": "GET,POST,OPTIONS", ',
    '    "Access-Control-Allow-Headers": "Content-Type, x-api-key" ',
    '};',
    'return msg;'
].join('\n');
flow.push({ id: HTTP_IN_OPTIONS, type: 'http in', z: T4, name: 'OPTIONS /api/:path', url: '/api/:path', method: 'options', upload: false, swaggerDoc: '', x: 160, y: 1820, wires: [[HTTP_FN_OPTIONS]] });
flow.push({ id: HTTP_FN_OPTIONS, type: 'function', z: T4, name: 'CORS Preflight', func: httpOptionsFnCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 1820, wires: [[HTTP_RES_OPTIONS]] });
flow.push({ id: HTTP_RES_OPTIONS, type: 'http response', z: T4, name: 'CORS Response', statusCode: '', headers: {}, x: 620, y: 1820, wires: [] });

// Action Endpoint for Web UI
const HTTP_IN_ACTION = 'http_in_action01';
const HTTP_FN_ACTION = 'http_fn_action01';
const HTTP_RES_ACTION = 'http_res_action01';

const httpActionFnCode = [
    'var body = msg.payload || {};',
    'var action = body.action;',
    'var ws = global.get("warehouseState") || {};',
    'var resData = { success: true };',
    'var allowedOrigin = env.get("FLOW_ALLOWED_ORIGIN");',
    'msg.headers = { ',
    '    "Access-Control-Allow-Origin": allowedOrigin || "*",',
    '    "Content-Type": "application/json", ',
    '    "Access-Control-Allow-Methods": "GET,POST,OPTIONS", ',
    '    "Access-Control-Allow-Headers": "Content-Type, x-api-key" ',
    '};',
    '',
    'if (action === "calibrate") {',
    '    var topic = body.topic;',
    '    if (topic === "s1_empty") {',
    '        var val = global.get("shelf1Value") != null ? global.get("shelf1Value") : 30;',
    '        global.set("shelf1MaxDepth", val);',
    '        resData.message = "Calibrated Shelf 1 Empty to " + val + "cm";',
    '    } else if (topic === "s1_full") {',
    '        var val = global.get("shelf1Value") != null ? global.get("shelf1Value") : 5;',
    '        global.set("shelf1MinDepth", val);',
    '        resData.message = "Calibrated Shelf 1 Full to " + val + "cm";',
    '    } else if (topic === "s2_empty") {',
    '        var val = global.get("shelf2Value") != null ? global.get("shelf2Value") : 30;',
    '        global.set("shelf2MaxDepth", val);',
    '        resData.message = "Calibrated Shelf 2 Empty to " + val + "cm";',
    '    } else if (topic === "s2_full") {',
    '        var val = global.get("shelf2Value") != null ? global.get("shelf2Value") : 5;',
    '        global.set("shelf2MinDepth", val);',
    '        resData.message = "Calibrated Shelf 2 Full to " + val + "cm";',
    '    } else if (topic === "twarn") {',
    '        var val = parseFloat(body.value) || 30;',
    '        global.set("tempWarningLimit", val);',
    '        resData.message = "Set Temperature Warning Limit to " + val + "°C";',
    '    } else if (topic === "tcrit") {',
    '        var val = parseFloat(body.value) || 32;',
    '        global.set("tempCriticalLimit", val);',
    '        resData.message = "Set Temperature Critical Limit to " + val + "°C";',
    '    }',
    '} else if (action === "set_mode") {',
    '    global.set("operatingMode", body.mode || "NORMAL");',
    '    resData.message = "System mode set to " + (body.mode || "NORMAL");',
    '} else if (action === "assign_task") {',
    '    var workerId = body.workerId || "W-104";',
    '    if (workerId === "AUTO") {',
    '        var bleState = global.get("bleState");',
    '        var detected = global.get("detectedDevices") || [];',
    '        var activeWorkers = detected.filter(function(d) { return (Date.now() - (d.lastSeen || 0)) <= 15000; });',
    '        if (activeWorkers.length > 0) {',
    '            activeWorkers.sort(function(a, b) { return (b.rssi || -100) - (a.rssi || -100); });',
    '            workerId = activeWorkers[0].workerId || "W-104";',
    '        } else if (bleState && bleState.workerId && bleState.active) {',
    '            workerId = bleState.workerId;',
    '        } else {',
    '            workerId = "W-104";',
    '        }',
    '    }',
    '    var targetShelf = body.targetShelf || "SHELF_1";',
    '    var expectedCount = body.expectedCount || 1;',
    '    var activePick = { workerId: workerId, targetShelf: targetShelf, expectedCount: expectedCount, assignedAt: Date.now() };',
    '    global.set("activePick", activePick);',
    '    resData.message = "Assigned task for " + workerId + " on " + targetShelf + (body.workerId === "AUTO" ? " (Auto-Selected Nearest Worker)" : "");',
    '    resData.activePick = activePick;',
    '} else if (action === "clear_pick") {',
    '    global.set("activePick", null);',
    '    resData.message = "Cleared active pick task";',
    '} else if (action === "set_sim_presence") {',
    '    if (body.workerId) global.set("simWorker", body.workerId);',
    '    if (body.targetShelf) global.set("simShelf", body.targetShelf);',
    '    resData.message = "Updated simulated presence to " + (body.workerId || "W-104") + " on " + (body.targetShelf || "SHELF_1");',
    '} else if (action === "register_worker") {',
    '    var mac = (body.mac || "").toUpperCase();',
    '    var workerId = body.workerId || "W-100";',
    '    var name = body.name || "Worker";',
    '    var wl = global.get("bleWhitelist") || [];',
    '    wl = wl.filter(function(w) { return w.mac !== mac; });',
    '    wl.push({ mac: mac, workerId: workerId, customName: name, addedAt: Date.now() });',
    '    global.set("bleWhitelist", wl);',
    '    resData.message = "Registered device " + mac + " to " + workerId;',
    '    resData.bleWhitelist = wl;',
    '} else if (action === "acknowledge_incident") {',
    '    var id = body.incidentId;',
    '    var incs = global.get("incidents") || [];',
    '    incs.forEach(function(inc) {',
    '        if (inc.id === id) { inc.status = "ACKNOWLEDGED"; inc.ackAt = Date.now(); }',
    '    });',
    '    global.set("incidents", incs);',
    '    resData.message = "Acknowledged incident " + id;',
    '} else if (action === "resolve_incident") {',
    '    var id = body.incidentId;',
    '    var incs = global.get("incidents") || [];',
    '    incs.forEach(function(inc) {',
    '        if (inc.id === id) { inc.status = "RESOLVED"; inc.resolvedAt = Date.now(); }',
    '    });',
    '    global.set("incidents", incs);',
    '    resData.message = "Resolved incident " + id;',
    '} else {',
    '    resData.success = false;',
    '    resData.error = "Unknown action";',
    '}',
    'msg.payload = resData;',
    'msg.statusCode = resData.success ? 200 : 400;',
    'return msg;'
].join('\n');

flow.push({ id: HTTP_IN_ACTION, type: 'http in', z: T4, name: 'POST /api/action', url: '/api/action', method: 'post', upload: false, swaggerDoc: '', x: 160, y: 1860, wires: [[HTTP_FN_ACTION]] });
flow.push({ id: HTTP_FN_ACTION, type: 'function', z: T4, name: 'Handle Action Request', func: httpActionFnCode, outputs: 1, timeout: 0, noerr: 0, initialize: '', finalize: '', libs: [], x: 400, y: 1860, wires: [[HTTP_RES_ACTION]] });
flow.push({ id: HTTP_RES_ACTION, type: 'http response', z: T4, name: 'JSON Response', statusCode: '', headers: {}, x: 620, y: 1860, wires: [] });


// ============================================================
// VALIDATION
// ============================================================
const ids = flow.map(n => n.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dupes.length > 0) {
    console.error('❌ DUPLICATE IDS:', dupes);
    process.exit(1);
}

// Check all wires point to existing nodes
let brokenWires = [];
flow.forEach(n => {
    if (n.wires) {
        n.wires.forEach(w => {
            if (Array.isArray(w)) {
                w.forEach(id => { if (!ids.includes(id)) brokenWires.push({ node: n.id, target: id }); });
            }
        });
    }
    // Check link node references
    if (n.links) {
        n.links.forEach(id => { if (!ids.includes(id)) brokenWires.push({ node: n.id, linkTarget: id }); });
    }
    // Check group references
    if (n.group && !ids.includes(n.group)) brokenWires.push({ node: n.id, missingGroup: n.group });
    // Check tab references for groups
    if (n.type === 'ui_group' && n.tab && !ids.includes(n.tab)) brokenWires.push({ node: n.id, missingTab: n.tab });
    // Check broker references (only on mqtt in/out nodes, not on mqtt-broker config itself)
    if (n.broker && (n.type === 'mqtt in' || n.type === 'mqtt out') && !ids.includes(n.broker)) brokenWires.push({ node: n.id, missingBroker: n.broker });
});

if (brokenWires.length > 0) {
    console.error('❌ BROKEN REFERENCES:', JSON.stringify(brokenWires, null, 2));
    process.exit(1);
}

// Check MQTT topics preserved
const mqttTopics = flow.filter(n => n.type === 'mqtt in' || n.type === 'mqtt out').map(n => ({ name: n.name, topic: n.topic }));
console.log('MQTT Topics Preserved:');
mqttTopics.forEach(t => console.log('  ' + t.name + ': ' + t.topic));

// Summary
const types = {};
flow.forEach(n => { types[n.type] = (types[n.type] || 0) + 1; });
console.log('\nNode Count by Type:');
Object.keys(types).sort().forEach(t => console.log('  ' + t + ': ' + types[t]));
console.log('\n✅ Total nodes: ' + flow.length);
console.log('✅ No duplicate IDs');
console.log('✅ No broken wire/link/group/tab/broker references');
console.log('✅ Validation PASSED');

// Write output
fs.writeFileSync('cla.json', JSON.stringify(flow, null, 4));
console.log('\n✅ Written to cla.json');

// Automatically deploy to Node-RED via deploy.js
try {
    const { execSync } = require('child_process');
    console.log('\n🚀 Auto-deploying flow to Node-RED...');
    const deployOutput = execSync('node deploy.js', { encoding: 'utf-8' });
    console.log(deployOutput);
} catch (err) {
    console.log('⚠️ Auto-deploy note:', err.message);
}
