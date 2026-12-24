// Alert E-mail Settings
// Who receives alerts is set in the dashboard. An address counts only after the code that was sent
// to it has been entered, so a typing mistake or a stranger never receives warehouse alerts.
// The API shows addresses masked, and never shows the code.
// Outputs: 1 HTTP response, 2 e-mail
const CODE_MS = 10 * 60000, MAX_TRIES = 5, PAUSE_MS = 60000, MAX_RECIPIENTS = 5;
const body = msg.payload;
const now = Date.now();
const recipients = global.get("alertRecipients") || [];
let pending = global.get("alertPending") || null;
let mail = null;

const mask = (address) => address.replace(/^(.{1,2})[^@]*/, "$1•••");
const fail = (error) => ({ success: false, error: error });
const done = (message) => ({ success: true, message: message });
function send(kind, to, subject, lines) {
    mail = { mail: { kind: kind }, to: to, topic: subject, payload: lines.join("\n") };
    global.set("alertDelivery", { state: "SENDING", kind: kind, at: now });
}
/** At most one e-mail of this kind a minute, so nobody can be flooded. */
function tooSoon(name) {
    const last = global.get(name) || 0;
    if (now - last < PAUSE_MS) return fail("Wait " + Math.ceil((PAUSE_MS - (now - last)) / 1000) + " s before the next e-mail.");
    global.set(name, now);
    return null;
}

const actions = {
    add_alert_email: function () {
        const address = typeof body.email === "string" ? body.email.trim() : "";
        if (address.length > 254 || !/^[A-Za-z0-9._%+-]{1,64}@([A-Za-z0-9-]+\.)+[A-Za-z]{2,24}$/.test(address)) return fail("Enter one valid e-mail address.");
        if (recipients.some((r) => r.address.toLowerCase() === address.toLowerCase())) return fail("This address already receives alerts.");
        if (recipients.length >= MAX_RECIPIENTS) return fail("At most " + MAX_RECIPIENTS + " addresses can receive alerts.");
        const wait = tooSoon("alertCodeSentAt");
        if (wait) return wait;
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
        pending = { address: address, masked: mask(address), code: code, expiresAt: now + CODE_MS, triesLeft: MAX_TRIES };
        send("code", address, "Warehouse alerts: confirm this address", [
            "Your code is " + code, "",
            "Enter it in the warehouse dashboard within 10 minutes. Critical alerts will then be sent to this address.",
            "If you did not ask for this, ignore this e-mail."
        ]);
        return done("Sending a code to " + pending.masked);
    },
    confirm_alert_email: function () {
        if (!pending) return fail("No address is waiting for a code. Add it again.");
        if (now > pending.expiresAt) { pending = null; return fail("The code has expired. Add the address again."); }
        if (String(body.code || "").replace(/\s/g, "") !== pending.code) {
            pending.triesLeft--;
            if (pending.triesLeft > 0) return fail("Wrong code. " + pending.triesLeft + " tries left.");
            pending = null;
            return fail("Too many wrong codes. Add the address again.");
        }
        const highest = recipients.reduce((n, r) => Math.max(n, Number(r.id.slice(2))), 0);
        recipients.push({ id: "E-" + (highest + 1), address: pending.address, masked: pending.masked, confirmedAt: now });
        const message = "Critical alerts now go to " + pending.masked;
        pending = null;
        return done(message);
    },
    cancel_alert_email: function () {
        pending = null;
        return done("Cancelled");
    },
    remove_alert_email: function () {
        const index = recipients.findIndex((r) => r.id === body.id);
        if (index === -1) return fail("This address is not on the list.");
        return done(recipients.splice(index, 1)[0].masked + " no longer receives alerts");
    },
    test_alert_email: function () {
        if (!recipients.length) return fail("Confirm an address first.");
        const wait = tooSoon("alertTestSentAt");
        if (wait) return wait;
        send("test", recipients.map((r) => r.address).join(", "), "Warehouse alerts: test", ["This is a test. Critical incidents will reach you the same way."]);
        return done("Sending a test e-mail");
    }
};
const out = Object.prototype.hasOwnProperty.call(actions, body.action) ? actions[body.action]() : fail("Unknown action: " + body.action);
global.set("alertRecipients", recipients);
global.set("alertPending", pending);
msg.payload = Object.assign({ timestamp: now }, out);
msg.statusCode = out.success ? 200 : 400;
return [msg, mail];
