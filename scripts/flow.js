/**
 * Keeps the code of the flow readable. Node-RED stores every function inside flows.json;
 * node-red/functions/ holds the same code as normal files.
 *
 *   npm run flow:read    flows.json -> functions/   after a change in the Node-RED editor
 *   npm run flow:write   functions/ -> flows.json   after a change in a file
 */
const fs = require('node:fs');
const path = require('node:path');

const NODE_RED = path.join(__dirname, '..', 'node-red');
const FLOWS = path.join(NODE_RED, 'flows.json');
const FOLDER = path.join(NODE_RED, 'functions');

const load = () => JSON.parse(fs.readFileSync(FLOWS, 'utf8'));
const fileName = (node) => `${node.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.js`;
const source = (text) => `${text.replace(/\r\n/g, '\n').trimEnd()}\n`;

/** Map of file name to function node. Two nodes with the same name would overwrite each other. */
function functionNodes(flows) {
    const files = new Map();
    for (const node of flows.filter((n) => n.type === 'function')) {
        const name = fileName(node);
        if (files.has(name)) throw new Error(`Two function nodes are called "${node.name}".`);
        files.set(name, node);
    }
    return files;
}

function read() {
    const files = functionNodes(load());
    fs.mkdirSync(FOLDER, { recursive: true });
    for (const old of fs.readdirSync(FOLDER)) if (!files.has(old)) fs.rmSync(path.join(FOLDER, old));
    for (const [name, node] of files) fs.writeFileSync(path.join(FOLDER, name), source(node.func));
    return files.size;
}

function write() {
    const flows = load();
    const files = functionNodes(flows);
    for (const [name, node] of files) node.func = source(fs.readFileSync(path.join(FOLDER, name), 'utf8')).trimEnd();
    fs.writeFileSync(FLOWS, `${JSON.stringify(flows, null, 4)}\n`); // the format Node-RED itself writes
    return files.size;
}

if (require.main === module) {
    const job = { read, write }[process.argv[2]];
    if (!job) { console.error('Use: npm run flow:read or npm run flow:write'); process.exit(1); }
    console.log(`${job()} functions ${process.argv[2] === 'read' ? 'saved to node-red/functions' : 'written to node-red/flows.json'}`);
}

module.exports = { functionNodes, source, load, FOLDER };
