/**
 * FlowRuntime - runs the function nodes of a Node-RED flow without Node-RED.
 *
 * It exists so that the correlation engine has exactly one implementation:
 *   - tests/        execute the code that is shipped in node-red/flows.json
 *   - demo mode     executes the same code in the visitor's browser
 *
 * Supported nodes: function, link in/out, inject, mqtt in/out, http in/response.
 * Everything else (dashboard widgets, e-mail, OpenFDA request) is a sink whose
 * last message is kept in `sinks` so that it can be inspected.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.FlowRuntime = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const MAX_STEPS = 10000; // guards against accidental wiring loops

    /** Modules a function node may use. Node-RED loads them itself; crypto also exists in browsers. */
    function moduleFor(name) {
        if (name === 'crypto' && globalThis.crypto) return globalThis.crypto;
        throw new Error(`Module ${name} is not available here`);
    }

    function cloneMessage(msg) {
        const { req, res, ...rest } = msg;
        const copy = structuredClone(rest);
        if (req) copy.req = req;
        if (res) copy.res = res;
        return copy;
    }

    class FlowRuntime {
        constructor(flows, { env = {}, onPublish = null, onSink = null, onWarn = null } = {}) {
            this.nodes = new Map(flows.map((n) => [n.id, n]));
            this.env = env;
            this.onPublish = onPublish;
            this.onSink = onSink;
            this.onWarn = onWarn;
            this.globals = {};
            this.published = [];
            this.sinks = {};
            this.queue = [];
            this.timers = [];
            this.draining = false;
            this.compiled = new Map();
        }

        get(key) { return this.globals[key]; }
        set(key, value) { this.globals[key] = value; }

        /** Fire every "inject once" node; optionally keep the repeating ones running. */
        start({ repeat = false } = {}) {
            const timers = [...this.nodes.values()].filter((n) => n.type === 'inject');
            for (const node of timers.sort((a, b) => a.onceDelay - b.onceDelay)) { // the order in which Node-RED starts them
                if (node.once) this.fire(node.id);
                if (repeat && Number(node.repeat) > 0) {
                    this.timers.push(setInterval(() => this.fire(node.id), Number(node.repeat) * 1000));
                }
            }
        }

        stop() {
            this.timers.forEach(clearInterval);
            this.timers = [];
        }

        /** Trigger an inject node by id. */
        fire(id) {
            const node = this.nodes.get(id);
            const payload = node.payloadType === 'json' ? JSON.parse(node.payload) : node.payload || Date.now();
            this.forward(node, 0, { payload, topic: node.topic || '' });
            this.drain();
        }

        /** Deliver an MQTT message to every subscribed "mqtt in" node. */
        mqtt(topic, payload) {
            for (const node of this.nodes.values()) {
                if (node.type === 'mqtt in' && node.topic === topic) this.forward(node, 0, { topic, payload: String(payload) });
            }
            this.drain();
        }

        /** Deliver a message straight to a node, as if it had been wired to it. */
        input(id, msg) {
            this.queue.push([id, cloneMessage(msg)]);
            this.drain();
        }

        /** Call an "http in" endpoint. Resolves to { status, headers, body }. */
        request(method, url, { body, headers = {}, query = {} } = {}) {
            const node = [...this.nodes.values()].find(
                (n) => n.type === 'http in' && n.method === method.toLowerCase() && n.url === url
            );
            if (!node) return { status: 404, headers: {}, body: { error: 'Not found' } };
            const res = {};
            this.forward(node, 0, { payload: body === undefined ? {} : body, req: { headers, query, method, path: url }, res });
            this.drain();
            return res.reply || { status: 500, headers: {}, body: { error: 'No response' } };
        }

        forward(node, port, msg) {
            for (const target of (node.wires || [])[port] || []) this.queue.push([target, cloneMessage(msg)]);
        }

        drain() {
            if (this.draining) return;
            this.draining = true;
            try {
                let steps = 0;
                while (this.queue.length) {
                    if (++steps > MAX_STEPS) throw new Error('Flow did not settle: possible wiring loop');
                    const [id, msg] = this.queue.shift();
                    this.step(this.nodes.get(id), msg);
                }
            } finally {
                this.queue = [];
                this.draining = false;
            }
        }

        step(node, msg) {
            if (!node) return;
            switch (node.type) {
                case 'function': return this.runFunction(node, msg);
                case 'link in': return this.forward(node, 0, msg);
                case 'link out': return (node.links || []).forEach((id) => this.queue.push([id, cloneMessage(msg)]));
                case 'mqtt out': {
                    const out = { topic: node.topic || msg.topic, payload: msg.payload };
                    this.published.push(out);
                    if (this.published.length > 200) this.published.shift();
                    if (this.onPublish) this.onPublish(out);
                    return;
                }
                case 'http response':
                    if (msg.res) {
                        msg.res.reply = {
                            status: Number(node.statusCode) || msg.statusCode || 200,
                            headers: msg.headers || {},
                            body: msg.payload === undefined ? null : JSON.parse(JSON.stringify(msg.payload))
                        };
                    }
                    return;
                default:
                    this.sinks[node.id] = msg;
                    if (this.onSink) this.onSink(node, msg);
            }
        }

        runFunction(node, msg) {
            if (!this.compiled.has(node.id)) {
                const libs = (node.libs || []).map((lib) => [lib.var, moduleFor(lib.module)]);
                const run = new Function('msg', 'node', 'global', 'env', ...libs.map(([name]) => name), node.func);
                this.compiled.set(node.id, (...args) => run(...args, ...libs.map(([, value]) => value)));
            }
            const nodeApi = {
                status() {},
                log() {},
                warn: (text) => this.onWarn && this.onWarn(node, text),
                error: (text) => this.onWarn && this.onWarn(node, text),
                send: (out) => this.emit(node, out)
            };
            const globalApi = { get: (k) => this.globals[k], set: (k, v) => { this.globals[k] = v; } };
            const envApi = { get: (k) => this.env[k] };
            this.emit(node, this.compiled.get(node.id)(msg, nodeApi, globalApi, envApi));
        }

        emit(node, result) {
            if (result === null || result === undefined) return;
            const outputs = Array.isArray(result) ? result : [result];
            outputs.forEach((out, port) => {
                if (out === null || out === undefined) return;
                (Array.isArray(out) ? out : [out]).forEach((m) => m && this.forward(node, port, m));
            });
        }
    }

    return FlowRuntime;
});
