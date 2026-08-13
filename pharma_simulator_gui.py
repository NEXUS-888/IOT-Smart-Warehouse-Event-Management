import tkinter as tk
from tkinter import ttk
import threading
import time
import random
import json
import asyncio
import urllib.request
from threading import Lock
import paho.mqtt.client as mqtt

# Try bleak for real BLE scan if installed
try:
    from bleak import BleakScanner
    HAS_BLEAK = True
except ImportError:
    HAS_BLEAK = False

# --- Configuration ---
BROKER = "broker.emqx.io"
PORT = 1883
CLIENT_ID = f"pharma_gui_sim_{random.randint(1000,9999)}"
API_BASE = "http://127.0.0.1:1880"

# Topics (must match Node-RED exactly)
TOPIC_TEMP = "bkl/Sensor/Temperature"
TOPIC_HUM = "bkl/Sensor/Humidity"
TOPIC_US1 = "bkl/Sensor/US1"
TOPIC_US2 = "bkl/Sensor/US2"
TOPIC_BLE = "bkl/BLE/scan"

# --- Globals ---
mqtt_client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=CLIENT_ID)
is_running = True
ble_enabled = False
mqtt_connected = False
sim_worker_active = False
cont_shift_active = False
high_sop_active = False

settings_lock = Lock()
settings = {
    "t_min": 2.0,
    "t_max": 5.0,
    "h_min": 40.0,
    "h_max": 50.0,
    "us1": 3,
    "us2": 3,
    "pub_temp": True,
    "pub_hum": True,
    "pub_us1": True,
    "pub_us2": True,
    "sim_worker": "W-104",
    "sim_shelf": "SHELF_1"
}

def on_connect(client, userdata, flags, reason_code, properties):
    global mqtt_connected
    if reason_code == 0:
        mqtt_connected = True
        print("Connected to MQTT Broker!")
    else:
        mqtt_connected = False
        print(f"Failed to connect, return code {reason_code}")

def on_disconnect(client, userdata, disconnect_flags, reason_code, properties):
    global mqtt_connected
    mqtt_connected = False
    print(f"MQTT disconnected: {reason_code}")

mqtt_client.on_connect = on_connect
mqtt_client.on_disconnect = on_disconnect

def start_mqtt():
    try:
        mqtt_client.connect_async(BROKER, PORT, 60)
        mqtt_client.loop_start()
    except Exception as e:
        print(f"MQTT startup error: {e}")

def post_api_action(payload):
    try:
        req = urllib.request.Request(
            f"{API_BASE}/api/action",
            data=json.dumps(payload).encode('utf-8'),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(req, timeout=3) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"API Action error: {e}")
        return None

# --- Async BLE Scanner Thread ---
async def ble_scan_loop():
    while is_running:
        if ble_enabled and HAS_BLEAK:
            try:
                devices = await BleakScanner.discover(timeout=2.5, return_adv=True)
                formatted_devices = []
                for address, (d, adv) in devices.items():
                    formatted_devices.append({
                        "mac": str(d.address).upper(),
                        "name": str(d.name) if d.name else "",
                        "rssi": int(adv.rssi)
                    })
                formatted_devices.sort(key=lambda x: x["rssi"], reverse=True)
                formatted_devices = formatted_devices[:50]
                payload = { "devices": formatted_devices, "scanTime": 3 }
                if mqtt_connected:
                    mqtt_client.publish(TOPIC_BLE, json.dumps(payload), qos=0)
            except Exception as e:
                print(f"BLE Scan Error: {e}")
                
        await asyncio.sleep(0.5)

def run_asyncio_loop():
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    loop.run_until_complete(ble_scan_loop())

