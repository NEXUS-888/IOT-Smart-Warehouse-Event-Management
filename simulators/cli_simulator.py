"""Terminal simulator: stands in for the ESP32 when no hardware is connected.

    pip install -r simulators/requirements.txt
    python simulators/cli_simulator.py

Readings go to the public MQTT broker. The scenarios also need Node-RED (npm start).
"""
import sys

from warehouse import BROKER, SCENARIOS, EngineError, Warehouse

KEYS = {"p": "authorized", "m": "mismatch", "n": "unplanned", "a": "access", "u": "nobody", "l": "lockdown"}


def menu():
    lines = ["", "Scenarios"]
    lines += [f"  {key}  {SCENARIOS[name].label}" for key, name in KEYS.items()]
    lines += ["Sensors", "  t  Cooling failure on or off", "  o  Temperature sensor off or on", "  r  Reset the readings", "", "  h  Help    q  Quit", ""]
    print("\n".join(lines))


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sim = Warehouse()
    normal = sim.temperature
    led = {"last": None}

    def on_led(command):
        light = {"on1": "red", "on4": "red", "on2": "green", "on3": "green", "check": "both, checking badges"}.get(command)
        if light and light != led["last"]:
            led["last"] = light
            print(f"  Status LED: {light}")

    sim.on_led = on_led
    sim.connect()
    print(f"Publishing simulated readings to {BROKER} every 2 s.")
    menu()
    try:
        while True:
            key = input("> ").strip().lower()
            if key in KEYS:
                name = KEYS[key]
                print(SCENARIOS[name].label)
                try:
                    result = sim.play(name, say=lambda text: print(f"  {text}"))
                    print(f"  Engine decision: {result.replace('_', ' ').capitalize()}")
                except EngineError as error:
                    print(f"  Stopped: {error}")
            elif key == "t":
                failing = sim.temperature == normal
                sim.temperature = (33.0, 34.0) if failing else normal
                print("Cooling failure started. An incident opens after 20 s." if failing else "Cooling works again.")
            elif key == "o":
                sim.enabled["temperature"] = not sim.enabled["temperature"]
                print("Temperature sensor on." if sim.enabled["temperature"] else "Temperature sensor off. It counts as offline after 15 s.")
            elif key == "r":
                sim.temperature = normal
                sim.enabled["temperature"] = True
                sim.hide_badge()
                for shelf in sim.distance:
                    sim.set_distance(shelf, 3)
                print("Readings are back to normal.")
            elif key == "q":
                break
            elif key:
                menu()
    except (KeyboardInterrupt, EOFError):
        pass
    finally:
        sim.close()


if __name__ == "__main__":
    main()
