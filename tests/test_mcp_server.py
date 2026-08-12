#!/usr/bin/env python3
"""
Automated Test Suite for Python MCP Server & AI Forensic Incident RCA
"""

import sys
import os
import time
import json
import asyncio
import unittest

# Add project root to sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from mcp_server import (
    SOPKnowledgeBase,
    DOC_PATH,
    get_sensor_telemetry_stream,
    search_warehouse_sop_rag,
    analyze_incident_forensics,
    generate_audit_ready_capa_report,
    mcp_app,
    telemetry_buffer,
    buffer_lock,
    on_mqtt_message
)

class DummyMQTTMessage:
    def __init__(self, topic: str, payload: str):
        self.topic = topic
        self.payload = payload.encode('utf-8')

class TestMCPServer(unittest.TestCase):
    def setUp(self):
        self.kb = SOPKnowledgeBase(DOC_PATH)

    def test_01_sop_knowledge_base_loading(self):
        """Verify that warehouse SOP markdown is parsed into discrete sections."""
        self.assertGreater(len(self.kb.sections), 3, "SOP knowledge base should contain at least 4 sections")
        sop_ids = [s["sop_id"] for s in self.kb.sections]
        self.assertIn("SOP-201", sop_ids)
        self.assertIn("SOP-301", sop_ids)
        self.assertIn("SOP-501", sop_ids)
        self.assertIn("SOP-601", sop_ids)

    def test_02_rag_search_relevance(self):
        """Verify that queries match the exact regulatory and operational clauses."""
        # Query 1: Unauthorized removal / theft
        results_theft = self.kb.search("unauthorized removal theft distance drop", top_k=1)
        self.assertTrue(len(results_theft) > 0)
        self.assertEqual(results_theft[0]["sop_id"], "SOP-501")

        # Query 2: Temperature excursion / cold chain
        results_temp = self.kb.search("temperature excursion MKT degradation insulin", top_k=1)
        self.assertTrue(len(results_temp) > 0)
        self.assertEqual(results_temp[0]["sop_id"], "SOP-301")

        # Query 3: Personnel mismatch
        results_mismatch = self.kb.search("worker badge mismatch junior staff", top_k=1)
        self.assertTrue(len(results_mismatch) > 0)
        self.assertEqual(results_mismatch[0]["sop_id"], "SOP-601")

    def test_03_mqtt_telemetry_buffer_ingestion(self):
        """Verify that incoming MQTT telemetry is recorded into the thread-safe buffer."""
        initial_len = len(telemetry_buffer)
        msg1 = DummyMQTTMessage("bkl/Sensor/US1", "28.5")
        on_mqtt_message(None, None, msg1)

        msg2 = DummyMQTTMessage("bkl/Sensor/Temperature", "33.2")
        on_mqtt_message(None, None, msg2)

        self.assertEqual(len(telemetry_buffer), initial_len + 2)
        stream_json = get_sensor_telemetry_stream(topic="US1", limit=5)
        parsed = json.loads(stream_json)
        self.assertEqual(parsed["status"], "ONLINE")
        self.assertGreater(parsed["sample_count"], 0)

    def test_04_analyze_incident_forensics(self):
        """Verify structured Root Cause Analysis generation."""
        res_json = analyze_incident_forensics(
            incident_id="INC-0002",
            incident_type="POSSIBLE_UNAUTHORIZED_REMOVAL",
            shelf="SHELF_1",
            evidence_score=85,
            details="Stock dropped 3cm -> 28cm without worker presence"
        )
        data = json.loads(res_json)
        self.assertEqual(data["incident_id"], "INC-0002")
        self.assertEqual(data["severity"], "CRITICAL")
        self.assertIn("ultrasonic", data["root_cause_summary"].lower())
        self.assertGreater(len(data["mandatory_action_items"]), 0)

    def test_05_generate_audit_ready_capa_report(self):
        """Verify FDA 21 CFR Part 11 compliant report formatting."""
        report = generate_audit_ready_capa_report(
            incident_id="INC-0007",
            incident_type="TASK_PERSONNEL_MISMATCH",
            shelf="SHELF_1",
            details="Assigned W-104, detected W-105",
            worker_id="W-105"
        )
        self.assertIn("FDA 21 CFR PART 11", report)
        self.assertIn("CAPA-INC-0007", report)
        self.assertIn("TASK_PERSONNEL_MISMATCH", report)
        self.assertIn("W-105", report)

    def test_06_mcp_tool_execution(self):
        """Verify that MCP server executes tools asynchronously."""
        async def run_async_test():
            # List tools
            tools = await mcp_app.list_tools()
            tool_names = [t.name for t in tools]
            self.assertIn("get_sensor_telemetry_stream", tool_names)
            self.assertIn("search_warehouse_sop_rag", tool_names)
            self.assertIn("analyze_incident_forensics", tool_names)
            self.assertIn("generate_audit_ready_capa_report", tool_names)

            # Call tool via MCP server
            res = await mcp_app.call_tool(
                "search_warehouse_sop_rag",
                {"query": "Schedule II narcotics theft response"}
            )
            self.assertIsNotNone(res)
            content_text = "".join([c.text for c in res.content if hasattr(c, "text")])
            self.assertIn("SOP-501", content_text)

        asyncio.run(run_async_test())

if __name__ == "__main__":
    unittest.main(verbosity=2)
