// Tests for the helper scripts, against a small stand-in for the Node-RED admin API.
const { test, describe, mock } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { deploy, open } = require('../scripts/deploy.js');
const { createDemoServer } = require('../scripts/demo.js');
const { functionNodes } = require('../scripts/flow.js');

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
const ours = [{ id: 'tab1', type: 'tab', label: 'Ours' }, { id: 'n1', type: 'inject', z: 'tab1' }];

async function withNodeRed(running, run) {
    const calls = [];
    const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (part) => { body += part; });
        req.on('end', () => {
            calls.push({ method: req.method, body });
            if (running === 401) { res.writeHead(401); return res.end(); }
            if (req.method === 'GET') return res.end(JSON.stringify(running));
            res.writeHead(204);
            res.end();
        });
    });
    const url = await listen(server);
    const backups = fs.mkdtempSync(path.join(os.tmpdir(), 'flows-'));
    try { await run({ url, calls, backups }); } finally { server.close(); fs.rmSync(backups, { recursive: true }); }
}

describe('deploy', () => {
    test('saves the running flow before replacing it', () => withNodeRed([{ id: 'tab1', type: 'tab', label: 'Old' }], async ({ url, calls, backups }) => {
        const { backup } = await deploy({ url, flows: ours, backupDir: backups });
        assert.equal(JSON.parse(fs.readFileSync(backup, 'utf8'))[0].label, 'Old');
        assert.deepEqual(calls.map((c) => c.method), ['GET', 'POST']);
        assert.deepEqual(JSON.parse(calls[1].body), ours);
    }));
    test('refuses to delete tabs of another project', () => withNodeRed([{ id: 'x', type: 'tab', label: 'Home lights' }], async ({ url, calls, backups }) => {
        await assert.rejects(deploy({ url, flows: ours, backupDir: backups }), /Home lights/);
        assert.deepEqual(calls.map((c) => c.method), ['GET']);
        await deploy({ url, flows: ours, backupDir: backups, replace: true });
        assert.equal(calls.at(-1).method, 'POST');
    }));
    test('explains a protected or unreachable editor', async () => {
        await withNodeRed(401, async ({ url, backups }) => assert.rejects(deploy({ url, flows: ours, backupDir: backups }), /login/));
        await assert.rejects(deploy({ url: 'http://127.0.0.1:9', flows: ours, backupDir: os.tmpdir() }), /No answer/);
    });
});

describe('open', () => {
    const failure = (code, syscall) => new TypeError('fetch failed', { cause: Object.assign(new Error(code), { code, syscall }) });
    const attempts = async (errors) => {
        const fake = mock.method(globalThis, 'fetch', async () => { const e = errors.shift(); if (e) throw e; return 'reply'; });
        try { return [await open('http://x').catch((e) => e.cause.code), fake.mock.callCount()]; } finally { fake.mock.restore(); }
    };
    test('tries again only when the connection was never opened', async () => {
        assert.deepEqual(await attempts([failure('ETIMEDOUT', 'connect')]), ['reply', 2]);
        assert.deepEqual(await attempts([1, 2, 3, 4].map(() => failure('ETIMEDOUT', 'connect'))), ['ETIMEDOUT', 3]);
        assert.deepEqual(await attempts([failure('ECONNRESET', 'read')]), ['ECONNRESET', 1], 'the request may have arrived');
        assert.deepEqual(await attempts([failure('ECONNREFUSED', 'connect')]), ['ECONNREFUSED', 1]);
    });
});

describe('flow files', () => {
    test('two function nodes with one name are refused, because one would overwrite the other', () => {
        const node = (name) => ({ type: 'function', name, func: '' });
        assert.deepEqual([...functionNodes([node('API Gate'), node('Alert E-mail')]).keys()], ['api-gate.js', 'alert-e-mail.js']);
        assert.throws(() => functionNodes([node('Same'), node('same')]), /Two function nodes/);
    });
});

describe('demo server', () => {
    test('serves the page and the flow, and nothing outside the dashboard', async () => {
        const server = createDemoServer();
        const url = await listen(server);
        try {
            assert.match(await (await open(`${url}/`)).text(), /Pharma Vault/);
            assert.ok(Array.isArray(await (await open(`${url}/flows.json`)).json()));
            assert.equal((await open(`${url}/style.css`)).headers.get('content-type'), 'text/css; charset=utf-8');
            for (const bad of ['/missing.js', '/%2e%2e/package.json', '/..%2fpackage.json', '/%00', '/%']) assert.equal((await open(url + bad)).status, 404, bad);
        } finally { server.close(); }
    });
});
