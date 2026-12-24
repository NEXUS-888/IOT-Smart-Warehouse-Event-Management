"""Shared code of both simulators: simulated sensors and the test scenarios.

Sensor readings and badges are published over MQTT exactly like the ESP32 does.
Tasks and modes go through the Node-RED API. Every scenario waits for the engine's
own answer, so the result it returns is what the system decided and not a guess.
"""
import json
import os
import random
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Optional

BROKER = "broker.emqx.io"
PORT = 1883
API = os.environ.get("WAREHOUSE_API", "http://127.0.0.1:1880").rstrip("/")
API_KEY = os.environ.get("FLOW_API_KEY", "")

TOPIC_TEMPERATURE = "bkl/Sensor/Temperature"
TOPIC_HUMIDITY = "bkl/Sensor/Humidity"
TOPIC_SHELF = {"SHELF_1": "bkl/Sensor/US1", "SHELF_2": "bkl/Sensor/US2"}
TOPIC_BADGES = "bkl/BLE/scan"
TOPIC_LED = "bkl/LED"

# Demo badges registered in node-red/flows.json
BADGES = {"W-104": "AA:BB:CC:DD:EE:01", "W-105": "AA:BB:CC:DD:EE:02", "W-101": "AA:BB:CC:DD:EE:03"}
FULL_CM = 3.0
EMPTY_CM = 28.0
ROUND_SECONDS = 2


class EngineError(RuntimeError):
    """Node-RED refused a step or did not answer. The message can be shown to the user."""


@dataclass(frozen=True)
class Scenario:
    label: str
    result: str
    shelf: str
    assigned: Optional[str] = None
    arrives: Optional[str] = None
    mode: Optional[str] = None


SCENARIOS = {
    "authorized": Scenario("Authorized pick", "AUTHORIZED_PICK", "SHELF_1", assigned="W-104", arrives="W-104"),
    "mismatch": Scenario("Wrong worker", "TASK_PERSONNEL_MISMATCH", "SHELF_1", assigned="W-104", arrives="W-105"),
    "unplanned": Scenario("No task", "UNPLANNED_MOVEMENT", "SHELF_1", arrives="W-104"),
    "access": Scenario("No access", "UNAUTHORIZED_SHELF_ACCESS", "SHELF_2", arrives="W-105"),
    "nobody": Scenario("Nobody nearby", "POSSIBLE_UNAUTHORIZED_REMOVAL", "SHELF_2"),
    "lockdown": Scenario("During lockdown", "RESTRICTED_STOCK_MOVEMENT", "SHELF_2", mode="LOCKDOWN"),
}

# This order needs one wait for a badge to expire. The order above would need four.
PLAY_ALL = ["nobody", "lockdown", "unplanned", "authorized", "mismatch", "access"]


def http_request(method, path, body=None):
    headers = {"Content-Type": "application/json"}
    if API_KEY:
        headers["x-api-key"] = API_KEY
    data = json.dumps(body).encode() if body is not None else None
    try:
        with urllib.request.urlopen(urllib.request.Request(API + path, data, headers, method=method), timeout=5) as reply:
            return json.load(reply)
    except urllib.error.HTTPError as error:
        try:
            reason = json.load(error).get("error")
        except (ValueError, AttributeError):
            reason = None
        raise EngineError(reason or f"Node-RED answered with status {error.code}") from error
    except (OSError, ValueError) as error:
        raise EngineError(f"No answer from Node-RED at {API}. Start it with: npm start") from error


