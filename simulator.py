# ============================================================
# IOT WAREHOUSE SIMULATOR (Python)
# ============================================================
# Periodically publishes simulated sensor telemetry to the MQTT broker
# under the exact topics expected by the Node-RED flow.
#
# Requirements:
#   pip install paho-mqtt
#
# Run:
#   python simulator.py
# ============================================================

import time
import random
import json
import sys
import threading

try:
    import paho.mqtt.client as mqtt
except ImportError:
    print("❌ Error: paho-mqtt library is not installed.")
    print("Please run: pip install paho-mqtt")
    sys.exit(1)

# MQTT Configuration
BROKER = "broker.emqx.io"
PORT = 1883
CLIENT_ID = f"bkl_warehouse_sim_{random.randint(1000, 9999)}"

# Telemetry topics
TOPIC_TEMP = "bkl/Sensor/Temperature"
TOPIC_HUM = "bkl/Sensor/Humidity"
TOPIC_S1 = "bkl/Sensor/US1"
TOPIC_S2 = "bkl/Sensor/US2"
TOPIC_BLE = "bkl/BLE/scan"

# Simulator State
state = {
    "temperature": 24.5,
    "humidity": 55,
    "shelf1": 3.0,  # 3cm = FULL
    "shelf2": 3.0,  # 3cm = FULL
    "bleActive": True,
    "isTempAnomalous": False,
    "isS1Tampered": False,
    "tempOffline": False,
    "pickSessionActive": False,
    "virtualLED": "GREEN (SAFE)" # Tracks current LED state received from Node-RED
}

def on_connect(client, userdata, flags, rc):
    if rc == 0:
        print("✅ Connected to MQTT Broker!")
        # Subscribe to the LED topic from Node-RED
        client.subscribe("bkl/LED")
        print_menu()
    else:
        print(f"❌ Connection failed with code {rc}")

def on_message(client, userdata, msg):
    global state
    if msg.topic == "bkl/LED":
        payload = msg.payload.decode("utf-8")
        if payload in ["on1", "on4"]:
            state["virtualLED"] = "🔴 RED ALERT (CRITICAL)"
            print(f"\n💡 [LED ACTUATOR]: RED ALARM TURNED ON (Incident Active!)")
        elif payload == "on2":
            state["virtualLED"] = "🟢 GREEN (NORMAL)"
            print(f"\n💡 [LED ACTUATOR]: NORMAL GREEN LIGHT ON (System Secure)")
        elif payload in ["off1", "off4"]:
            print(f"\n💡 [LED ACTUATOR]: RED ALARM TURNED OFF")
        elif payload == "off2":
            print(f"\n💡 [LED ACTUATOR]: NORMAL GREEN LIGHT OFF")

try:
    # Supports paho-mqtt v2.0+ Callback API
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION1, CLIENT_ID)
except AttributeError:
    # Supports paho-mqtt v1.x
    client = mqtt.Client(CLIENT_ID)

client.on_connect = on_connect
client.on_message = on_message

print(f"Connecting to MQTT Broker: {BROKER}:{PORT}...")
try:
    client.connect(BROKER, PORT, 60)
except Exception as e:
    print(f"❌ Connection error: {e}")
    sys.exit(1)

# Start network loop in background thread
client.loop_start()

def print_menu():
    print("\n======================================================")
    print("            PHARMA VAULT TELEMETRY SIMULATOR")
    print("======================================================")
    print(f" VIRTUAL LED STATUS: {state['virtualLED']}")
    print("------------------------------------------------------")
    print("Commands:")
    print(" [t] - Toggle High Temp Anomaly (>32.5°C)")
    print(" [u] - Trigger Unauthorized Removal from Vaccine Storage (Tamper)")
    print(" [p] - Trigger Authorized Pick Session on Vaccine Storage")
    print(" [o] - Toggle Temp Sensor Offline/Online")
    print(" [r] - Reset all sensors to Normal State")
    print(" [h] - Print menu help")
    print(" [q] - Quit Simulator")
    print("======================================================")

