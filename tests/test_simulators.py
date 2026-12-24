"""Tests for the shared simulator code. A small fake engine stands in for Node-RED and the broker."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "simulators"))
import warehouse
from warehouse import BADGES, SCENARIOS, EngineError, Warehouse


class FakeEngine:
    """Applies the same decision table as the flow, with a clock that only moves on sleep()."""

    def __init__(self):
        self.now = 1000.0
        self.mode = "NORMAL"
        self.tasks = []
        self.seen = {}
        self.simulated = None
        self.distance = {"SHELF_1": 3.0, "SHELF_2": 3.0}
        self.decision = None
        self.decisions = 0
        self.published = []
        self.actions = []

    def sleep(self, seconds):
        self.now += seconds

    def present(self):
        near = {w for w, t in self.seen.items() if self.now - t <= 15}
        return near | ({self.simulated} if self.simulated else set())

    def publish(self, topic, payload):
        self.published.append((topic, payload))
        if topic == warehouse.TOPIC_BADGES:
            for device in json.loads(payload)["devices"]:
                for worker, mac in BADGES.items():
                    if mac == device["mac"]:
                        self.seen[worker] = self.now
        for shelf, shelf_topic in warehouse.TOPIC_SHELF.items():
            if topic == shelf_topic:
                new = float(payload)
                if new - self.distance[shelf] >= 5:
                    self.decide(shelf)
                self.distance[shelf] = new

    def decide(self, shelf):
        near = self.present()
        task = next((t for t in self.tasks if t["targetShelf"] == shelf), None)
        if self.mode == "LOCKDOWN":
            result = "RESTRICTED_STOCK_MOVEMENT"
        elif task:
            result = "AUTHORIZED_PICK" if task["workerId"] in near else "TASK_PERSONNEL_MISMATCH"
        elif not near:
            result = "POSSIBLE_UNAUTHORIZED_REMOVAL"
        else:
            result = "UNAUTHORIZED_SHELF_ACCESS" if near == {"W-105"} and shelf == "SHELF_2" else "UNPLANNED_MOVEMENT"
        self.decisions += 1
        self.decision = {"at": self.decisions, "result": result, "shelf": shelf}

    def request(self, method, path, body=None):
        if method == "POST":
            self.actions.append(body)
            action = body["action"]
            if action == "assign_task":
                self.tasks.append(body)
            elif action == "clear_pick":
                self.tasks = [t for t in self.tasks if t["targetShelf"] != body.get("targetShelf")]
            elif action == "set_mode":
                self.mode = body["mode"]
            elif action == "set_sim_presence":
                self.simulated = body["workerId"] if body.get("active", True) else None
            return {"success": True}
        return {
            "operatingMode": self.mode,
            "lastDecision": self.decision,
            "bleWhitelist": [{"workerId": w, "mac": m} for w, m in BADGES.items()],
            "detectedDevices": [{"mac": BADGES[w], "active": self.now - t <= 15} for w, t in self.seen.items()],
            "bleState": None,
            "inventory": {"shelf1": {"distance": self.distance["SHELF_1"]}, "shelf2": {"distance": self.distance["SHELF_2"]}},
        }


class WarehouseTest(unittest.TestCase):
    def setUp(self):
        self.engine = FakeEngine()
        self.sim = Warehouse(publish=self.engine.publish, request=self.engine.request, sleep=self.engine.sleep, clock=lambda: self.engine.now)

    def test_every_scenario_ends_in_the_result_it_promises(self):
        for name, scenario in SCENARIOS.items():
            with self.subTest(name):
                self.assertEqual(self.sim.play(name), scenario.result)

    def test_scenarios_work_in_any_order_because_old_badges_expire_first(self):
        self.assertEqual(self.sim.play("authorized"), "AUTHORIZED_PICK")
        self.assertEqual(self.sim.play("nobody"), "POSSIBLE_UNAUTHORIZED_REMOVAL")
        self.assertEqual(self.sim.play("authorized"), "AUTHORIZED_PICK")
        self.assertEqual(self.sim.play("mismatch"), "TASK_PERSONNEL_MISMATCH")

    def test_play_all_covers_everything_with_a_single_wait(self):
        self.assertEqual(sorted(warehouse.PLAY_ALL), sorted(SCENARIOS))
        start = self.engine.now
        for name in warehouse.PLAY_ALL:
            self.assertEqual(self.sim.play(name), SCENARIOS[name].result)
        self.assertLess(self.engine.now - start, 20)

    def test_lockdown_restores_the_previous_mode(self):
        self.engine.mode = "MAINTENANCE"
        self.sim.play("lockdown")
        self.assertEqual(self.engine.mode, "MAINTENANCE")

    def test_shelves_are_full_and_nobody_is_left_behind(self):
        for name in SCENARIOS:
            self.sim.play(name)
            self.assertEqual(self.engine.distance, {"SHELF_1": 3.0, "SHELF_2": 3.0})
            self.assertIsNone(self.sim.badge)
            self.assertEqual(self.engine.tasks, [])

    def test_shift_reports_progress_and_real_results(self):
        seen = []
        results = self.sim.shift(20, correct=0.75, on_progress=lambda n, total, result: seen.append((n, total)))
        self.assertEqual(sum(results.values()), 20)
        self.assertEqual(results["TASK_PERSONNEL_MISMATCH"], 5)
        self.assertEqual(seen[-1], (20, 20))

    def test_shift_can_be_stopped(self):
        results = self.sim.shift(20, correct=1, on_progress=lambda n, *_: self.sim.stop() if n == 3 else None)
        self.assertEqual(sum(results.values()), 3)

    def test_missing_decision_is_an_error_and_cleans_up(self):
        self.engine.decide = lambda shelf: None
        with self.assertRaisesRegex(EngineError, "no decision"):
            self.sim.play("lockdown")
        self.assertEqual(self.engine.mode, "NORMAL")
        self.assertEqual(self.engine.distance["SHELF_2"], 3.0)

    def test_a_round_publishes_only_enabled_sensors(self):
        self.sim.enabled["temperature"] = False
        self.engine.published.clear()
        self.sim.publish_round()
        topics = [t for t, _ in self.engine.published]
        self.assertNotIn(warehouse.TOPIC_TEMPERATURE, topics)
        self.assertEqual(set(topics), {warehouse.TOPIC_HUMIDITY, *warehouse.TOPIC_SHELF.values(), warehouse.TOPIC_BADGES})

    def test_a_shown_badge_is_sent_again_every_round(self):
        self.sim.show_badge("W-104")
        self.sim.publish_round()
        scans = [json.loads(p) for t, p in self.engine.published if t == warehouse.TOPIC_BADGES]
        self.assertEqual([d["mac"] for scan in scans for d in scan["devices"]], [BADGES["W-104"]] * 2)

    def test_readings_stay_inside_the_chosen_range(self):
        self.sim.temperature = (2.0, 5.0)
        for _ in range(50):
            self.sim.publish_round()
        values = [float(p) for t, p in self.engine.published if t == warehouse.TOPIC_TEMPERATURE]
        self.assertTrue(all(2.0 <= v <= 5.0 for v in values))

    def test_no_personal_names_or_unregistered_macs(self):
        self.assertEqual(set(BADGES), {"W-101", "W-104", "W-105"})


if __name__ == "__main__":
    unittest.main()
