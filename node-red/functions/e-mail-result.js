// E-mail Result: remembers whether the last e-mail left, so that the dashboard can explain a problem.
// Input: the e-mail node's "complete" node, or its "catch" node with msg.error
const text = msg.error ? String(msg.error.message || msg.error) : "";
const kind = (msg.mail || {}).kind || "alert";
const reason = !text ? null
    : /missing credentials|no e-?mail (userid|password)/i.test(text) ? "NO_ACCOUNT"
    : /\b53[45]\b|invalid login|not accepted|authentication/i.test(text) ? "LOGIN_REFUSED"
    : /ENOTFOUND|ECONN|ETIMEDOUT|EDNS|timeout|certificate/i.test(text) ? "NO_CONNECTION" : "OTHER";
global.set("alertDelivery", {
    state: text ? "FAILED" : "SENT", kind: kind, at: Date.now(), reason: reason,
    error: text ? text.replace(/[^\s<>]+@[^\s<>]+/g, "(address)").slice(0, 200) : null
});
// Nothing was delivered, so the pause between two e-mails is not needed
if (text && kind === "code") global.set("alertCodeSentAt", 0);
if (text && kind === "test") global.set("alertTestSentAt", 0);
if (text && kind === "alert") global.set("alertSentAt", {});
node.status(text ? { fill: "red", shape: "ring", text: reason } : { fill: "green", shape: "dot", text: "sent" });
return { topic: "health" }; // lets the Change Notifier look for changes
