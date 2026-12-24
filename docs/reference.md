# Reference

## MQTT topics

Broker: `broker.emqx.io`, port 1883 (public, no account).

| Topic | Direction | Payload |
|---|---|---|
| `bkl/Sensor/Temperature` | node to engine | Degrees Celsius, every 5 s |
| `bkl/Sensor/Humidity` | node to engine | Percent, every 5 s |
| `bkl/Sensor/US1`, `bkl/Sensor/US2` | node to engine | Distance to stock in cm, every 2 s |
| `bkl/BLE/scan` | node to engine | `{"devices":[{"mac":"AA:BB:CC:DD:EE:01","name":"","rssi":-48}],"scanTime":3}` |
| `bkl/LED` | engine to node | `on1` red, `on2` green (retained) |

## HTTP API

Served by Node-RED on port 1880.

| Request | Returns |
|---|---|
| `GET /api/dashboard` | Everything the dashboard shows |
| `GET /api/incidents` | Incidents |
| `GET /api/events` | Event log |
| `POST /api/action` | Runs an action: 200 with `message`, or 400 with `error` |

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
| `set_sim_presence` | `workerId`, or `active: false` |
| `simulate_distance` | `shelf`, `distance` |
| `start_new_batch`, `reset_analytics` | none |

## Timing and limits

| Rule | Value |
|---|---|
| Smallest change that counts as a movement | 5 cm |
| A badge counts as nearby after its last signal | 15 s |
| Critical climate before an incident opens | 20 s |
| Offline: shelf / climate / badge scanner | 10 s / 15 s / 30 s |
| Temperature warning / critical | 30 °C / 32 °C |
| Humidity warning / critical | 70 % / 80 % |

## Settings

Environment variables read by `npm start`:

| Variable | Meaning |
|---|---|
| `PORT`, `HOST` | Default `1880` and `127.0.0.1`. Use `HOST=0.0.0.0` to reach it from other devices. |
| `FLOW_API_KEY` | Requires this key in the `x-api-key` header of every API request |
| `FLOW_ALLOWED_ORIGIN` | The only website that may call the API from a browser. Default: any. |
| `ALERT_EMAIL_TO` | Receiver of e-mails about critical incidents. Also enter the sender's account in the e-mail node. |

Set `FLOW_API_KEY` before you use `HOST=0.0.0.0`. The key protects the API, not the flow editor, so also protect the editor with [adminAuth](https://nodered.org/docs/user-guide/runtime/securing-node-red).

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
