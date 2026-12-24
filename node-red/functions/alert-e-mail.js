// Alert E-mail
// Writes the e-mail for a new critical incident. It goes to the addresses that were confirmed in the
// dashboard, at most once a minute for the same problem.
const incident = msg.payload;
if (msg.topic !== "incident" || !incident || incident.severity !== "CRITICAL") return null;
const recipients = global.get("alertRecipients") || [];
if (!recipients.length) {
    node.status({ fill: "grey", shape: "ring", text: "No confirmed address: e-mail off" });
    return null;
}
const now = Date.now();
const sent = global.get("alertSentAt") || {};
const problem = incident.type + ":" + incident.source;
if (now - (sent[problem] || 0) < 60000) return null;
sent[problem] = now;
global.set("alertSentAt", sent);

const title = incident.type.charAt(0) + incident.type.slice(1).toLowerCase().replace(/_/g, " ");
global.set("alertDelivery", { state: "SENDING", kind: "alert", at: now });
return {
    mail: { kind: "alert" },
    to: recipients.map((r) => r.address).join(", "),
    topic: "Warehouse alert: " + title,
    payload: [
        title, "",
        incident.details, "",
        "What to do: " + incident.recommendation, "",
        "Incident: " + incident.id,
        "Evidence score: " + incident.evidenceScore + "/100",
        "Time: " + new Date(now).toLocaleString()
    ].join("\n")
};
