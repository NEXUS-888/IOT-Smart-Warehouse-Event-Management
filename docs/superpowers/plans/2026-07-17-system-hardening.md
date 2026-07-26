# Smart Warehouse System Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the warehouse monitoring system and fix the identified correctness, security, reliability, and data-contract defects.

**Architecture:** Keep Node-RED as the state and correlation engine. Keep `generate_flow.js` as the flow source of truth and regenerate `cla.json`. The browser consumes the Node-RED HTTP API; the simulator and ESP32 remain MQTT producers.

**Tech Stack:** Node.js, Node-RED flow JSON, vanilla HTML/CSS/JavaScript, Python Tkinter + Paho MQTT, ESP32 Arduino C++, MQTT.

## Global Constraints

- Do not touch vendored skills, `node_modules`, or historical `Versions/*.json` snapshots.
- Move ESP32 credentials to a local ignored `secrets.h` with a checked-in `secrets.example.h` template.
- Protect the HTTP API with a configurable API key and restricted CORS.
- Preserve valid zero values using null-aware fallback logic.
- Dynamic browser values must not be inserted as raw untrusted HTML.
- `generate_flow.js` is the source of truth for `cla.json`.
- Run syntax, compilation, generated-flow validation, tests, and dependency audit before completion.

---

### Task 1: Add Secret Configuration and Project Tooling

**Files:**
- Create: `secrets.example.h`
- Create: `secrets.h` locally only, never committed
- Modify: `.gitignore`
- Modify: `aurdino_code.ino:19-47`
- Modify: `package.json`
- Create: `tests/warehouse.test.js`

**Interfaces:**
- `secrets.example.h` defines `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_HOST`, `MQTT_PORT`, `MQTT_USER`, and `MQTT_PASSWORD`.
- Node tests use Node's built-in `node:test` runner and require no new dependency.

- [ ] Add `secrets.example.h` containing empty placeholder values and comments explaining that the file is copied to `secrets.h` locally.
- [ ] Add `secrets.h` and `.env` patterns to `.gitignore` without modifying unrelated ignore rules.
- [ ] Replace the hardcoded Arduino values with `#include "secrets.h"` and the named macros.
- [ ] Add package scripts: `test`, `check:js`, and `check:python`.
- [ ] Add initial pure helper tests for inventory percentage and state classification.
- [ ] Run `npm test` and verify the initial tests pass.

### Task 2: Fix Node-RED Flow Contracts and API Payloads

**Files:**
- Modify: `generate_flow.js:1270-1302`
- Modify: `generate_flow.js:1652-1718`
- Modify: `generate_flow.js:1720-1743`
- Modify: `generate_flow.js:1872-1969`
- Modify: `generate_flow.js:1971-2025`
- Regenerate: `cla.json`
- Modify: `tests/warehouse.test.js`

**Interfaces:**
- The incident handler returns four output messages and has four configured wires: active queue, incident management, LED refresh, and health recalculation.
- Dashboard API response includes `detectedDevices` and `bleWhitelist`.
- Tamper records expose `time`, `shelf`, `previous`, `current`, `status`, `severity`, and `confidence` consistently.

- [ ] Add tests asserting the incident handler contract has four outputs and that zero shelf percentages remain zero.
- [ ] Change the incident handler node to `outputs: 4` and wire outputs 2 and 3 to the LED controller and T3 event link respectively.
- [ ] Return exactly four messages from the incident handler in the same order as its wires.
- [ ] Replace `||` fallbacks for numeric API fields with explicit null-aware checks.
- [ ] Add detected BLE devices to the dashboard response and calculate an `active` flag from freshness.
- [ ] Rename or populate tamper fields so the browser's displayed columns match the payload.
- [ ] Validate threshold inputs as finite numbers, enforce warning < critical, and reject invalid configuration messages.
- [ ] Regenerate `cla.json` by running `node generate_flow.js`.
- [ ] Run the generator validation and `npm test`.

### Task 3: Secure and Harden the HTTP API

**Files:**
- Modify: `generate_flow.js:1876-1969`
- Modify: `website/app.js:1-28`
- Modify: `website/index.html:11-37`
- Modify: `tests/warehouse.test.js`

