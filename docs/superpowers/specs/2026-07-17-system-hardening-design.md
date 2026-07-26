# Smart Warehouse System Hardening Design

## Goal

Harden the existing Node-RED, browser dashboard, Python simulator, and ESP32
warehouse monitoring system without changing its overall architecture.

## Scope

- Move ESP32 credentials out of tracked source into a local ignored header.
- Protect the HTTP API with a configurable API key and restricted CORS.
- Fix Node-RED message routing, zero-value handling, threshold validation, BLE
  presence reporting, and tamper-history field contracts.
- Make browser rendering safe for dynamic values and explicit about stale data.
- Make the Python simulator thread-safe and resilient to MQTT outages.
- Make ESP32 reconnect behavior non-blocking and keep telemetry processing alive.
- Add focused tests and validation scripts.

## Data Flow

The existing flow remains unchanged:

`ESP32/Python simulator -> MQTT -> Node-RED global state -> HTTP API -> browser dashboard`

Node-RED remains the source of operational truth. The generator remains the
source of truth for the deployed flow; `cla.json` is regenerated from it.

## Security

The Arduino sketch will include a checked-in `secrets.example.h` and include a
local `secrets.h` when present. `secrets.h` will be ignored. The MQTT broker
configuration will be moved to the same local secret configuration and the
application will fail clearly when required secrets are absent.

The HTTP API will require an API key supplied through Node-RED environment
configuration. The browser will send that key when configured. CORS will allow
only an explicit configured origin, with same-origin use supported by default.

## Reliability

Node-RED incident-handler output count and wires will match the returned
messages. API serialization will preserve valid zero values using null-aware
fallbacks. BLE API payloads will include detected devices and freshness.

The Python simulator will connect and reconnect from a worker-safe lifecycle,
while Tkinter values are sampled on the UI thread. ESP32 Wi-Fi and MQTT retries
will be scheduled with `millis()` rather than blocking loops.

## Frontend

Dynamic values will be escaped before insertion into HTML. Refreshes will use
an abortable request and will not overlap. Failed or stale responses will be
visibly marked. The active-worker panel will use detected devices and freshness,
not merely the registration whitelist.

## Verification

- JavaScript syntax checks for all project scripts.
- Python compilation check.
- Generated-flow duplicate/reference validation.
- Unit tests for percentage calculation, state classification, API shaping, and
  incident output contracts.
- Dependency audit where supported by the installed package manager.
