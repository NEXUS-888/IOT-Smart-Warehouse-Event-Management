# Reference

## MQTT topics

Broker: `broker.emqx.io`, port 1883 (public, no account).

| Topic | Direction | Payload |
|---|---|---|
| `bkl/Sensor/Temperature` | node to engine | Degrees Celsius, every 5 s |
| `bkl/Sensor/Humidity` | node to engine | Percent, every 5 s |
| `bkl/Sensor/US1`, `bkl/Sensor/US2` | node to engine | Distance to stock in cm, every 1 s |
| `bkl/BLE/scan` | node to engine | `{"devices":[{"mac":"AA:BB:CC:DD:EE:01","name":"","rssi":-48}],"scanTime":3}` |
| `bkl/LED` | engine to node | `on1` red, `on2` green, `check` both (retained). Repeated every 10 s, because anyone can write to this topic. |

## HTTP API

Served by Node-RED on port 1880.

| Request | Returns |
|---|---|
| `GET /api/dashboard` | Everything the dashboard shows |
| `GET /api/incidents` | Incidents |
| `GET /api/events` | Event log |
| `POST /api/action` | Runs an action: 200 with `message`, or 400 with `error` |

`ws://127.0.0.1:1880/ws/changes` sends a number whenever a decision, incident, task or setting changes. It contains no data. The dashboard uses it to load the new state at once.

Browsers may call the API from the dashboard itself, from pages on the same computer and from `FLOW_ALLOWED_ORIGIN`. Other websites get 403. So does a request under an internet host name that is not the one in `FLOW_ALLOWED_ORIGIN`, for example through a tunnel. Use `localhost`, the IP address or the name of the computer in your network.

```sh
curl -X POST http://127.0.0.1:1880/api/action \
  -H "Content-Type: application/json" \
  -d '{"action":"assign_task","workerId":"W-104","targetShelf":"SHELF_1","expectedCount":1}'
```

| Action | Fields |
|---|---|
| `assign_task` | `workerId` (or `AUTO`), `targetShelf` (`SHELF_1`, `SHELF_2`, `ALL`), `expectedCount` |
| `clear_pick` | Optional filters: `taskId`, `workerId`, `targetShelf` |
| `set_mode` | `mode`: `NORMAL`, `MAINTENANCE`, `LOCKDOWN` |
| `acknowledge_incident`, `resolve_incident` | `incidentId` |
| `register_worker` | `mac`, `workerId`, `name`, `allowedShelves` |
| `toggle_shelf_access` | `workerId`, `shelf` |
| `remove_worker` | `workerId` |
| `calibrate` | `topic`: `s1_full`, `s1_empty`, `s2_full`, `s2_empty` store the current reading. `twarn`, `tcrit`, `hwarn`, `hcrit` take a `value`. |
| `set_boxes` | `shelf`, `boxes` on a full shelf (0 to 50, 0 = quantities are not checked) |
| `add_alert_email` | `email`. Sends a code to it. |
| `confirm_alert_email` | `code` |
| `cancel_alert_email`, `test_alert_email` | none |
| `remove_alert_email` | `id` from `alertEmail.recipients` |
| `set_sim_presence` | `workerId`, or `active: false` |
| `simulate_distance` | `shelf`, `distance` |
| `start_new_batch`, `reset_analytics` | none |

## Timing and limits

| Rule | Value |
|---|---|
| Smallest change that counts as a movement | 5 cm |
| Removal is believed | after 2 equal readings |
| Added stock is believed | after 5 s, because a hand does not stay |
| A badge counts as nearby after its last signal | 15 s |
| Longest wait for a badge scan after a movement | 10 s |
| Critical climate before an incident opens | 20 s |
| A climate level ends below its limit by | 0.5 °C / 2 % |
| Offline: whole board / shelf / climate / badge scanner | 10 s / 10 s / 15 s / 30 s |
| Pause between two e-mails about the same problem | 60 s |
| Temperature warning / critical | 30 °C / 32 °C |
| Humidity warning / critical | 70 % / 80 % |

## Settings

Environment variables read by `npm start`:

| Variable | Meaning |
|---|---|
| `PORT`, `HOST` | Default `1880` and `127.0.0.1`. Use `HOST=0.0.0.0` to reach it from other devices. |
| `FLOW_API_KEY` | Requires this key in the `x-api-key` header of every API request |
| `FLOW_ALLOWED_ORIGIN` | One more website that may call the API from a browser, for example `https://example.com` |

Set `FLOW_API_KEY` before you use `HOST=0.0.0.0`. The key protects the API, not the flow editor, so also protect the editor with [adminAuth](https://nodered.org/docs/user-guide/runtime/securing-node-red).

`npm start` keeps incidents, tasks, workers, limits, calibration and alert addresses in `node-red/.runtime/`, so they survive a restart. Git ignores that folder.

## E-mail alerts

Receivers are set in the dashboard under **E-mail alerts**. An address gets alerts only after the 6-digit code that was sent to it has been entered. A code is valid for 10 minutes and 5 tries. Up to 5 addresses are possible, and the API shows them masked.

Node-RED needs an account to send from. Enter it once:

1. Open the flow editor and the tab **05 - Web API & Alerts**.
2. Double-click **Send e-mail**. Enter the user ID and password. The server is preset to Gmail, which needs an [app password](https://support.google.com/accounts/answer/185833), not your normal one.
3. Press **Done** and **Deploy**.

Node-RED stores the account encrypted in `node-red/flows_cred.json`. Git ignores that file.

## Change the flow

Node-RED keeps the code of all function nodes inside `flows.json`. `node-red/functions/` holds the same code as normal files.

| After a change in | Run |
|---|---|
| the flow editor | `npm run flow:read` |
| a file in `functions/` | `npm run flow:write`, then restart Node-RED or `npm run deploy` |

A test fails when the two differ.

## MCP server

`mcp-server/mcp_server.py` gives an AI assistant read access to the live messages and the [procedures](pharma_warehouse_sop.md). It cannot change anything.

```sh
pip install -r mcp-server/requirements.txt
```

```json
{
  "mcpServers": {
    "pharma-vault": { "command": "python", "args": ["/path/to/mcp-server/mcp_server.py"] }
  }
}
```
