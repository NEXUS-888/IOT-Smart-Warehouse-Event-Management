/**
 * ============================================================
 * IOT WAREHOUSE SIMULATOR (Node.js)
 * ============================================================
 * Periodically publishes simulated sensor telemetry to the MQTT broker
 * under the exact topics expected by the Node-RED flow.
 *
 * Requirements:
 *   npm install mqtt
 *
 * Run:
 *   node simulator.js
 * ============================================================
 */

const mqtt = require('mqtt');
const readline = require('readline');

const BROKER = 'mqtt://broker.emqx.io:1883';
const CLIENT_ID = 'bkl_warehouse_sim_' + Math.random().toString(16).substr(2, 6);

// Telemetry topics
const TOPIC_TEMP = 'bkl/Sensor/Temperature';
const TOPIC_HUM = 'bkl/Sensor/Humidity';
const TOPIC_S1 = 'bkl/Sensor/US1';
const TOPIC_S2 = 'bkl/Sensor/US2';
const TOPIC_BLE = 'bkl/BLE/scan';

// Simulator state
let state = {
    temperature: 24.5,
    humidity: 55,
    shelf1: 3,  // 3cm = FULL
    shelf2: 3,  // 3cm = FULL
    bleActive: true,
    isTempAnomalous: false,
    isS1Tampered: false,
    isS1Picked: false,
    tempOffline: false,
    pickSessionActive: false
};

console.log(`Connecting to MQTT Broker: ${BROKER}...`);
const client = mqtt.connect(BROKER, { clientId: CLIENT_ID });

client.on('connect', () => {
    console.log('✅ Connected to MQTT Broker!');
    printMenu();
    startSimulationLoop();
});

client.on('error', (err) => {
    console.error('❌ MQTT Connection Error:', err.message);
});

// Setup keyboard reader
readline.emitKeypressEvents(process.stdin);
if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
}

process.stdin.on('keypress', (str, key) => {
    if (key.ctrl && key.name === 'c') {
        process.exit();
    }
    handleKeyPress(key.name);
});

function printMenu() {
    console.log('\n======================================================');
    console.log('            PHARMA VAULT TELEMETRY SIMULATOR');
    console.log('======================================================');
    console.log('Press keys to trigger simulated events:');
    console.log(' [t] - Toggle High Temp Anomaly (>32.5°C)');
    console.log(' [u] - Trigger Unauthorized Removal from Vaccine Storage (Tamper)');
    console.log(' [p] - Trigger Authorized Pick Session on Vaccine Storage');
    console.log(' [o] - Toggle Temp Sensor Offline/Online');
    console.log(' [r] - Reset all sensors to Normal State');
    console.log(' [q] / [Ctrl+C] - Quit Simulator');
    console.log('======================================================');
}

function handleKeyPress(key) {
    switch (key) {
        case 't':
            state.isTempAnomalous = !state.isTempAnomalous;
            console.log(`\n🔥 High Temp Anomaly: ${state.isTempAnomalous ? 'ENABLED (33.4°C)' : 'DISABLED (24.5°C)'}`);
            break;
        case 'u':
            state.isS1Tampered = true;
            state.shelf1 = 28; // moves to 28cm (LOW/EMPTY)
            console.log('\n🚨 Unauthorized Stock Removal triggered on Vaccine Storage!');
            break;
        case 'p':
            console.log('\n🔑 Initiating Authorized Pick on Vaccine Storage...');
            // First simulate starting pick session
            state.pickSessionActive = true;
            state.shelf1 = 28;
            setTimeout(() => {
                state.pickSessionActive = false;
                console.log('✔️ Authorized Pick finished.');
            }, 6000);
            break;
        case 'o':
            state.tempOffline = !state.tempOffline;
            console.log(`\n📶 Temp Sensor Status: ${state.tempOffline ? 'OFFLINE (Stopped publishing)' : 'ONLINE'}`);
            break;
        case 'r':
            state = {
                temperature: 24.5,
                humidity: 55,
                shelf1: 3,
                shelf2: 3,
                bleActive: true,
                isTempAnomalous: false,
                isS1Tampered: false,
                isS1Picked: false,
                tempOffline: false,
                pickSessionActive: false
            };
            console.log('\n🔄 All sensor values reset to Normal.');
            break;
        case 'q':
            console.log('\nExiting simulator.');
            process.exit();
            break;
    }
}

function startSimulationLoop() {
    setInterval(() => {
        // 1. Temperature
        if (!state.tempOffline) {
            let base = state.isTempAnomalous ? 33.2 : 24.5;
            let temp = base + (Math.random() - 0.5) * 0.4;
            client.publish(TOPIC_TEMP, temp.toFixed(1), { qos: 1 });
        }

        // 2. Humidity
        let hum = state.humidity + (Math.random() - 0.5) * 1.0;
        client.publish(TOPIC_HUM, Math.round(hum).toString(), { qos: 1 });

        // 3. Vaccine Storage Distance
        let s1Dist = state.shelf1;
        if (!state.isS1Tampered && !state.pickSessionActive) {
            s1Dist = 3 + (Math.random() - 0.5) * 0.2; // stable around 3cm
        }
        client.publish(TOPIC_S1, s1Dist.toFixed(2), { qos: 1 });

        // 4. Shelf 2 Distance
        let s2Dist = state.shelf2 + (Math.random() - 0.5) * 0.2;
        client.publish(TOPIC_S2, s2Dist.toFixed(2), { qos: 1 });

        // 5. BLE Scanner
        if (state.bleActive) {
            let scanPayload = {
                devices: [
                    { mac: 'AA:BB:CC:DD:EE:FF', name: 'Vishal-Phone', rssi: -42 - Math.round(Math.random() * 5) }
                ],
                scanTime: 3
            };
            // Add a random device
            if (Math.random() > 0.6) {
                scanPayload.devices.push({
                    mac: '11:22:33:44:55:66',
                    name: 'Guest-Beac',
                    rssi: -78 - Math.round(Math.random() * 10)
                });
            }
            client.publish(TOPIC_BLE, JSON.stringify(scanPayload), { qos: 1 });
        }

        process.stdout.write('.');
    }, 3000);
}
