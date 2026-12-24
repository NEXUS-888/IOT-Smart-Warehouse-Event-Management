/**
 * Node-RED settings for this project. Started by `npm start`.
 *
 *   http://127.0.0.1:1880/app/   web dashboard (this repository's dashboard/ folder)
 *   http://127.0.0.1:1880/ui/    Node-RED dashboard
 *   http://127.0.0.1:1880/       flow editor
 *
 * Optional environment variables:
 *   PORT                 default 1880
 *   HOST                 default 127.0.0.1; use 0.0.0.0 to reach it from other devices
 *   FLOW_API_KEY         when set, every /api request needs the x-api-key header
 *   FLOW_ALLOWED_ORIGIN  origin of a dashboard that is hosted somewhere else
 *   ALERT_EMAIL_TO       recipient of critical-alert e-mails (off when unset)
 */
const path = require('path');

module.exports = {
    uiHost: process.env.HOST || '127.0.0.1',
    uiPort: process.env.PORT || 1880,
    userDir: path.join(__dirname, '.runtime'),
    flowFile: path.join(__dirname, 'flows.json'),
    flowFilePretty: true,
    httpStatic: [{ path: path.join(__dirname, '..', 'dashboard'), root: '/app/' }],
    // Lets a dashboard on another origin send the x-api-key header
    httpNodeCors: {
        origin: process.env.FLOW_ALLOWED_ORIGIN || '*',
        methods: 'GET,POST',
        allowedHeaders: 'Content-Type,x-api-key'
    },
    logging: { console: { level: 'info', metrics: false, audit: false } }
};
