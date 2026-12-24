/**
 * Demo backend: simulated sensors in front of the real engine.
 *
 * It feeds made-up sensor readings into the function nodes of node-red/flows.json
 * (see flow-runtime.js) and answers the same API paths as Node-RED. Everything stays
 * in the browser: no MQTT broker or server is contacted.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./flow-runtime.js'));
    else root.Demo = factory(root.FlowRuntime);
})(typeof self !== 'undefined' ? self : this, function (FlowRuntime) {
    'use strict';

    const TICK_MS = 2000;
    const ROOM = { temperature: 24, humidity: 52 };
    const noise = (size) => (Math.random() - 0.5) * 2 * size;

    class DemoBackend {
        constructor(flows, { autostart = true, onLed = null } = {}) {
            this.led = 'on2';
            this.target = { ...ROOM };
            this.world = { ...ROOM, SHELF_1: 3, SHELF_2: 3 };
            this.outbox = null;   // the last e-mail, which is shown instead of sent
            this.onChange = null; // called when the engine signals a change
            this.engine = new FlowRuntime(flows, {
                onPublish: ({ topic, payload }) => {
                    if (topic !== 'bkl/LED') return;
                    this.led = payload;
                    if (onLed) onLed(payload);
                },
                onSink: (node, msg) => {
                    if (node.type === 'websocket out') queueMicrotask(() => this.onChange && this.onChange());
                    if (node.type !== 'e-mail') return;
                    this.outbox = { to: msg.to, subject: msg.topic, text: msg.payload };
                    this.engine.input('fn05_mailres', { mail: msg.mail });
                }
            });
            this.engine.start({ repeat: autostart });
            this.tick();
            this.engine.fire('fn01_hinj'); // first sensor health report, instead of waiting for the timer
            if (autostart) this.timer = setInterval(() => this.tick(), TICK_MS);
        }

        stop() {
            clearInterval(this.timer);
            this.engine.stop();
        }

        /** One round of sensor messages, as the ESP32 would publish them. */
        tick() {
            const w = this.world;
            w.temperature += Math.max(-1.5, Math.min(1.5, this.target.temperature - w.temperature));
            w.humidity += Math.max(-2, Math.min(2, this.target.humidity - w.humidity));
            this.engine.mqtt('bkl/Sensor/Temperature', (w.temperature + noise(0.15)).toFixed(1));
            this.engine.mqtt('bkl/Sensor/Humidity', (w.humidity + noise(0.6)).toFixed(0));
            this.engine.mqtt('bkl/Sensor/US1', (w.SHELF_1 + noise(0.1)).toFixed(2));
            this.engine.mqtt('bkl/Sensor/US2', (w.SHELF_2 + noise(0.1)).toFixed(2));
            // An unregistered phone in the building: visible to the scanner, ignored by the engine
            this.engine.mqtt('bkl/BLE/scan', JSON.stringify({ devices: [{ mac: '5E:21:9C:40:7B:12', name: '', rssi: -78 + Math.round(noise(4)) }], scanTime: 3 }));
        }

        setRoom(values) { Object.assign(this.target, values); }
        resetRoom() { this.target = { ...ROOM }; }

        request(method, path, body) {
            const reply = this.engine.request(method, path, { body });
            if (body && body.action === 'simulate_distance' && reply.status === 200) this.world[body.shelf] = Number(body.distance);
            return reply;
        }
    }

    /** Loads the flow that ships with the project: next to the page when published, else from the repository. */
    async function loadFlows() {
        for (const url of ['flows.json', '../node-red/flows.json']) {
            try {
                const res = await fetch(url);
                if (res.ok) return await res.json();
            } catch { /* try the next location */ }
        }
        throw new Error('The demo needs flows.json. Open the page through a web server, not as a file.');
    }

    return { DemoBackend, loadFlows, TICK_MS };
});
