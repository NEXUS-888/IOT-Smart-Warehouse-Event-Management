/**
 * Connection to the engine, shared by the dashboard and the 3D view.
 * "live" talks to Node-RED over HTTP, "demo" runs the same flow inside the page.
 */
(function () {
    'use strict';

    const store = {
        get: (key) => { try { return localStorage.getItem(key) || ''; } catch { return ''; } },
        set: (key, value) => { try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key); } catch { /* storage blocked */ } }
    };
    const connection = Core.resolveConnection(new URL(location.href), store.get('warehouse_base'));
    const isDemo = connection.mode === 'demo';
    let backend = null;

    /** The in-page engine. Loaded once, on first use. */
    function demo() {
        if (!backend) {
            backend = Demo.loadFlows().then((flows) => new Demo.DemoBackend(flows));
            backend.catch(() => { backend = null; }); // allow another try
        }
        return backend;
    }

    async function call(method, path, body) {
        if (isDemo) return (await demo()).request(method, path, body);
        const key = store.get('warehouse_key');
        const options = { method, headers: key ? { 'x-api-key': key } : {}, signal: AbortSignal.timeout(6000) };
        if (body) {
            options.body = JSON.stringify(body);
            // Without a key this stays a "simple" request, which also works when Node-RED has no CORS settings
            options.headers['Content-Type'] = key ? 'application/json' : 'text/plain;charset=UTF-8';
        }
        const res = await fetch(connection.base + path, options);
        return { status: res.status, body: await res.json().catch(() => ({})) };
    }

    /** Latest state of the warehouse. Throws an Error whose message can be shown to the user. */
    async function snapshot() {
        let reply;
        try {
            reply = await call('GET', '/api/dashboard');
        } catch (error) {
            throw new Error(isDemo ? error.message : `No answer from Node-RED at ${connection.base}. Start it with "npm start".`);
        }
        if (reply.status === 401) throw new Error('Node-RED needs an API key.');
        if (reply.status === 403) throw new Error(reply.body.error || 'Node-RED refused this page.');
        if (reply.status !== 200 || !reply.body.inventory) throw new Error(`Node-RED at ${connection.base} answered with status ${reply.status}, but not with warehouse data.`);
        return reply.body;
    }

    /** Sends an action. Resolves to { ok, message } or { ok: false, error }, and never throws. */
    async function send(payload) {
        try {
            const { status, body } = await call('POST', '/api/action', payload);
            if (status === 200 && body.success) return { ok: true, message: body.message || 'Done' };
            return { ok: false, error: body.error || `Node-RED answered with status ${status}.` };
        } catch {
            return { ok: false, error: 'Node-RED did not answer. Nothing was changed.' };
        }
    }

    /** Calls back when the engine signals a change. Polling goes on, so a missing signal only costs time. */
    function onChange(callback) {
        if (isDemo) return demo().then((engine) => { engine.onChange = callback; }, () => {});
        let pause = 2000;
        const connect = () => {
            let socket;
            try { socket = new WebSocket(connection.base.replace(/^http/, 'ws') + '/ws/changes'); } catch { return; } // for example an https page and an http engine
            socket.addEventListener('open', () => { pause = 2000; });
            socket.addEventListener('message', () => callback());
            socket.addEventListener('close', () => { setTimeout(connect, pause); pause = Math.min(pause * 2, 60000); });
        };
        connect();
    }

    window.Client = { store, connection, isDemo, demo, snapshot, send, onChange, wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) };
})();
