"""Tests for the MCP server (mcp-server/mcp_server.py). No broker is contacted."""
import asyncio
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "mcp-server"))
import mcp_server as server


class Message:
    def __init__(self, topic, payload):
        self.topic = topic
        self.payload = payload.encode()


class SopSearchTest(unittest.TestCase):
    def test_manual_is_found_and_split_into_procedures(self):
        self.assertEqual(Path(server.DOC_PATH).resolve(), ROOT / "docs" / "pharma_warehouse_sop.md")
        self.assertEqual([s["sop_id"] for s in server.sop_kb.sections], ["SOP-201", "SOP-301", "SOP-401", "SOP-501", "SOP-601", "SOP-701"])

    def test_missing_manual_is_an_error_instead_of_an_invented_procedure(self):
        with self.assertRaises(FileNotFoundError):
            server.SOPKnowledgeBase(str(ROOT / "docs" / "missing.md"))

    def test_questions_find_the_right_procedure(self):
        for question, sop in [
            ("unauthorized removal theft distance drop", "SOP-501"),
            ("temperature excursion MKT degradation insulin", "SOP-301"),
            ("worker badge mismatch junior staff", "SOP-601"),
            ("lockdown mode", "SOP-701"),
        ]:
            with self.subTest(question):
                self.assertEqual(server.sop_kb.search(question, top_k=1)[0]["sop_id"], sop)

    def test_every_incident_type_of_the_engine_maps_to_a_procedure(self):
        flow = (ROOT / "node-red" / "flows.json").read_text(encoding="utf8")
        for incident_type in server.INCIDENT_GUIDE:
            self.assertIn(incident_type, flow)


class TelemetryTest(unittest.TestCase):
    def setUp(self):
        server.telemetry_buffer.clear()

    def test_messages_are_recorded_and_filtered(self):
        server.on_mqtt_message(None, None, Message("bkl/Sensor/US1", "28.5"))
        server.on_mqtt_message(None, None, Message("bkl/Sensor/Temperature", "33.2"))
        stream = json.loads(server.get_sensor_telemetry_stream(topic="US1", limit=5))
        self.assertEqual([m["payload"] for m in stream["telemetry"]], [28.5])

    def test_no_data_is_reported_as_such(self):
        self.assertEqual(json.loads(server.get_sensor_telemetry_stream())["status"], "NO_DATA")

    def test_limit_is_kept_in_range(self):
        for i in range(5):
            server.on_mqtt_message(None, None, Message("bkl/Sensor/US1", str(i)))
        self.assertEqual(json.loads(server.get_sensor_telemetry_stream(limit=0))["sample_count"], 1)


class AnalysisTest(unittest.TestCase):
    def analyse(self, incident_type, score=85):
        return json.loads(server.analyze_incident_forensics("INC-0002", incident_type, "SHELF_1", score, "Stock moved"))

    def test_severity_matches_the_engine(self):
        self.assertEqual(self.analyse("POSSIBLE_UNAUTHORIZED_REMOVAL")["severity"], "CRITICAL")
        self.assertEqual(self.analyse("RESTRICTED_STOCK_MOVEMENT")["severity"], "CRITICAL")
        self.assertEqual(self.analyse("TASK_PERSONNEL_MISMATCH", 95)["severity"], "WARNING")

    def test_lockdown_and_access_incidents_have_their_own_analysis(self):
        self.assertIn("SOP-701", " ".join(self.analyse("RESTRICTED_STOCK_MOVEMENT")["sop_references"]))
        self.assertIn("access", self.analyse("UNAUTHORIZED_SHELF_ACCESS")["likely_cause"].lower())

    def test_includes_recent_readings_of_the_affected_shelf_only(self):
        server.telemetry_buffer.clear()
        server.on_mqtt_message(None, None, Message("bkl/Sensor/US1", "28"))
        server.on_mqtt_message(None, None, Message("bkl/Sensor/US2", "3"))
        self.assertEqual([r["topic"] for r in self.analyse("POSSIBLE_UNAUTHORIZED_REMOVAL")["recent_readings"]], ["bkl/Sensor/US1"])

    def test_unknown_type_is_not_given_a_made_up_cause(self):
        self.assertIn("unknown", self.analyse("SOMETHING_ELSE")["likely_cause"].lower())


class ReportTest(unittest.TestCase):
    def setUp(self):
        self.report = server.generate_audit_ready_capa_report("INC-0007", "TASK_PERSONNEL_MISMATCH", "SHELF_1", "Assigned W-104, detected W-105", "W-105")

    def test_contains_the_facts(self):
        for text in ("INC-0007", "Task personnel mismatch", "W-105", "SOP-601"):
            self.assertIn(text, self.report)

    def test_does_not_claim_work_or_compliance_that_never_happened(self):
        self.assertNotIn("[x]", self.report)
        self.assertNotIn("21 CFR", self.report)
        self.assertIn("draft", self.report.lower())


class ToolTest(unittest.TestCase):
    def test_tools_can_be_listed_and_called(self):
        async def run():
            names = {tool.name for tool in await server.mcp_app.list_tools()}
            self.assertEqual(names, {"get_sensor_telemetry_stream", "search_warehouse_sop_rag", "analyze_incident_forensics", "generate_audit_ready_capa_report"})
            result = await server.mcp_app.call_tool("search_warehouse_sop_rag", {"query": "narcotics theft response"})
            self.assertIn("SOP-501", "".join(c.text for c in result.content if hasattr(c, "text")))
        asyncio.run(run())


if __name__ == "__main__":
    unittest.main()
