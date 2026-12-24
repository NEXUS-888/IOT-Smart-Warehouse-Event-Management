/**
 * Sends node-red/flows.json to a Node-RED that is already running.
 *
 *   npm run deploy                                   http://127.0.0.1:1880
 *   npm run deploy -- --url http://192.168.1.20:1880
 *   npm run deploy -- --replace                      also when it holds tabs of other projects
 *
 * The running flow is saved to node-red/backups/ first. Not needed with "npm start",
 * which reads flows.json directly.
 */
const fs = require('node:fs');
const path = require('node:path');

const NODE_RED = path.join(__dirname, '..', 'node-red');

/** Like fetch. Windows sometimes drops a local connection under load. Nothing was sent then, so it is safe to try again. */
async function open(url, options) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await fetch(url, options);
        } catch (error) {
            const neverOpened = error.cause?.code === 'ETIMEDOUT' && error.cause.syscall === 'connect';
            if (!neverOpened || attempt === 3) throw error;
            await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
        }
    }
}

async function request(url, options) {
    let res;
    try {
        res = await open(`${url}/flows`, { ...options, signal: AbortSignal.timeout(15000) });
    } catch (error) {
        throw new Error(`No answer from Node-RED at ${url}.`, { cause: error });
    }
    if (res.status === 401) throw new Error('The Node-RED editor is protected by a login. Import node-red/flows.json in the editor instead.');
    if (!res.ok) throw new Error(`Node-RED answered with status ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
}

async function deploy({ url, flows, backupDir, replace = false }) {
    const running = await (await request(url)).json();
    const known = new Set(flows.map((n) => n.id));
    const foreign = running.filter((n) => n.type === 'tab' && !known.has(n.id)).map((n) => n.label);
    if (foreign.length && !replace) {
        throw new Error(`Node-RED also holds these tabs, which would be deleted: ${foreign.join(', ')}. Run again with --replace to do that.`);
    }
    fs.mkdirSync(backupDir, { recursive: true });
    const backup = path.join(backupDir, `flows-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    fs.writeFileSync(backup, JSON.stringify(running, null, 2));
    await request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Node-RED-Deployment-Type': 'full' },
        body: JSON.stringify(flows)
    });
    return { backup };
}

if (require.main === module) {
    const args = process.argv.slice(2);
    const url = (args.includes('--url') ? args[args.indexOf('--url') + 1] || '' : 'http://127.0.0.1:1880').replace(/\/+$/, '');
    const flows = JSON.parse(fs.readFileSync(path.join(NODE_RED, 'flows.json'), 'utf8'));
    deploy({ url, flows, backupDir: path.join(NODE_RED, 'backups'), replace: args.includes('--replace') })
        .then(({ backup }) => console.log(`Deployed ${flows.length} nodes to ${url}.\nThe previous flow is saved in ${backup}`))
        .catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { deploy, open };
