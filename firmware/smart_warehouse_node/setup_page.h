// The page a phone sees while it is connected to the board. It has no internet then, so everything is in here.
// Network names are written by strangers. They are only ever set as textContent or value.
#pragma once

const char SETUP_PAGE[] PROGMEM = R"HTML(<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Warehouse Wi-Fi setup</title>
<style>
:root { color-scheme: dark; --line: rgba(255,255,255,.18); --dim: #a8a8b1; --accent: #d97706; }
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
body { background: #09090b; color: #f4f4f5; font: 16px/1.5 system-ui, sans-serif; padding: 24px 16px 40px; }
main { max-width: 440px; margin: 0 auto; }
h1 { font-size: 22px; line-height: 1.25; margin-bottom: 6px; }
p { color: var(--dim); }
button, input { font: inherit; color: inherit; border-radius: 4px; }
button { cursor: pointer; background: none; border: 0; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.head { display: flex; justify-content: space-between; align-items: baseline; margin: 24px 0 4px; }
.head h2 { font-size: 16px; }
.link { color: var(--dim); text-decoration: underline; text-underline-offset: 4px; min-height: 44px; padding: 0; text-align: left; }
ul { list-style: none; padding: 0; }
li button { display: flex; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; align-items: center; padding: 8px 12px; text-align: left; border: 1px solid transparent; border-top-color: var(--line); border-radius: 0; }
li button span:first-child { overflow-wrap: anywhere; }
li button span:last-child { color: var(--dim); font-size: 14px; white-space: nowrap; }
li button[aria-pressed="true"] { background: #232327; border: 1px solid var(--accent); border-radius: 4px; }
label { display: block; margin: 16px 0 6px; font-weight: 600; font-size: 15px; }
input[type="text"], input[type="password"] { width: 100%; min-height: 48px; padding: 0 12px; background: #18181b; border: 1px solid var(--line); }
.show { display: flex; align-items: center; gap: 10px; min-height: 44px; margin: 4px 0 0; font-weight: 400; }
.show input { width: 20px; height: 20px; accent-color: var(--accent); }
.go { width: 100%; min-height: 50px; margin-top: 12px; background: var(--accent); color: #0c0a09; font-weight: 700; }
.go:disabled { opacity: .6; }
.box { margin-top: 20px; padding: 14px; border: 1px solid var(--line); border-radius: 4px; background: #18181b; }
.box p { color: inherit; }
.bad { border-color: #f87171; }
.good { border-color: #4ade80; }
.hint { font-size: 14px; margin-top: 6px; }
</style>
</head>
<body>
<main>
<h1 id="title">Connect the warehouse node to Wi-Fi</h1>
<div id="setup">
<p>Choose the network it should use from now on. Only 2.4 GHz networks work.</p>
<div class="head"><h2>Networks nearby</h2><button type="button" class="link" id="again">Search again</button></div>
<ul id="list"></ul>
<p id="searching" class="hint" role="status"></p>
<form id="form">
<label for="ssid">Network name (SSID)</label>
<input type="text" id="ssid" name="ssid" maxlength="32" required autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
<label for="password">Password</label>
<input type="password" id="password" name="password" maxlength="63" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
<label class="show"><input type="checkbox" id="show"> Show password</label>
<button class="go" id="go">Connect</button>
</form>
</div>
<div id="result" class="box" role="status" hidden><p id="text"></p><p id="more" class="hint" hidden></p></div>
<div id="hotspot">
<button type="button" class="link" id="untested">Save without testing</button>
<p class="hint">For the hotspot of this phone. It is off while the phone is connected here, so it cannot be tested.</p>
</div>
</main>
<script>
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function ask(address, options) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 8000); // the board serves one connection at a time
    try {
        const reply = await fetch(address, { signal: stop.signal, ...options });
        return await reply.json();
    } finally {
        clearTimeout(timer);
    }
}
function show(kind, text, more) {
    $('result').hidden = false;
    $('result').className = 'box ' + kind;
    $('text').textContent = text;
    $('more').hidden = !more;
    $('more').textContent = more || '';
    $('result').scrollIntoView({ block: 'nearest' });
}
function choose(network) {
    $('ssid').value = network.ssid;
    $('password').value = '';
    mark();
    if (network.open) $('go').focus(); else $('password').focus();
}
function mark() {
    for (const button of $('list').querySelectorAll('button')) button.setAttribute('aria-pressed', button.dataset.ssid === $('ssid').value);
}
function strength(rssi) {
    return rssi > -60 ? 'strong' : rssi > -75 ? 'good' : 'weak';
}
async function search(again) {
    $('again').disabled = true;
    $('searching').textContent = 'Searching';
    let found = { searching: true };
    for (let i = 0; i < 12 && found.searching; i++) {
        if (i) await wait(1200);
        found = await ask(again && !i ? '/networks?again=1' : '/networks').catch(() => ({ searching: true }));
    }
    const networks = found.networks || [];
    $('list').replaceChildren(...networks.map((network) => {
        const item = document.createElement('li'), button = document.createElement('button');
        const name = document.createElement('span'), info = document.createElement('span');
        button.type = 'button';
        button.dataset.ssid = network.ssid;
        name.textContent = network.ssid;
        info.textContent = strength(network.rssi) + (network.open ? ', open' : '');
        button.append(name, info);
        button.addEventListener('click', () => choose(network));
        item.append(button);
        return item;
    }));
    $('searching').textContent = networks.length ? '' : 'No network found. You can still type its name below.';
    $('again').disabled = false;
    mark();
}
function busy(on) {
    $('go').disabled = $('untested').disabled = $('again').disabled = on;
    $('go').textContent = on ? 'Connecting' : 'Connect';
}
function finish(title, text, more) {
    $('title').textContent = title;
    $('setup').hidden = $('hotspot').hidden = true;
    show('good', text, more);
}
const LIGHTS = 'Red and green in turn: setup is open again. Join the setup Wi-Fi and repeat it.';

async function follow() {
    let lost = 0;
    while (lost < 15) {
        await wait(1500);
        let status;
        try { status = await ask('/status'); lost = 0; } catch { lost++; }
        if (lost === 3) show('', 'Testing the network. The phone lost the setup Wi-Fi for a moment, which is normal.', 'If this takes longer, join it again.');
        if (!status || status.state === 'joining') continue;
        if (status.state === 'joined') return finish('Connected', 'The node is connected to ' + status.ssid + '. It restarts now and the setup Wi-Fi disappears.', 'You can connect the phone to its usual Wi-Fi again.');
        busy(false);
        if (status.state === 'failed') show('bad', status.problem);
        else show('bad', 'The board has restarted. Enter the network again.');
        return;
    }
    busy(false);
    show('', 'The setup Wi-Fi is gone, so the result is unknown. Look at the lights on the board.', 'Steady green: it is connected. ' + LIGHTS);
}
async function send(untested) {
    if (!$('form').reportValidity()) return;
    const body = new URLSearchParams({ ssid: $('ssid').value, password: $('password').value });
    if (untested) body.set('untested', '1');
    busy(true);
    show('', 'Testing the network. This takes up to 40 seconds.');
    let reply;
    try { reply = await ask('/connect', { method: 'POST', body }); } catch { reply = untested ? { error: 'The board did not answer. Try again.' } : {}; }
    if (reply.error) { busy(false); return show('bad', reply.error); }
    if (reply.saved) return finish('Saved', 'The node restarts and joins ' + $('ssid').value + '. Switch the hotspot on now.', 'Steady green: it is connected. ' + LIGHTS);
    follow();
}
$('form').addEventListener('submit', (event) => { event.preventDefault(); send(false); });
$('untested').addEventListener('click', () => send(true));
$('again').addEventListener('click', () => search(true));
$('ssid').addEventListener('input', mark);
$('show').addEventListener('change', () => { $('password').type = $('show').checked ? 'text' : 'password'; });
search(false);
</script>
</body>
</html>
)HTML";
