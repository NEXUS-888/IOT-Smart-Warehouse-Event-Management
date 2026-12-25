# IoT Smart Warehouse Event Management

[![CI](https://github.com/NEXUS-888/IOT-Smart-Warehouse-Event-Management/actions/workflows/ci.yml/badge.svg)](https://github.com/NEXUS-888/IOT-Smart-Warehouse-Event-Management/actions/workflows/ci.yml)
![Hardware](https://img.shields.io/badge/hardware-ESP32%20%C2%B7%20BLE%20%C2%B7%20Ultrasonic%20%C2%B7%20DHT11-0f766e)
![Stack](https://img.shields.io/badge/stack-MQTT%20%C2%B7%20Node--RED%20%C2%B7%20MCP-1d4ed8)
[![License: BSD-2-Clause](https://img.shields.io/badge/license-BSD--2--Clause-lightgrey.svg)](LICENSE)

An ESP32 warehouse monitor that decides whether a stock movement was legitimate, and shows why.

![Dashboard after stock was removed with no task and nobody nearby](docs/images/dashboard.png)

A shelf sensor only knows that something moved. This system combines the movement with the open tasks, the Bluetooth badges nearby and the operating mode. The same removal can then be a normal pick, a mistake or a possible theft.

## Watch it work

| Real shelf removal → live incident alert | Full prototype walkthrough (YouTube) |
|---|---|
| ![Box removed from monitored shelf triggers unauthorized removal alert](docs/images/shelf-to-alert.gif) | [![Demo video on YouTube](https://img.youtube.com/vi/flkTTnvgp90/maxresdefault.jpg)](https://youtu.be/flkTTnvgp90) |

The clip on the left shows a physical box removal captured from the shelf bay transitioning into a live critical alert; the YouTube video shows the full prototype walkthrough with the first version of the dashboard.

## Try it

You need [Node.js](https://nodejs.org) 22.9 or newer. The demo needs no hardware, broker or installation:

```sh
git clone https://github.com/NEXUS-888/IOT-Smart-Warehouse-Event-Management.git
cd IOT-Smart-Warehouse-Event-Management
npm run demo
```

Open <http://127.0.0.1:8080/?demo> and press a scenario button. The page simulates the sensors, but it runs the decision code of the real Node-RED flow.

## How it decides

The first matching rule wins.

| Mode | Task for the shelf | Badge nearby | Result | Severity |
|---|---|---|---|---|
| Lockdown | Any | Any | Restricted stock movement | Critical |
| Maintenance | Any | Any | Maintenance movement | Info |
| Normal | Any | Worker without access | Unauthorized shelf access | Critical |
| Normal | Yes, for fewer boxes | Assigned worker | Quantity mismatch | Warning |
| Normal | Yes | Assigned worker | Authorized pick | Info |
| Normal | Yes | Could not be checked | Unverified pick | Warning |
| Normal | Yes | Someone else, or nobody | Task personnel mismatch | Warning |
| Normal | No | Worker with access | Unplanned movement | Warning |
| Normal | No | Nobody, or not checked | Possible unauthorized removal | Critical |

A critical result turns the LED on the device red until someone resolves the incident.

Before a rule is chosen, the engine makes sure that the facts are complete:

- **The movement must be real.** Two readings have to agree, so a hand in front of the sensor is ignored.
- **A late badge is not a theft.** A Bluetooth scan takes 3 seconds, so someone can take a box before they are seen. When the badge that matters is missing, the engine waits for a scan that began after the movement, for 10 seconds at most. Both LEDs are on during that time.
- **Unknown is not the same as nobody.** When the badge scanner is offline, the result says that badges could not be checked.

Each rule and step is a short file in [`node-red/functions/`](node-red/functions/). Start with [`decision-engine.js`](node-red/functions/decision-engine.js).

## Architecture

![End-to-end system architecture: sensors, ESP32 edge node, MQTT broker, Node-RED decision engine, dashboard and alerts](docs/capstone/system-architecture.png)

```mermaid
flowchart LR
    subgraph Node["ESP32 node"]
        S["2 distance sensors<br>DHT11 climate sensor"]
        B["BLE badge scan"]
        L["Red and green LED"]
    end
    M(["Public MQTT broker<br>broker.emqx.io"])
    subgraph Engine["Node-RED"]
        V["Validate readings"] --> C["Detect movements"] --> E["Collect evidence"] --> D["Decide"] --> I["Incidents, tasks,<br>shift statistics"]
    end
    W["Web dashboard<br>and 3D view"]
    P["Python simulators"]
    A["MCP server for<br>AI assistants"]
    S --> M
    B --> M
    P --> M
    M --> V
    I -- "LED command" --> M --> L
    I <-- "HTTP API and<br>change signal" --> W
    I -- "Alert" --> X["E-mail"]
    M --> A
```

## What it does

- **Explains each decision.** The dashboard shows the movement, mode, task and badge behind the latest result.
- **Manages incidents.** Acknowledge, resolve and export them. Sensor and climate incidents close when the readings recover.
- **Watches the cold chain.** It shows the mean kinetic temperature and an estimated vaccine potency, and can take limits from FDA drug labels.
- **Sends alerts by e-mail.** Enter an address in the dashboard and confirm it with the code that is sent to it. [One-time sender setup](docs/reference.md#e-mail-alerts)
- **Tracks sensor health.** A sensor that stops reporting opens an incident. When the whole board goes silent, that is one incident.
- **Gets its Wi-Fi from a phone.** The board opens its own password-protected Wi-Fi with a setup page. No network name or password is in the code.
- **Shows the shelves in 3D.** Stock height, sensor beams, workers and the status light follow the live data.
- **Answers questions.** The assistant uses built-in rules, or a language model through your own OpenRouter key. A model can only propose an action, and you confirm it.

![3D view of the shelves with a worker nearby](docs/images/3d-view.png)

## Run the full system

```sh
npm install
npm start
```

| Address | Page |
|---|---|
| <http://127.0.0.1:1880/app/> | Dashboard |
| <http://127.0.0.1:1880/ui/> | Node-RED dashboard |
| <http://127.0.0.1:1880/> | Flow editor |

Then connect a source of readings:

- **Real hardware:** follow [docs/hardware.md](docs/hardware.md).
- **Simulator:** needs Python 3.10 or newer.

  ```sh
  pip install -r simulators/requirements.txt
  python simulators/gui_simulator.py
  ```

  `cli_simulator.py` does the same in a terminal.

If Node-RED already runs on your computer, `npm run deploy` sends the flow to it and saves the old flow first.

## Hardware

![Prototype with ESP32, distance sensors, climate sensor and LEDs](docs/images/hardware-prototype.png)

![Pinout and circuit schematic for the Bharat Pi ESP32 node, dual ultrasonic sensors, DHT11, and status LEDs](docs/images/circuit-schematic.png)

[Parts, wiring and flashing](docs/hardware.md)

## Tests

```sh
npm test
pip install -r mcp-server/requirements.txt
npm run test:python
```

More than 200 tests cover the decision rules, API, dashboard logic, Wi-Fi settings, simulators and MCP server. The engine tests run the function nodes inside `node-red/flows.json`, so they test the code that is deployed. GitHub Actions also compiles the firmware.

In a test with real Node-RED and a local broker, the LED command followed the reading that confirmed a movement within 30 ms (10 removals during lockdown). The public broker adds the internet round trip.

## Folders

| Folder | Content |
|---|---|
| `firmware/` | ESP32 sketch |
| `node-red/` | Flow, settings, and the code of the flow as files in `functions/` |
| `dashboard/` | Web dashboard and 3D view, in plain JavaScript |
| `simulators/` | Python stand-ins for the hardware |
| `mcp-server/` | Read-only access for AI assistants |
| `scripts/` | Demo server, deployment, and the tool that keeps the flow and `functions/` equal |
| `tests/` | JavaScript, Python and C++ tests |
| `docs/` | [Hardware](docs/hardware.md), [API and MQTT reference](docs/reference.md), [example procedures](docs/pharma_warehouse_sop.md), [design rules](docs/DESIGN.md) |

## Limits

- The MQTT broker is public. Anyone can read or send messages on these topics, so do not use real data. Because the topics are shared, two running copies also see each other.
- One Bluetooth scanner covers both shelves. It knows who is in the room, not who stands at which shelf.
- The potency estimate is accelerated for the demo. The drug names, workers and procedures are examples.
- This is a student prototype, not a validated security or compliance system.

## About

Internship and capstone project at Don Bosco Institute of Technology, Bengaluru, with Samsung Innovation Campus, 2025–2026.

[BSD 2-Clause License](LICENSE)