class Warehouse:
    """The simulated room. publish, request, sleep and clock can be replaced in tests."""

    def __init__(self, publish=None, request=http_request, sleep=time.sleep, clock=time.monotonic):
        self.temperature = (23.5, 24.5)
        self.humidity = (50.0, 54.0)
        self.distance = {"SHELF_1": FULL_CM, "SHELF_2": FULL_CM}
        self.enabled = {"temperature": True, "humidity": True, "SHELF_1": True, "SHELF_2": True, "badges": True}
        self.badge = None
        self.connected = False
        self.on_led = None
        self._client = None
        self._publish = publish or self._publish_mqtt
        self._request = request
        self._sleep = sleep
        self._clock = clock
        self._stopping = threading.Event()
        self._closed = threading.Event()

    # ------------------------------------------------------------ MQTT
    def connect(self, broker=BROKER, port=PORT):
        """Connects in the background and publishes a round of readings every two seconds."""
        import paho.mqtt.client as mqtt

        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"warehouse_sim_{random.getrandbits(32):08x}")

        def on_connect(_client, _userdata, _flags, reason, _properties):
            self.connected = not reason.is_failure
            if self.connected:
                client.subscribe(TOPIC_LED, qos=1)

        def on_disconnect(*_args):
            self.connected = False

        def on_message(_client, _userdata, message):
            if self.on_led:
                self.on_led(message.payload.decode("utf8", "replace"))

        client.on_connect, client.on_disconnect, client.on_message = on_connect, on_disconnect, on_message
        self._client = client
        client.connect_async(broker, port, 60)
        client.loop_start()
        threading.Thread(target=self._run, daemon=True).start()

    def close(self):
        self.stop()
        self._closed.set()
        if self._client:
            self._client.disconnect()
            self._client.loop_stop()

    def _run(self):
        while not self._closed.wait(ROUND_SECONDS):
            self.publish_round()

    def _publish_mqtt(self, topic, payload):
        if self.connected:
            self._client.publish(topic, payload, qos=1)

    def publish_round(self):
        """One round of sensor messages, as the ESP32 would send them."""
        if self.enabled["temperature"]:
            self._publish(TOPIC_TEMPERATURE, f"{random.uniform(*self.temperature):.1f}")
        if self.enabled["humidity"]:
            self._publish(TOPIC_HUMIDITY, f"{random.uniform(*self.humidity):.0f}")
        for shelf, topic in TOPIC_SHELF.items():
            if self.enabled[shelf]:
                self._publish(topic, f"{self.distance[shelf]:.2f}")
        if self.enabled["badges"]:
            self._publish_badge()

    def _publish_badge(self):
        devices = [{"mac": BADGES[self.badge], "name": "", "rssi": random.randint(-50, -42)}] if self.badge else []
        self._publish(TOPIC_BADGES, json.dumps({"devices": devices, "scanTime": 3}))

    def show_badge(self, worker):
        self.badge = worker
        self._publish_badge()

    def hide_badge(self):
        self.badge = None

    def set_distance(self, shelf, centimetres):
        self.distance[shelf] = float(centimetres)
        self._publish(TOPIC_SHELF[shelf], f"{float(centimetres):.2f}")

    def _stock(self, shelf, centimetres, quick):
        if quick:
            self.distance[shelf] = float(centimetres)
            self.action("simulate_distance", shelf=shelf, distance=centimetres)
        else:
            self.set_distance(shelf, centimetres)

    # ------------------------------------------------------------ Node-RED API
    def action(self, name, **fields):
        return self._request("POST", "/api/action", {"action": name, **fields})

    def dashboard(self):
        return self._request("GET", "/api/dashboard")

    # ------------------------------------------------------------ scenarios
    def stop(self):
        """Ends a running shift after the current pick."""
        self._stopping.set()

    def _until(self, check, seconds, problem):
        deadline = self._clock() + seconds
        while True:
            state = self.dashboard()
            if check(state):
                return state
            if self._clock() >= deadline:
                raise EngineError(problem)
            self._sleep(0.3)

    @staticmethod
    def _badges_near(state):
        active = {str(d["mac"]).upper() for d in state["detectedDevices"] if d["active"]}
        return {w["workerId"] for w in state["bleWhitelist"] if str(w["mac"]).upper() in active}

    def _shelf_reads(self, shelf, centimetres):
        key = shelf.lower().replace("_", "")

        def settled(state):
            reading = state["inventory"][key]
            return reading["distance"] is not None and abs(reading["distance"] - centimetres) < 0.5 and reading["settled"]

        return settled

    def _movement(self, scenario, say, quick=False):
        """Plays one movement. quick simulates shelf and badge through the API, which takes effect at once."""
        shelf = scenario.shelf
        before = self.dashboard()["operatingMode"]
        try:
            self.hide_badge()
            self.action("clear_pick", targetShelf=shelf)
            self._stock(shelf, FULL_CM, quick)
            others = lambda state: self._badges_near(state) - {scenario.arrives}
            if not quick or others(self.dashboard()):
                say("Waiting for earlier badges to expire (up to 15 s)")
                self._until(lambda state: not others(state), 20, "Another registered badge is still nearby.")
            # The engine counts added stock only after five steady seconds, because a hand looks the same
            self._until(self._shelf_reads(shelf, FULL_CM), 20, "The shelf reading did not reach Node-RED. Check the MQTT connection.")
            if scenario.mode:
                say(f"Switching to {scenario.mode.lower()} mode")
                self.action("set_mode", mode=scenario.mode)
            if scenario.assigned:
                say(f"Assigning {scenario.assigned}")
                self.action("assign_task", workerId=scenario.assigned, targetShelf=shelf, expectedCount=1)
            if quick:
                self.action("set_sim_presence", workerId=scenario.arrives)
            elif scenario.arrives:
                say(f"{scenario.arrives} walks up to the shelf")
                self.show_badge(scenario.arrives)
                self._until(lambda state: scenario.arrives in self._badges_near(state), 10, "The badge did not reach Node-RED. Check the MQTT connection.")
            say("Stock is taken")
            last = (self.dashboard()["lastDecision"] or {}).get("at")
            self._stock(shelf, EMPTY_CM, quick)
            if quick:
                self.action("set_sim_presence", workerId=scenario.arrives)  # the scan after the movement
            state = self._until(lambda s: s["lastDecision"] and s["lastDecision"]["at"] != last, 25, "The engine made no decision about the movement.")
            return state["lastDecision"]["result"]
        finally:
            self.hide_badge()
            self._stock(shelf, FULL_CM, quick)
            if quick:
                self.action("set_sim_presence", active=False)
            if scenario.mode:
                self.action("set_mode", mode=before)
            self.action("clear_pick", targetShelf=shelf)

    def play(self, name, say=lambda text: None):
        """Plays a scenario and returns the result the engine decided on."""
        return self._movement(SCENARIOS[name], say)

    def shift(self, picks, correct=0.94, on_progress=lambda done, total, result: None):
        """Plays many quick picks. The share of wrong workers is spread evenly. Returns counts per result."""
        self._stopping.clear()
        results, wrong_so_far = {}, 0
        workers = list(BADGES)
        for n in range(1, picks + 1):
            shelf = random.choice(list(TOPIC_SHELF))
            allowed = [w for w in workers if shelf == "SHELF_1" or w != "W-105"]  # W-105 may only use shelf 1
            assigned = random.choice(allowed)
            wrong = round(n * (1 - correct)) > wrong_so_far
            wrong_so_far += wrong
            arrives = random.choice([w for w in allowed if w != assigned]) if wrong else assigned
            result = self._movement(Scenario("Shift", "", shelf, assigned, arrives), lambda text: None, quick=True)
            results[result] = results.get(result, 0) + 1
            on_progress(n, picks, result)
            if self._stopping.is_set():
                break
        return results
