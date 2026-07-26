const http = require('http');
const fs = require('fs');
const path = require('path');

const host = '127.0.0.1';
const port = 1880;

console.log('Reading cla.json...');
let newFlowNodes;
try {
    newFlowNodes = JSON.parse(fs.readFileSync(path.join(__dirname, 'cla.json'), 'utf8'));
} catch (e) {
    console.error('Error reading cla.json. Make sure you generated it first.');
    process.exit(1);
}

console.log(`Deploying clean flow containing ${newFlowNodes.length} nodes to Node-RED...`);

const req = http.request({
    hostname: host,
    port: port,
    path: '/flows',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Node-RED-Deployment-Type': 'full'
    }
}, (postRes) => {
    let data = '';
    postRes.on('data', chunk => data += chunk);
    postRes.on('end', () => {
        if (postRes.statusCode === 200 || postRes.statusCode === 204) {
            console.log('✅ Successfully deployed clean flow to Node-RED! Duplicate nodes removed.');
            console.log('Refresh your Node-RED dashboard browser tab to see the changes immediately.');
        } else {
            console.error('❌ Failed to deploy. Status:', postRes.statusCode);
            console.error(data);
        }
    });
});

req.setTimeout(10000, () => {
    req.destroy(new Error('Node-RED deployment timed out'));
});

req.on('error', (e) => {
    console.error('❌ Could not connect to Node-RED.', e.message);
});

req.write(JSON.stringify(newFlowNodes));
req.end();
