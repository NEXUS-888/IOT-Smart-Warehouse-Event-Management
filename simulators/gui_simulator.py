"""Desktop simulator: stands in for the ESP32 and plays the test scenarios.

    pip install -r simulators/requirements.txt
    python simulators/gui_simulator.py

Readings go to the public MQTT broker. The scenarios also need Node-RED (npm start).
"""
import asyncio
import json
import queue
import threading
import tkinter as tk
from tkinter import ttk

from warehouse import API, BADGES, BROKER, FULL_CM, PLAY_ALL, SCENARIOS, TOPIC_BADGES, TOPIC_SHELF, EngineError, Warehouse

try:
    from bleak import BleakScanner
except ImportError:
    BleakScanner = None

SPOILAGE_RANGE = (33.0, 34.0)
ENDLESS = 100_000


def readable(result):
    return result.replace("_", " ").capitalize()


class App:
    """Tk is not thread-safe: background jobs only talk to the window through self.later()."""

    def __init__(self, root, sim):
        self.root = root
        self.sim = sim
        self.updates = queue.Queue()
        self.busy = False
        self.scanning = threading.Event()
        self.led = "unknown"
        root.title("Pharma Vault simulator")
        root.minsize(560, 600)

        page = ttk.Frame(root, padding=14)
        page.pack(fill="both", expand=True)
        self.header = ttk.Label(page)
        self.header.pack(anchor="w", pady=(0, 8))
        self._climate(page)
        self._shelves(page)
        self._scenarios(page)
        self._shift(page)
        self._workers(page)
        self.status = tk.StringVar(value="Ready.")
        ttk.Label(page, textvariable=self.status, wraplength=520, font=("Segoe UI", 10, "bold")).pack(anchor="w", pady=(10, 0))

        sim.on_led = lambda command: self.later(lambda: self._show_led(command))
        self._tick()

    # ------------------------------------------------------------ window
    @staticmethod
    def _group(page, title):
        frame = ttk.LabelFrame(page, text=title, padding=10)
        frame.pack(fill="x", pady=4)
        return frame

    def _climate(self, page):
        frame = self._group(page, "Climate")
        self.ranges = {}
        for row, (key, text) in enumerate([("temperature", "Temperature (°C)"), ("humidity", "Humidity (%)")]):
            self._sensor_switch(frame, key, text).grid(row=row, column=0, sticky="w")
            low, high = (tk.StringVar(value=str(v)) for v in getattr(self.sim, key))
            for column, (label, variable) in enumerate([("from", low), ("to", high)]):
                ttk.Label(frame, text=label).grid(row=row, column=1 + 2 * column, padx=(12, 4))
                ttk.Entry(frame, textvariable=variable, width=7).grid(row=row, column=2 + 2 * column, pady=2)
                variable.trace_add("write", lambda *_, k=key: self._apply_range(k))
            self.ranges[key] = (low, high)
        self.normal = self.sim.temperature
        self.cooling = ttk.Button(frame, text="Start cooling failure", command=self._toggle_cooling)
        self.cooling.grid(row=0, column=5, padx=(16, 0))

    def _shelves(self, page):
        frame = self._group(page, "Distance to stock")
        frame.columnconfigure(1, weight=1)
        self.sliders = {}
        for row, shelf in enumerate(TOPIC_SHELF):
            self._sensor_switch(frame, shelf, shelf.replace("_", " ").capitalize()).grid(row=row, column=0, sticky="w")
            value = ttk.Label(frame, width=8, anchor="e")
            slider = ttk.Scale(frame, from_=2, to=30, value=FULL_CM)
            slider.grid(row=row, column=1, sticky="ew", padx=10, pady=4)
            slider.configure(command=lambda cm, label=value: label.configure(text=f"{float(cm):.1f} cm"))
            slider.bind("<ButtonRelease-1>", lambda _event, s=shelf: self.sim.set_distance(s, self.sliders[s][0].get()))
            slider.bind("<KeyRelease>", lambda _event, s=shelf: self.sim.set_distance(s, self.sliders[s][0].get()))
            value.grid(row=row, column=2)
            self.sliders[shelf] = (slider, value)

    def _scenarios(self, page):
        frame = self._group(page, "Scenarios")
        self.job_buttons = []
        entries = [(s.label, lambda n=name: self._play([n])) for name, s in SCENARIOS.items()]
        for i, (text, command) in enumerate(entries):
            button = ttk.Button(frame, text=text, command=command)
            button.grid(row=i // 3, column=i % 3, sticky="ew", padx=3, pady=3)
            self.job_buttons.append(button)
        every = ttk.Button(frame, text="Play all six", command=lambda: self._play(PLAY_ALL))
        every.grid(row=2, column=0, columnspan=3, sticky="ew", padx=3, pady=3)
        self.job_buttons.append(every)
        for column in range(3):
            frame.columnconfigure(column, weight=1, uniform="scenario")

    def _shift(self, page):
        frame = self._group(page, "Simulated shift")
        ttk.Label(frame, text="Picks").grid(row=0, column=0)
        self.picks = ttk.Combobox(frame, values=["10", "50", "Until stopped"], state="readonly", width=12)
        self.picks.set("10")
        self.picks.grid(row=0, column=1, padx=(6, 16))
        ttk.Label(frame, text="Correct worker").grid(row=0, column=2)
        self.correct = ttk.Combobox(frame, values=["100 %", "94 %", "70 %"], state="readonly", width=7)
        self.correct.set("94 %")
        self.correct.grid(row=0, column=3, padx=(6, 16))
        start = ttk.Button(frame, text="Start", command=self._start_shift)
        start.grid(row=0, column=4)
        self.job_buttons.append(start)
        self.stop_button = ttk.Button(frame, text="Stop", command=self.sim.stop, state="disabled")
        self.stop_button.grid(row=0, column=5, padx=4)
        self.progress = ttk.Progressbar(frame, maximum=100)
        self.progress.grid(row=1, column=0, columnspan=6, sticky="ew", pady=(8, 0))

    def _workers(self, page):
        frame = self._group(page, "Badges")
        ttk.Label(frame, text="Worker").grid(row=0, column=0, sticky="w")
        self.worker = ttk.Combobox(frame, values=list(BADGES), state="readonly", width=8)
        self.worker.set("W-104")
        self.worker.grid(row=0, column=1, sticky="w", padx=6)
        self.worker.bind("<<ComboboxSelected>>", lambda _event: self.sim.badge and self.sim.show_badge(self.worker.get()))
        self.badge_button = ttk.Button(frame, text="Show badge", command=self._toggle_badge)
        self.badge_button.grid(row=0, column=2, sticky="w")

        self.scan_button = ttk.Button(frame, text="Scan with this computer's Bluetooth", command=self._toggle_scan, state="normal" if BleakScanner else "disabled")
        self.scan_button.grid(row=0, column=3, columnspan=3, sticky="e", padx=(16, 0))

        self.new = {}
        for column, (key, label, width) in enumerate([("mac", "MAC", 19), ("workerId", "Worker ID", 8), ("name", "Name", 14)]):
            ttk.Label(frame, text=label).grid(row=1, column=2 * column, sticky="w", pady=(8, 0))
            self.new[key] = ttk.Entry(frame, width=width)
            self.new[key].grid(row=1, column=2 * column + 1, sticky="w", padx=6, pady=(8, 0))
        ttk.Button(frame, text="Register worker", command=self._register).grid(row=2, column=0, columnspan=6, sticky="ew", pady=(8, 0))

    def _sensor_switch(self, frame, key, text):
        on = tk.BooleanVar(value=True)
        return ttk.Checkbutton(frame, text=text, variable=on, command=lambda: self.sim.enabled.__setitem__(key, on.get()))

    # ------------------------------------------------------------ background jobs
    def later(self, function):
        """Runs function in the window's own thread."""
        self.updates.put(function)

    def say(self, text):
        self.later(lambda: self.status.set(text))

    def _tick(self):
        while not self.updates.empty():
            self.updates.get()()
        for shelf, (slider, _) in self.sliders.items():
            if self.busy and abs(slider.get() - self.sim.distance[shelf]) > 0.05:
                slider.set(self.sim.distance[shelf])
        broker = "connected" if self.sim.connected else "connecting"
        self.header.configure(text=f"Broker {BROKER}: {broker}.   Node-RED: {API}.   Status LED: {self.led}.")
        self.root.after(100, self._tick)

    def _show_led(self, command):
        self.led = {"on1": "red", "on4": "red", "on2": "green", "on3": "green", "check": "both"}.get(command, self.led)

    def _background(self, job):
        if self.busy:
            return
        self._set_busy(True)

        def run():
            try:
                job()
            except EngineError as error:
                self.say(f"Stopped. {error}")
            finally:
                self.later(lambda: self._set_busy(False))

        threading.Thread(target=run, daemon=True).start()

    def _set_busy(self, busy):
        self.busy = busy
        for button in self.job_buttons:
            button.configure(state="disabled" if busy else "normal")
        if not busy:
            self.stop_button.configure(state="disabled")
        self.badge_button.configure(text="Hide badge" if self.sim.badge else "Show badge")

    def _play(self, names):
        def job():
            for name in names:
                label = SCENARIOS[name].label
                result = self.sim.play(name, say=lambda text: self.say(f"{label}: {text}."))
                self.say(f"{label}. Engine decision: {readable(result)}.")
        self._background(job)

    def _start_shift(self):
        endless = not self.picks.get().isdigit()
        picks = ENDLESS if endless else int(self.picks.get())
        correct = int(self.correct.get().split()[0]) / 100

        def progress(done, total, result):
            self.later(lambda: self.progress.configure(value=0 if endless else 100 * done / total))
            self.say(f"Pick {done}{'' if endless else f' of {total}'}: {readable(result)}.")

        def job():
            results = self.sim.shift(picks, correct, progress)
            self.say("Shift finished. " + ", ".join(f"{readable(r)}: {n}" for r, n in results.items()) + ".")

        self._background(job)
        self.stop_button.configure(state="normal")

    # ------------------------------------------------------------ single controls
    def _apply_range(self, key):
        try:
            low, high = sorted(float(v.get()) for v in self.ranges[key])
        except ValueError:
            return  # still typing
        setattr(self.sim, key, (low, high))

    def _toggle_cooling(self):
        failing = self.cooling.cget("text").startswith("Start")
        for variable, value in zip(self.ranges["temperature"], SPOILAGE_RANGE if failing else self.normal):
            variable.set(str(value))
        self.cooling.configure(text="End cooling failure" if failing else "Start cooling failure")
        self.status.set("Cooling failure started. An incident opens after 20 s." if failing else "Cooling works again.")

    def _toggle_badge(self):
        if self.sim.badge:
            self.sim.hide_badge()
            self.status.set("Badge hidden. It counts as nearby for another 15 s.")
        else:
            self.sim.show_badge(self.worker.get())
            self.status.set(f"{self.worker.get()} is near the shelves.")
        self.badge_button.configure(text="Hide badge" if self.sim.badge else "Show badge")

    def _register(self):
        fields = {key: entry.get().strip() for key, entry in self.new.items()}
        if not fields["mac"] or not fields["workerId"]:
            self.status.set("Enter a MAC address and a worker ID.")
            return

        def job():
            reply = self.sim.action("register_worker", **{k: v for k, v in fields.items() if v})
            self.say(f"{reply.get('message', 'Registered')}.")
        self._background(job)

    def _toggle_scan(self):
        if self.scanning.is_set():
            self.scanning.clear()
            self.sim.enabled["badges"] = True
            self.scan_button.configure(text="Scan with this computer's Bluetooth")
            return
        self.scanning.set()
        self.sim.enabled["badges"] = False  # real scans replace the simulated ones
        self.scan_button.configure(text="Stop Bluetooth scan")
        threading.Thread(target=lambda: asyncio.run(self._scan()), daemon=True).start()

    async def _scan(self):
        while self.scanning.is_set():
            try:
                found = await BleakScanner.discover(timeout=2.5, return_adv=True)
            except Exception as error:  # Bluetooth off, no adapter or no permission
                self.say(f"Bluetooth scan failed: {error}")
                self.later(lambda: self.scanning.is_set() and self._toggle_scan())
                return
            devices = [{"mac": d.address.upper(), "name": d.name or "", "rssi": adv.rssi} for d, adv in found.values()]
            devices.sort(key=lambda d: d["rssi"], reverse=True)
            self.sim._publish(TOPIC_BADGES, json.dumps({"devices": devices[:50], "scanTime": 3}))


def main():
    sim = Warehouse()
    root = tk.Tk()
    App(root, sim)
    sim.connect()
    root.mainloop()
    sim.close()


if __name__ == "__main__":
    main()