# --- Telemetry Publisher Thread ---
def telemetry_loop(app):
    while is_running:
        try:
            with settings_lock:
                current = settings.copy()

            # 1. Temperature
            if current["pub_temp"] and mqtt_connected:
                t_val = round(random.uniform(current["t_min"], current["t_max"]), 2)
                mqtt_client.publish(TOPIC_TEMP, str(t_val), qos=0)
            
            # 2. Humidity
            if current["pub_hum"] and mqtt_connected:
                h_val = round(random.uniform(current["h_min"], current["h_max"]), 2)
                mqtt_client.publish(TOPIC_HUM, str(h_val), qos=0)
            
            # 3. Ultrasonic US1
            if current["pub_us1"] and mqtt_connected:
                mqtt_client.publish(TOPIC_US1, str(current["us1"]), qos=0)

            # 4. Ultrasonic US2
            if current["pub_us2"] and mqtt_connected:
                mqtt_client.publish(TOPIC_US2, str(current["us2"]), qos=0)

            # 5. Simulated BLE Worker Presence Packet
            if sim_worker_active and mqtt_connected:
                mac_map = { "W-104": "AA:BB:CC:DD:EE:01", "W-105": "AA:BB:CC:DD:EE:02", "W-101": "AA:BB:CC:DD:EE:03" }
                worker = current["sim_worker"]
                mac = mac_map.get(worker, "AA:BB:CC:DD:EE:99")
                ble_payload = {
                    "devices": [{ "mac": mac, "name": f"Worker-{worker}", "rssi": -45 }],
                    "scanTime": 2
                }
                mqtt_client.publish(TOPIC_BLE, json.dumps(ble_payload), qos=0)

        except Exception as e:
            print(f"Telemetry error: {e}")
            
        time.sleep(2)