**Interfaces:**
- API key is read by Node-RED from `FLOW_API_KEY`.
- Allowed browser origin is read from `FLOW_ALLOWED_ORIGIN`; same-origin requests remain supported.
- Browser configuration uses `window.WAREHOUSE_API_BASE` and `window.WAREHOUSE_API_KEY` when present.

- [ ] Add an API-key guard function to each API route that returns HTTP 401 for a missing or invalid `x-api-key` header when `FLOW_API_KEY` is configured.
- [ ] Set CORS to the configured origin instead of `*`, and add `Vary: Origin`.
- [ ] Add an OPTIONS route or equivalent preflight handling for the API paths.
- [ ] Update the browser to use same-origin API requests by default and send the configured API key.
- [ ] Add a clear API error state instead of silently showing a healthy dashboard when unauthorized.
- [ ] Test the API response shaping and authentication helper behavior.

### Task 4: Make Browser Rendering Safe and Accurate

**Files:**
- Modify: `website/app.js:1-469`
- Modify: `website/index.html:35-37,219-241`
- Modify: `website/style.css:18-46,539-625`

**Interfaces:**
- Add `escapeHTML(value)` for values inserted into template strings.
- Add `safeTimestamp(value)` and `formatRelativeTime(value)` handling numeric and ISO timestamps.
- Add `isStale(timestamp)` and a visible stale-data state.

- [ ] Add a fetch `AbortController` and prevent overlapping refreshes.
- [ ] Escape every server-controlled value used inside `innerHTML` templates.
- [ ] Handle invalid timestamps without displaying `NaN` or `Invalid Date`.
- [ ] Mark the dashboard stale after a configurable timeout and clear the stale state after a successful response.
- [ ] Render detected BLE devices, showing registered identity and active/freshness status.
- [ ] Align tamper table headings with the backend fields.
- [ ] Add mobile header wrapping and define the missing `--radius-sm` token.
- [ ] Honor `prefers-reduced-motion` for card hover and alert animations.

### Task 5: Fix Python Simulator and ESP32 Runtime Reliability

**Files:**
- Modify: `pharma_simulator_gui.py:29-108,184-204`
- Modify: `aurdino_code.ino:98-180,497-575`

**Interfaces:**
- Python simulator uses a thread-safe immutable settings snapshot supplied by the UI thread.
- ESP32 uses timed reconnect attempts based on `millis()` and does not block the main loop indefinitely.

- [ ] Move Python MQTT connection setup into a guarded startup function with reconnect callbacks and exponential/backoff delay.
- [ ] Replace background Tkinter reads with `root.after()`-updated settings protected by a lock or immutable snapshot.
- [ ] Validate min/max ranges before publishing telemetry and report invalid input in the GUI.
- [ ] Stop simulator MQTT publishing cleanly on window close.
- [ ] Replace ESP32 `while (!client.connected())` with a timed single-attempt reconnect function.
- [ ] Add Wi-Fi retry timing so `setup_wifi()` does not block the sensor loop indefinitely.
- [ ] Keep `client.loop()`, sensor publishing, BLE scanning, and status reporting scheduled independently.
- [ ] Ignore MQTT callback messages from unexpected topics.
- [ ] Document that `secrets.h` must exist before compiling the Arduino sketch.

### Task 6: Add Validation and Cleanup Checks

**Files:**
- Modify: `package.json`
- Modify: `tests/warehouse.test.js`
- Create: `scripts/check-project.ps1` if PowerShell validation is needed

- [ ] Add tests for temperature/humidity threshold classification, BLE freshness, tamper payload shape, and incident output count.
- [ ] Run `node --check website/app.js`, `node --check deploy.js`, and `node --check generate_flow.js`.
- [ ] Run `python -m py_compile pharma_simulator_gui.py`.
- [ ] Run `node generate_flow.js` and verify duplicate/reference validation passes.
- [ ] Run `npm test` and `npm audit --omit=dev`.
- [ ] Confirm no plaintext credentials remain in tracked project source except the example template.
- [ ] Confirm generated `cla.json` is valid JSON and matches the generator output.
- [ ] Report any hardware-only checks that cannot run without an ESP32, Node-RED instance, or MQTT broker.
