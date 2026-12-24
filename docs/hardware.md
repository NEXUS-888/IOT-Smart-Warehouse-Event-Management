# Hardware

![Prototype with numbered parts](images/hardware-prototype.png)

## Parts

| Part | Use |
|---|---|
| Bharat Pi (ESP32) | Reads the sensors, scans for badges, drives the LEDs |
| 2 × HC-SR04 | Distance to the stock on each shelf |
| DHT11 | Temperature and humidity |
| Red and green LED, 2 × 220 Ω | Status light |
| BLE tags or phones | Worker badges |

## Wiring

| Signal | GPIO |
|---|---|
| DHT11 data | 32 |
| Shelf 1 trigger / echo | 18 / 33 |
| Shelf 2 trigger / echo | 23 / 19 |
| Red LED | 26 |
| Green LED | 27 |

The [schematic](images/circuit-schematic.png) shows the full wiring.

> **Protect the echo pins.** An HC-SR04 on 5 V answers with 5 V, but ESP32 inputs are rated for 3.3 V. Put a divider in each echo line: 1 kΩ from echo to the GPIO, and 2 kΩ from the GPIO to ground. The prototype was built without one.

## Flash the firmware

1. Copy `firmware/smart_warehouse_node/secrets.example.h` to `secrets.h` in the same folder and enter your Wi-Fi details. Git ignores that file.
2. Install the ESP32 core (3.3.11) and these libraries: PubSubClient 2.8, ArduinoJson 7, DHT sensor library, Adafruit Unified Sensor.
3. In the Arduino IDE choose **ESP32 Dev Module** and **Partition Scheme > Huge APP**. Wi-Fi and BLE together do not fit the default partition.
4. Upload.

With the Arduino CLI, the board and partition come from `sketch.yaml`:

```sh
arduino-cli compile firmware/smart_warehouse_node
arduino-cli upload -p COM5 firmware/smart_warehouse_node
```

## Calibrate the shelves

Open **Calibrate** in the dashboard. Fill a shelf and store the reading as full, then empty it and store it as empty. The defaults are 5 cm and 30 cm.

## Badges

Any BLE device with a fixed address works. It appears under **Unregistered devices nearby**, where it can be registered. Phones often change their Bluetooth address for privacy, so a tag is more reliable.