# --- GUI Application ---
class PharmaSimApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Pharma Vault IoT Simulator & Control Center")
        # Create Canvas & Scrollbar for vertical scrolling
        container = ttk.Frame(root)
        container.pack(fill=tk.BOTH, expand=True)

        self.canvas = tk.Canvas(container, highlightthickness=0)
        scrollbar = ttk.Scrollbar(container, orient="vertical", command=self.canvas.yview)
        scrollable_frame = ttk.Frame(self.canvas, padding="10")

        scrollable_frame.bind(
            "<Configure>",
            lambda e: self.canvas.configure(scrollregion=self.canvas.bbox("all"))
        )

        canvas_window = self.canvas.create_window((0, 0), window=scrollable_frame, anchor="nw")

        def _on_canvas_configure(event):
            self.canvas.itemconfig(canvas_window, width=event.width)

        self.canvas.bind('<Configure>', _on_canvas_configure)
        self.canvas.configure(yscrollcommand=scrollbar.set)

        self.canvas.pack(side="left", fill="both", expand=True)
        scrollbar.pack(side="right", fill="y")

        # Mousewheel scrolling
        def _on_mousewheel(event):
            self.canvas.yview_scroll(int(-1 * (event.delta / 120)), "units")

        root.bind_all("<MouseWheel>", _on_mousewheel)

        main_frame = scrollable_frame
        
        # 1. Environment Simulation (With Sensor Mute Checkboxes)
        env_frame = ttk.LabelFrame(main_frame, text="1. Environmental Telemetry & Mute Controls", padding="10")
        env_frame.pack(fill=tk.X, pady=5)
        
        # Temp Checkbox + Controls
        self.pub_temp_var = tk.BooleanVar(value=True)
        ttk.Checkbutton(env_frame, text="Publish Temp (°C):", variable=self.pub_temp_var).grid(row=0, column=0, sticky=tk.W)
        self.t_min_var = tk.StringVar(value="2.0")
        self.t_max_var = tk.StringVar(value="5.0")
        ttk.Entry(env_frame, textvariable=self.t_min_var, width=6).grid(row=0, column=1, padx=2)
        ttk.Label(env_frame, text="to").grid(row=0, column=2)
        ttk.Entry(env_frame, textvariable=self.t_max_var, width=6).grid(row=0, column=3, padx=2)
        
        # Humidity Checkbox + Controls
        self.pub_hum_var = tk.BooleanVar(value=True)
        ttk.Checkbutton(env_frame, text="Publish Humidity (%):", variable=self.pub_hum_var).grid(row=1, column=0, sticky=tk.W, pady=5)
        self.h_min_var = tk.StringVar(value="40.0")
        self.h_max_var = tk.StringVar(value="50.0")
        ttk.Entry(env_frame, textvariable=self.h_min_var, width=6).grid(row=1, column=1, padx=2)
        ttk.Label(env_frame, text="to").grid(row=1, column=2)
        ttk.Entry(env_frame, textvariable=self.h_max_var, width=6).grid(row=1, column=3, padx=2)
        
        # 2. Ultrasonic Distance (With Sensor Mute Checkboxes)
        us_frame = ttk.LabelFrame(main_frame, text="2. Shelf Inventory Distance (cm)", padding="10")
        us_frame.pack(fill=tk.X, pady=5)
        
        # US1
        f1 = ttk.Frame(us_frame)
        f1.pack(fill=tk.X, pady=2)
        self.pub_us1_var = tk.BooleanVar(value=True)
        ttk.Checkbutton(f1, text="Publish Shelf 1 (US1)", variable=self.pub_us1_var).pack(side=tk.LEFT)
        ttk.Button(f1, text="Pick (Empty)", command=lambda: self.us1_slider.set(50)).pack(side=tk.RIGHT, padx=2)
        ttk.Button(f1, text="Restock (Full)", command=lambda: self.us1_slider.set(3)).pack(side=tk.RIGHT, padx=2)
        
        self.us1_slider = ttk.Scale(us_frame, from_=0, to=50, orient=tk.HORIZONTAL)
        self.us1_slider.set(3)
        self.us1_slider.pack(fill=tk.X, pady=2)
        
        # US2
        f2 = ttk.Frame(us_frame)
        f2.pack(fill=tk.X, pady=2)
        self.pub_us2_var = tk.BooleanVar(value=True)
        ttk.Checkbutton(f2, text="Publish Shelf 2 (US2)", variable=self.pub_us2_var).pack(side=tk.LEFT)
        ttk.Button(f2, text="Pick (Empty)", command=lambda: self.us2_slider.set(50)).pack(side=tk.RIGHT, padx=2)
        ttk.Button(f2, text="Restock (Full)", command=lambda: self.us2_slider.set(3)).pack(side=tk.RIGHT, padx=2)
        
        self.us2_slider = ttk.Scale(us_frame, from_=0, to=50, orient=tk.HORIZONTAL)
        self.us2_slider.set(3)
        self.us2_slider.pack(fill=tk.X, pady=2)
        
        # 3. Worker Activity & BLE Tag Simulator
        worker_frame = ttk.LabelFrame(main_frame, text="3. Worker Activity & Proximity Simulator", padding="10")
        worker_frame.pack(fill=tk.X, pady=5)
        
        wf1 = ttk.Frame(worker_frame)
        wf1.pack(fill=tk.X, pady=2)
        ttk.Label(wf1, text="Worker:").pack(side=tk.LEFT, padx=2)
        self.sim_worker_var = tk.StringVar(value="W-104")
        self.worker_cb = ttk.Combobox(wf1, textvariable=self.sim_worker_var, values=["W-104 (Vishal - Senior)", "W-105 (Staff - Junior)", "W-101 (Admin)"], state="readonly", width=22)
        self.worker_cb.pack(side=tk.LEFT, padx=5)
        
        ttk.Label(wf1, text="Shelf:").pack(side=tk.LEFT, padx=2)
        self.sim_shelf_var = tk.StringVar(value="SHELF_1")
        self.shelf_cb = ttk.Combobox(wf1, textvariable=self.sim_shelf_var, values=["SHELF_1", "SHELF_2"], state="readonly", width=10)
        self.shelf_cb.pack(side=tk.LEFT, padx=5)
        
        self.sim_ble_btn = ttk.Button(worker_frame, text="🟢 Toggle Worker Presence Near Shelf", command=self.toggle_sim_worker)
        self.sim_ble_btn.pack(fill=tk.X, pady=5)

        # 3.5 Register Worker to Whitelist
        reg_frame = ttk.LabelFrame(main_frame, text="3.5 Register Worker to BLE Whitelist", padding="10")
        reg_frame.pack(fill=tk.X, pady=5)

        rf1 = ttk.Frame(reg_frame)
        rf1.pack(fill=tk.X, pady=2)
        ttk.Label(rf1, text="MAC:").pack(side=tk.LEFT, padx=2)
        self.reg_mac_var = tk.StringVar(value="AA:BB:CC:DD:EE:01")
        ttk.Entry(rf1, textvariable=self.reg_mac_var, width=20).pack(side=tk.LEFT, padx=2)
        ttk.Label(rf1, text="Worker ID:").pack(side=tk.LEFT, padx=2)
        self.reg_wid_var = tk.StringVar(value="W-104")
        ttk.Entry(rf1, textvariable=self.reg_wid_var, width=8).pack(side=tk.LEFT, padx=2)
        ttk.Label(rf1, text="Name:").pack(side=tk.LEFT, padx=2)
        self.reg_name_var = tk.StringVar(value="Vishal")
        ttk.Entry(rf1, textvariable=self.reg_name_var, width=12).pack(side=tk.LEFT, padx=2)

        self.reg_status_var = tk.StringVar(value="")
        ttk.Button(reg_frame, text="📋 Register Worker", command=self.register_worker).pack(fill=tk.X, pady=2)
        ttk.Label(reg_frame, textvariable=self.reg_status_var, foreground="#16a34a").pack(anchor=tk.W)

        # 4. 4 Scenario Demo Buttons
        scenario_frame = ttk.LabelFrame(main_frame, text="4. Demonstration Scenarios (4 Core Cases)", padding="10")
        scenario_frame.pack(fill=tk.X, pady=5)

        sc_row1 = ttk.Frame(scenario_frame)
        sc_row1.pack(fill=tk.X, pady=2)
        ttk.Button(sc_row1, text="✅ S1: Valid Pick (Authorized W-104)", command=self.demo_authorized_pick).pack(side=tk.LEFT, expand=True, fill=tk.X, padx=2)
        ttk.Button(sc_row1, text="⚠️ S2: Personnel Mismatch (W-105 on W-104 Task)", command=self.demo_personnel_mismatch).pack(side=tk.LEFT, expand=True, fill=tk.X, padx=2)

        sc_row2 = ttk.Frame(scenario_frame)
        sc_row2.pack(fill=tk.X, pady=2)
        ttk.Button(sc_row2, text="🚨 S3: Unauthorized Removal (No Task)", command=self.demo_unauthorized_removal).pack(side=tk.LEFT, expand=True, fill=tk.X, padx=2)
        ttk.Button(sc_row2, text="🔒 S4: Lockdown Movement (Alarm)", command=self.demo_lockdown_movement).pack(side=tk.LEFT, expand=True, fill=tk.X, padx=2)

        # 5. Shift Automation
        auto_frame = ttk.LabelFrame(main_frame, text="5. Automated Shift Simulation", padding="10")
        auto_frame.pack(fill=tk.X, pady=5)

        self.high_sop_btn = ttk.Button(auto_frame, text="⭐ START HIGH-EFFICIENCY SHIFT (90–95% SOP Rate)", command=self.toggle_high_sop_shift)
        self.high_sop_btn.pack(fill=tk.X, pady=2)

        self.shift_btn = ttk.Button(auto_frame, text="🚀 Run 15-Step Shift Scenario", command=self.run_shift_simulation)
        self.shift_btn.pack(fill=tk.X, pady=2)

        self.cont_shift_btn = ttk.Button(auto_frame, text="🔄 START STANDARD CONTINUOUS LOOP (70% Picks, 30% Mismatches)", command=self.toggle_continuous_shift)
        self.cont_shift_btn.pack(fill=tk.X, pady=2)

        self.batch_btn = ttk.Button(auto_frame, text="⚡ GENERATE 50-MOVEMENT SHIFT HISTORY (Fast Batch)", command=self.run_batch_simulation)
        self.batch_btn.pack(fill=tk.X, pady=2)

        # Legacy fault injectors
        fault_btn_frame = ttk.Frame(auto_frame)
        fault_btn_frame.pack(fill=tk.X, pady=4)
        ttk.Button(fault_btn_frame, text="🛑 Theft Alarm", command=self.inject_theft).pack(side=tk.LEFT, expand=True, fill=tk.X, padx=2)
        ttk.Button(fault_btn_frame, text="🛑 Spoilage Hazard", command=self.inject_spoilage).pack(side=tk.LEFT, expand=True, fill=tk.X, padx=2)

        self.progress_var = tk.DoubleVar()
        self.progress_bar = ttk.Progressbar(auto_frame, variable=self.progress_var, maximum=100)
        self.progress_bar.pack(fill=tk.X, pady=2)

        self.status_label = ttk.Label(auto_frame, text="Status: Ready for simulation.", foreground="#2563eb", font=("Helvetica", 10, "bold"))
        self.status_label.pack(anchor=tk.W, pady=2)

        # 6. Physical Bluetooth (Bleak)
        ble_frame = ttk.LabelFrame(main_frame, text="6. Physical Laptop Bluetooth (Bleak)", padding="10")
        ble_frame.pack(fill=tk.X, pady=5)

        self.ble_status_var = tk.StringVar(value="Status: OFF")
        ttk.Label(ble_frame, textvariable=self.ble_status_var).pack(anchor=tk.W)
        self.ble_toggle_btn = ttk.Button(ble_frame, text="Enable Physical Laptop BLE Scanner", command=self.toggle_ble)
        self.ble_toggle_btn.pack(pady=2)
        if not HAS_BLEAK:
            self.ble_toggle_btn.state(['disabled'])

        self.sync_settings()

    def sync_settings(self):
        try:
            worker_val = self.sim_worker_var.get().split()[0]
            values = {
                "t_min": float(self.t_min_var.get()),
                "t_max": float(self.t_max_var.get()),
                "h_min": float(self.h_min_var.get()),
                "h_max": float(self.h_max_var.get()),
                "us1": int(self.us1_slider.get()),
                "us2": int(self.us2_slider.get()),
                "pub_temp": self.pub_temp_var.get(),
                "pub_hum": self.pub_hum_var.get(),
                "pub_us1": self.pub_us1_var.get(),
                "pub_us2": self.pub_us2_var.get(),
                "sim_worker": worker_val,
                "sim_shelf": self.sim_shelf_var.get()
            }
            with settings_lock:
                settings.update(values)
        except Exception:
            pass
        if is_running:
            self.root.after(250, self.sync_settings)

    def toggle_ble(self):
        global ble_enabled
        ble_enabled = not ble_enabled
        if ble_enabled:
            self.ble_status_var.set("Status: SCANNING (Real Laptop Bluetooth)")
            self.ble_toggle_btn.config(text="Disable Laptop BLE Scanner")
        else:
            self.ble_status_var.set("Status: OFF")
            self.ble_toggle_btn.config(text="Enable Laptop BLE Scanner")

    def toggle_sim_worker(self):
        global sim_worker_active
        sim_worker_active = not sim_worker_active
        worker = self.sim_worker_var.get().split()[0]
        shelf = self.sim_shelf_var.get()
        if sim_worker_active:
            self.sim_ble_btn.config(text=f"🔴 Remove Worker {worker} from {shelf}")
            post_api_action({"action": "assign_task", "workerId": worker, "targetShelf": shelf})
        else:
            self.sim_ble_btn.config(text="🟢 Toggle Worker Presence Near Shelf")

    def run_shift_simulation(self):
        def worker_thread():
            self.shift_btn.config(state="disabled")
            steps = [
                ("Dispatching task for W-104 on Shelf 1...", 5, lambda: post_api_action({"action": "assign_task", "workerId": "W-104", "targetShelf": "SHELF_1"})),
                ("W-104 approaches Shelf 1 (BLE Active)...", 15, lambda: self.set_sim_presence("W-104", "SHELF_1", True)),
                ("W-104 dwelling & searching shelf (3s)...", 25, lambda: time.sleep(2)),
                ("W-104 picking item from Shelf 1...", 35, lambda: self.us1_slider.set(25)),
                ("W-104 completes pick & clears task...", 45, lambda: (self.set_sim_presence("W-104", "SHELF_1", False), post_api_action({"action": "clear_pick"}))),
                ("W-105 (Junior) approaches Shelf 2 without task...", 55, lambda: self.set_sim_presence("W-105", "SHELF_2", True)),
                ("W-105 picks item from Shelf 2 (Unplanned)...", 65, lambda: self.us2_slider.set(25)),
                ("W-105 lingering near Narcotics shelf (>10s)...", 75, lambda: time.sleep(3)),
                ("Restocking Shelf 1 & Shelf 2...", 85, lambda: (self.us1_slider.set(3), self.us2_slider.set(3), self.set_sim_presence("W-105", "SHELF_2", False))),
                ("Shift simulation completed successfully!", 100, lambda: None)
            ]
            for msg, pct, fn in steps:
                self.status_label.config(text=f"Status: {msg}")
                self.progress_var.set(pct)
                fn()
                time.sleep(1.5)
            self.shift_btn.config(state="normal")
            self.status_label.config(text="Status: Shift Simulation Complete! Check Web UI.")

    def toggle_high_sop_shift(self):
        global high_sop_active, cont_shift_active
        if cont_shift_active:
            self.toggle_continuous_shift()
        
        high_sop_active = not high_sop_active
        if high_sop_active:
            self.high_sop_btn.config(text="🛑 STOP HIGH-EFFICIENCY SHIFT")
            threading.Thread(target=self.high_sop_shift_worker, daemon=True).start()
        else:
            self.high_sop_btn.config(text="⭐ START HIGH-EFFICIENCY SHIFT (90–95% SOP Rate)")
            self.status_label.config(text="Status: High-SOP shift loop stopped.")

    def high_sop_shift_worker(self):
        global high_sop_active
        workers = ["W-104", "W-105", "W-101"]
        shelves = ["SHELF_1", "SHELF_2"]
        move_count = 0

        while high_sop_active and is_running:
            move_count += 1
            assigned_worker = random.choice(workers)
            shelf = random.choice(shelves)
            r = random.random()

            # 94% Probability: Authorized Pick (Yields ~92-96% overall SOP Compliance)
            if r < 0.94:
                self.status_label.config(text=f"High-SOP #{move_count}: ✅ [95% SOP Mode] Authorized Pick by {assigned_worker} on {shelf}")
                post_api_action({"action": "assign_task", "workerId": assigned_worker, "targetShelf": shelf, "expectedCount": 1})
                time.sleep(0.4)
                self.set_sim_presence(assigned_worker, shelf, True)
                time.sleep(1.8)
                if shelf == "SHELF_1": self.us1_slider.set(random.randint(20, 35))
                else: self.us2_slider.set(random.randint(20, 35))
                time.sleep(1.5)
                self.set_sim_presence(assigned_worker, shelf, False)
                post_api_action({"action": "clear_pick"})
                time.sleep(0.8)
                # Restock shelf
                if shelf == "SHELF_1": self.us1_slider.set(3)
                else: self.us2_slider.set(3)

            # 6% Probability: Minor Discrepancy / Personnel Mismatch
            else:
                other_workers = [w for w in workers if w != assigned_worker]
                approaching_worker = random.choice(other_workers)
                self.status_label.config(text=f"High-SOP #{move_count}: ⚠️ [Occasional Discrepancy] Task: {assigned_worker}, Pick: {approaching_worker} on {shelf}")
                post_api_action({"action": "assign_task", "workerId": assigned_worker, "targetShelf": shelf, "expectedCount": 1})
                time.sleep(0.4)
                self.set_sim_presence(approaching_worker, shelf, True)
                time.sleep(1.8)
                if shelf == "SHELF_1": self.us1_slider.set(random.randint(20, 35))
                else: self.us2_slider.set(random.randint(20, 35))
                time.sleep(1.5)
                self.set_sim_presence(approaching_worker, shelf, False)
                post_api_action({"action": "clear_pick"})
                time.sleep(0.8)
                if shelf == "SHELF_1": self.us1_slider.set(3)
                else: self.us2_slider.set(3)

            time.sleep(1.5)

    def toggle_continuous_shift(self):
        global cont_shift_active, high_sop_active
        if high_sop_active:
            self.toggle_high_sop_shift()
        
        cont_shift_active = not cont_shift_active
        if cont_shift_active:
            self.cont_shift_btn.config(text="🛑 STOP CONTINUOUS SHIFT LOOP")
            threading.Thread(target=self.continuous_shift_worker, daemon=True).start()
        else:
            self.cont_shift_btn.config(text="🔄 START STANDARD CONTINUOUS LOOP (70% Picks, 30% Mismatches)")
            self.status_label.config(text="Status: Continuous shift loop stopped.")

    def continuous_shift_worker(self):
        global cont_shift_active
        workers = ["W-104", "W-105", "W-101"]
        shelves = ["SHELF_1", "SHELF_2"]
        move_count = 0

        while cont_shift_active and is_running:
            move_count += 1
            assigned_worker = random.choice(workers)
            shelf = random.choice(shelves)
            r = random.random()

            if r < 0.70:
                # 70% Scenario 1: AUTHORIZED PICK (Assigned worker matches detected worker)
                self.status_label.config(text=f"Shift #{move_count}: ✅ Authorized Pick by {assigned_worker} on {shelf}")
                post_api_action({"action": "assign_task", "workerId": assigned_worker, "targetShelf": shelf, "expectedCount": 1})
                time.sleep(0.5)
                self.set_sim_presence(assigned_worker, shelf, True)
                time.sleep(2)
                if shelf == "SHELF_1": self.us1_slider.set(random.randint(20, 35))
                else: self.us2_slider.set(random.randint(20, 35))
                time.sleep(2)
                self.set_sim_presence(assigned_worker, shelf, False)
                post_api_action({"action": "clear_pick"})
                time.sleep(1)
                # Restock shelf
                if shelf == "SHELF_1": self.us1_slider.set(3)
                else: self.us2_slider.set(3)

            else:
                # 30% Scenario 2: PERSONNEL MISMATCH (Task assigned to W1, but W2 approaches and picks)
                other_workers = [w for w in workers if w != assigned_worker]
                approaching_worker = random.choice(other_workers)
                self.status_label.config(text=f"Shift #{move_count}: ⚠️ Personnel Mismatch! Task: {assigned_worker}, Detected: {approaching_worker} on {shelf}")
                post_api_action({"action": "assign_task", "workerId": assigned_worker, "targetShelf": shelf, "expectedCount": 1})
                time.sleep(0.5)
                self.set_sim_presence(approaching_worker, shelf, True)
                time.sleep(2)
                if shelf == "SHELF_1": self.us1_slider.set(random.randint(20, 35))
                else: self.us2_slider.set(random.randint(20, 35))
                time.sleep(2)
                self.set_sim_presence(approaching_worker, shelf, False)
                post_api_action({"action": "clear_pick"})
                time.sleep(1)
                # Restock shelf
                if shelf == "SHELF_1": self.us1_slider.set(3)
                else: self.us2_slider.set(3)

            time.sleep(2)

    def run_batch_simulation(self):
        def batch_thread():
            self.batch_btn.config(state="disabled")
            workers = ["W-104", "W-105", "W-101"]
            shelves = ["SHELF_1", "SHELF_2"]
            for i in range(1, 51):
                w = random.choice(workers)
                s = random.choice(shelves)
                post_api_action({"action": "assign_task", "workerId": w, "targetShelf": s})
                self.set_sim_presence(w, s, True)
                if s == "SHELF_1": self.us1_slider.set(random.randint(15, 40))
                else: self.us2_slider.set(random.randint(15, 40))
                time.sleep(0.1)
                self.set_sim_presence(w, s, False)
                post_api_action({"action": "clear_pick"})
                if s == "SHELF_1": self.us1_slider.set(3)
                else: self.us2_slider.set(3)
                self.progress_var.set(i * 2)
                self.status_label.config(text=f"Status: Generated {i}/50 shift events...")
                time.sleep(0.05)
            self.batch_btn.config(state="normal")
            self.status_label.config(text="Status: 50-Movement Shift History Generated! Check Web Dashboard.")

        threading.Thread(target=batch_thread, daemon=True).start()

    def set_sim_presence(self, worker, shelf, active):
        global sim_worker_active
        self.sim_worker_var.set(worker)
        self.sim_shelf_var.set(shelf)
        sim_worker_active = active
        with settings_lock:
            settings["sim_worker"] = worker
            settings["sim_shelf"] = shelf

    def register_worker(self):
        mac = self.reg_mac_var.get().strip().upper()
        wid = self.reg_wid_var.get().strip()
        name = self.reg_name_var.get().strip()
        if not mac or not wid:
            self.reg_status_var.set("❌ MAC and Worker ID required")
            return
        res = post_api_action({"action": "register_worker", "mac": mac, "workerId": wid, "name": name})
        if res and res.get("success"):
            self.reg_status_var.set(f"✅ Registered {wid} ({name}) as {mac}")
        else:
            self.reg_status_var.set(f"❌ Failed: {res}")

    def demo_authorized_pick(self):
        """S1: Assign task to W-104 on SHELF_1, presence W-104, stock decrease → AUTHORIZED_PICK"""
        def run():
            self.status_label.config(text="S1: Assigning task W-104 → SHELF_1...")
            post_api_action({"action": "assign_task", "workerId": "W-104", "targetShelf": "SHELF_1", "expectedCount": 1})
            time.sleep(1)
            self.status_label.config(text="S1: W-104 BLE presence active...")
            self.set_sim_presence("W-104", "SHELF_1", True)
            time.sleep(2)
            self.status_label.config(text="S1: Stock decrease on Shelf 1...")
            self.us1_slider.set(28)
            time.sleep(3)
            self.status_label.config(text="S1: Cleanup — restocking & clearing...")
            self.set_sim_presence("W-104", "SHELF_1", False)
            post_api_action({"action": "clear_pick"})
            self.us1_slider.set(3)
            self.status_label.config(text="✅ S1 Complete: AUTHORIZED_PICK — Check dashboard!")
        threading.Thread(target=run, daemon=True).start()

    def demo_personnel_mismatch(self):
        """S2: Assign task to W-104, but W-105 shows up → TASK_PERSONNEL_MISMATCH"""
        def run():
            self.status_label.config(text="S2: Assigning task W-104 → SHELF_1...")
            post_api_action({"action": "assign_task", "workerId": "W-104", "targetShelf": "SHELF_1", "expectedCount": 1})
            time.sleep(1)
            self.status_label.config(text="S2: WRONG worker W-105 approaches...")
            self.set_sim_presence("W-105", "SHELF_1", True)
            time.sleep(2)
            self.status_label.config(text="S2: Stock decrease — mismatch detected...")
            self.us1_slider.set(28)
            time.sleep(3)
            self.status_label.config(text="S2: Cleanup...")
            self.set_sim_presence("W-105", "SHELF_1", False)
            post_api_action({"action": "clear_pick"})
            self.us1_slider.set(3)
            self.status_label.config(text="⚠️ S2 Complete: TASK_PERSONNEL_MISMATCH — Check incidents!")
        threading.Thread(target=run, daemon=True).start()

    def demo_unauthorized_removal(self):
        """S3: No task assigned, no worker presence, stock decrease → POSSIBLE_UNAUTHORIZED_REMOVAL"""
        def run():
            self.status_label.config(text="S3: Clearing all tasks & worker presence...")
            self.set_sim_presence("W-104", "SHELF_1", False)
            post_api_action({"action": "clear_pick"})
            time.sleep(2)
            self.status_label.config(text="S3: Stock disappearing from Shelf 1 (THEFT)...")
            self.us1_slider.set(50)
            time.sleep(3)
            self.status_label.config(text="S3: Cleanup — restocking...")
            self.us1_slider.set(3)
            self.status_label.config(text="🚨 S3 Complete: POSSIBLE_UNAUTHORIZED_REMOVAL — Check incidents!")
        threading.Thread(target=run, daemon=True).start()

    def demo_lockdown_movement(self):
        """S4: Set LOCKDOWN mode, then stock decrease → RESTRICTED_STOCK_MOVEMENT"""
        def run():
            self.status_label.config(text="S4: Activating LOCKDOWN mode...")
            post_api_action({"action": "set_mode", "mode": "LOCKDOWN"})
            time.sleep(2)
            self.status_label.config(text="S4: Stock movement during lockdown...")
            self.us1_slider.set(28)
            time.sleep(3)
            self.status_label.config(text="S4: Restoring NORMAL mode & restocking...")
            post_api_action({"action": "set_mode", "mode": "NORMAL"})
            self.us1_slider.set(3)
            self.status_label.config(text="🔒 S4 Complete: RESTRICTED_STOCK_MOVEMENT — Check incidents!")
        threading.Thread(target=run, daemon=True).start()

    def inject_theft(self):
        self.set_sim_presence("W-104", "SHELF_1", False)
        post_api_action({"action": "clear_pick"})
        self.us1_slider.set(50)
        self.status_label.config(text="Status: 🚨 Injected Theft Scenario on Shelf 1 (No Worker Nearby)!")

    def inject_spoilage(self):
        self.t_min_var.set("32.0")
        self.t_max_var.set("35.0")
        self.status_label.config(text="Status: 🚨 Injected Cold Chain Spoilage Hazard (>30°C)!")

# --- Main ---
if __name__ == "__main__":
    root = tk.Tk()
    app = PharmaSimApp(root)
    start_mqtt()
    
    telemetry_thread = threading.Thread(target=telemetry_loop, args=(app,), daemon=True)
    telemetry_thread.start()
    
    async_thread = threading.Thread(target=run_asyncio_loop, daemon=True)
    async_thread.start()
    
    def on_closing():
        global is_running
        is_running = False
        mqtt_client.loop_stop()
        mqtt_client.disconnect()
        root.destroy()
        
    root.protocol("WM_DELETE_WINDOW", on_closing)
    root.mainloop()
