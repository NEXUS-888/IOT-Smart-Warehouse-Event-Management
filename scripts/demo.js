/**
 * Serves the dashboard in demo mode: npm run demo
 * Needs no Node-RED, broker, hardware or installed packages.
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DASHBOARD = path.join(ROOT, 'dashboard');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

/** Maps a request to a file of the dashboard, or null. */
function resolveFile(url) {
    const { pathname } = new URL(url, 'http://localhost');
    if (pathname === '/flows.json') return path.join(ROOT, 'node-red', 'flows.json');
    const name = pathname === '/' ? 'index.html' : pathname.slice(1);
    // The dashboard is one flat folder, so only an exact file name can match
    return fs.readdirSync(DASHBOARD).includes(name) ? path.join(DASHBOARD, name) : null;
}

function createDemoServer() {
    return http.createServer((req, res) => {
        const file = resolveFile(req.url);
        if (!file) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-cache' });
        fs.createReadStream(file).pipe(res);
    });
}

if (require.main === module) {
    const port = Number(process.env.PORT) || 8080;
    const server = createDemoServer();
    server.on('error', (error) => {
        console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Choose another with the PORT variable.` : error.message);
        process.exitCode = 1;
    });
    server.listen(port, '127.0.0.1', () => console.log(`Demo: http://127.0.0.1:${port}/?demo\nStop with Ctrl+C.`));
}

module.exports = { createDemoServer };
