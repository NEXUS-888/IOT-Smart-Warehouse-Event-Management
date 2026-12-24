// API Gate: every API request passes here first
// 1. Origin: any website that is open in your browser can send requests to this computer. Only the
//    dashboard itself, pages on this computer and FLOW_ALLOWED_ORIGIN are let through.
//    Programs such as curl or the simulators send no origin and are allowed.
//    The page must also have been opened under a name of this computer: localhost, an IP address or a
//    name in the local network. Otherwise a website could point its own domain here (DNS rebinding).
// 2. Key: with FLOW_API_KEY set, every request needs it in the x-api-key header.
// Outputs: 1 refused, 2 dashboard, 3 incidents, 4 events, 5 action
const PORTS = { "/api/dashboard": 1, "/api/incidents": 2, "/api/events": 3, "/api/action": 4 };
const headers = (msg.req && msg.req.headers) || {};
const origin = headers.origin;
const allowed = env.get("FLOW_ALLOWED_ORIGIN");
const host = headers.host || "";
const localName = !host || /^(localhost|[\d.]+|\[[\da-f:]+\]|[\w-]+(\.local)?)(:\d+)?$/i.test(host) ||
    allowed === "*" || String(allowed || "").replace(/^https?:\/\//, "") === host;
const fromHere = !origin || origin === allowed || allowed === "*" ||
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin) ||
    origin.replace(/^https?:\/\//, "") === host;

msg.headers = { "Content-Type": "application/json" };
if (origin) msg.headers["Access-Control-Allow-Origin"] = origin;

function refuse(status, error) {
    msg.statusCode = status;
    msg.payload = { success: false, error: error };
    return [msg];
}
if (!fromHere || !localName) return refuse(403, "This website may not use the API. Open the dashboard under /app/ on Node-RED, or set FLOW_ALLOWED_ORIGIN.");
const key = env.get("FLOW_API_KEY");
if (key && headers["x-api-key"] !== key) return refuse(401, "Unauthorized");

const port = PORTS[(msg.req && msg.req.path) || ""];
if (!port) return refuse(404, "Not found");
msg.statusCode = 200;
const out = [null, null, null, null, null];
out[port] = msg;
return out;