def simulate_pick():
    global state
    print("\n🔑 Initiating Authorized Pick on Vaccine Storage...")
    state["pickSessionActive"] = True
    state["shelf1"] = 28.0
    time.sleep(6.0)
    state["pickSessionActive"] = False
    print("✔️ Authorized Pick finished.")

def handle_input():
    global state
    while True:
        try:
            cmd = input().strip().lower()
            if cmd == 't':
                state["isTempAnomalous"] = not state["isTempAnomalous"]
                status = "ENABLED (33.4°C)" if state["isTempAnomalous"] else "DISABLED (24.5°C)"
                print(f"\n🔥 High Temp Anomaly: {status}")
            elif cmd == 'u':
                state["isS1Tampered"] = True
                state["shelf1"] = 28.0  # moves to 28cm (LOW/EMPTY)
                print("\n🚨 Unauthorized Stock Removal triggered on Vaccine Storage!")
            elif cmd == 'p':
                # Run pick in separate thread to not block input
                t = threading.Thread(target=simulate_pick)
                t.daemon = True
                t.start()
            elif cmd == 'o':
                state["tempOffline"] = not state["tempOffline"]
                status = "OFFLINE (Stopped publishing)" if state["tempOffline"] else "ONLINE"
                print(f"\n📶 Temp Sensor Status: {status}")
            elif cmd == 'r':
                state = {
                    "temperature": 24.5,
                    "humidity": 55,
                    "shelf1": 3.0,
                    "shelf2": 3.0,
                    "bleActive": True,
                    "isTempAnomalous": False,
                    "isS1Tampered": False,
                    "tempOffline": False,
                    "pickSessionActive": False,
                    "virtualLED": "GREEN (SAFE)"
                }
                print("\n🔄 All sensor values reset to Normal.")
            elif cmd == 'h':
                print_menu()
            elif cmd == 'q':
                print("\nExiting simulator.")
                client.loop_stop()
                sys.exit(0)
        except (KeyboardInterrupt, SystemExit):
            client.loop_stop()
            sys.exit(0)

# Start key listener thread
input_thread = threading.Thread(target=handle_input)
input_thread.daemon = True
input_thread.start()

# Main Telemetry loop
try:
    while True:
        # 1. Temperature
        if not state["tempOffline"]:
            base = 33.2 if state["isTempAnomalous"] else 24.5
            temp = base + (random.random() - 0.5) * 0.4
            client.publish(TOPIC_TEMP, f"{temp:.1f}", qos=1)

        # 2. Humidity
        hum = state["humidity"] + (random.random() - 0.5) * 1.0
        client.publish(TOPIC_HUM, f"{int(hum)}", qos=1)

        # 3. Shelf 1 Distance
        s1Dist = state["shelf1"]
        if not state["isS1Tampered"] and not state["pickSessionActive"]:
            s1Dist = 3.0 + (random.random() - 0.5) * 0.2
        client.publish(TOPIC_S1, f"{s1Dist:.2f}", qos=1)

        # 4. Shelf 2 Distance
        s2Dist = state["shelf2"] + (random.random() - 0.5) * 0.2
        client.publish(TOPIC_S2, f"{s2Dist:.2f}", qos=1)

        # 5. BLE Scanner
        if state["bleActive"]:
            scanPayload = {
                "devices": [
                    { "mac": "AA:BB:CC:DD:EE:FF", "name": "Vishal-Phone", "rssi": -42 - random.randint(0, 5) }
                ],
                "scanTime": 3
            }
            if random.random() > 0.6:
                scanPayload["devices"].append({
                    "mac": "11:22:33:44:55:66",
                    "name": "Guest-Beac",
                    "rssi": -78 - random.randint(0, 10)
                })
            client.publish(TOPIC_BLE, json.dumps(scanPayload), qos=1)

        sys.stdout.write('.')
        sys.stdout.flush()
        time.sleep(3)

except (KeyboardInterrupt, SystemExit):
    print("\nExiting simulator.")
    client.loop_stop()
    sys.exit(0)
