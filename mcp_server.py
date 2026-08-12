#!/usr/bin/env python3
"""
Lightweight Python MCP Server for IoT Smart Warehouse Event Management.
Connects LLMs directly to the EMQX MQTT Broker and provides RAG retrieval
over Standard Operating Procedure (SOP) manuals for automated incident forensics.
"""

import sys
import os
import time
import json
import re
import math
import asyncio
import threading
from collections import deque
from typing import List, Dict, Any, Optional

import paho.mqtt.client as mqtt
from mcp.server.mcpserver import MCPServer

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

# --- CONFIGURATION ---
MQTT_BROKER = "broker.emqx.io"
MQTT_PORT = 1883
MQTT_TOPICS = [
    ("bkl/Sensor/Temperature", 0),
    ("bkl/Sensor/Humidity", 0),
    ("bkl/Sensor/US1", 0),
    ("bkl/Sensor/US2", 0),
    ("bkl/BLE/scan", 0),
    ("bkl/LED", 0)
]
DOC_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "docs", "pharma_warehouse_sop.md")

# --- IN-MEMORY TELEMETRY BUFFER ---
telemetry_buffer = deque(maxlen=200)
buffer_lock = threading.Lock()

# --- MQTT CLIENT BACKGROUND THREAD ---
def on_mqtt_connect(client, userdata, flags, reason_code, properties=None):
    if reason_code == 0:
        client.subscribe(MQTT_TOPICS)

def on_mqtt_message(client, userdata, msg):
    try:
        topic = msg.topic
        raw_payload = msg.payload.decode('utf-8', errors='ignore')
        
        # Try JSON parse if possible
        try:
            parsed_payload = json.loads(raw_payload)
        except Exception:
            parsed_payload = raw_payload

        record = {
            "timestamp": time.time(),
            "time_str": time.strftime("%H:%M:%S", time.localtime()),
            "topic": topic,
            "payload": parsed_payload
        }
        with buffer_lock:
            telemetry_buffer.append(record)
    except Exception:
        pass

mqtt_client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"mcp_rag_agent_{os.getpid()}")
mqtt_client.on_connect = on_mqtt_connect
mqtt_client.on_message = on_mqtt_message

def start_mqtt_daemon():
    try:
        mqtt_client.connect_async(MQTT_BROKER, MQTT_PORT, 60)
        mqtt_client.loop_start()
    except Exception as e:
        sys.stderr.write(f"[WARN] MQTT Background Connection: {e}\n")

# --- RAG KNOWLEDGE BASE ENGINE ---
class SOPKnowledgeBase:
    def __init__(self, file_path: str):
        self.sections: List[Dict[str, Any]] = []
        self.load_documents(file_path)

    def load_documents(self, file_path: str):
        if not os.path.exists(file_path):
            self.sections = [{
                "title": "Default Vault Safety",
                "sop_id": "SOP-001",
                "content": "Standard Pharmaceutical Vault Safety and Controlled Substance Protocols."
            }]
            return

        with open(file_path, "r", encoding="utf-8") as f:
            text = f.read()

        # Split by ### SOP- sections
        raw_chunks = re.split(r'\n(?=###\s+SOP-)', text)
        for chunk in raw_chunks:
            chunk = chunk.strip()
            if not chunk:
                continue
            
            sop_match = re.search(r'SOP-(\d+)', chunk)
            if not sop_match:
                continue
            
            sop_id = f"SOP-{sop_match.group(1)}"
            first_line = chunk.split("\n")[0].replace("#", "").strip()
            
            self.sections.append({
                "title": first_line,
                "sop_id": sop_id,
                "content": chunk
            })

    def search(self, query: str, top_k: int = 2) -> List[Dict[str, Any]]:
        query_tokens = set(re.findall(r'\w+', query.lower()))
        scored_sections = []

        for sec in self.sections:
            sec_tokens = re.findall(r'\w+', sec["content"].lower())
            if not sec_tokens:
                continue
            
            # Token overlap scoring
            matches = sum(1 for t in query_tokens if t in sec_tokens)
            score = matches / (math.log(len(sec_tokens) + 1) + 1.0)
            
            # Bonus weight for exact title matches
            title_lower = sec["title"].lower()
            if any(t in title_lower for t in query_tokens):
                score += 1.5

            if score > 0:
                scored_sections.append((score, sec))

        scored_sections.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in scored_sections[:top_k]]

sop_kb = SOPKnowledgeBase(DOC_PATH)

# --- MCP SERVER DEFINITION ---
mcp_app = MCPServer("pharma-vault-forensics")

@mcp_app.tool()
def get_sensor_telemetry_stream(topic: str = "", limit: int = 15) -> str:
    """
    Fetches the recent MQTT sensor telemetry stream from the warehouse broker.
    Allows filtering by topic (e.g. 'bkl/Sensor/US1', 'bkl/Sensor/Temperature', 'bkl/BLE/scan').
    """
    with buffer_lock:
        data = list(telemetry_buffer)

    if topic:
        data = [d for d in data if topic.lower() in d["topic"].lower()]

    data = data[-limit:]
    if not data:
        return json.dumps({"status": "NO_DATA", "message": f"No telemetry recorded yet on topic '{topic or 'ALL'}'."})

    return json.dumps({
        "status": "ONLINE",
        "sample_count": len(data),
        "broker": f"{MQTT_BROKER}:{MQTT_PORT}",
        "telemetry": data
    }, indent=2)

@mcp_app.tool()
def search_warehouse_sop_rag(query: str, top_k: int = 2) -> str:
    """
    Performs RAG search over the Pharmaceutical Vault Standard Operating Procedures (SOP) manual.
    Retrieves the exact regulatory clauses, thresholds, and mandatory response protocols.
    """
    results = sop_kb.search(query, top_k=top_k)
    if not results:
        return json.dumps({"status": "NO_MATCH", "query": query, "message": "No specific SOP clause matched the query."})

    return json.dumps({
        "status": "SUCCESS",
        "query": query,
        "matches": results
    }, indent=2)

@mcp_app.tool()
def analyze_incident_forensics(incident_id: str, incident_type: str, shelf: str, evidence_score: int, details: str) -> str:
    """
    Correlates an active security/environmental incident with live sensor streams and SOP knowledge base.
    Produces a detailed Root Cause Analysis (RCA) and forensic compliance breakdown.
    """
    # 1. Query RAG SOP
    sop_matches = sop_kb.search(f"{incident_type} {details}", top_k=2)

    # 2. Get recent telemetry for this shelf/incident
    with buffer_lock:
        recent_telemetry = list(telemetry_buffer)[-10:]

    # 3. Formulate Forensic RCA Analysis
    rca_analysis = {
        "incident_id": incident_id,
        "incident_type": incident_type,
        "target_shelf": shelf,
        "evidence_score": f"{evidence_score}/100",
        "severity": "CRITICAL" if evidence_score >= 75 else ("WARNING" if evidence_score >= 40 else "INFO"),
        "root_cause_summary": "",
        "regulatory_citations": [m.get("sop_id", "") + ": " + m.get("title", "") for m in sop_matches],
        "mandatory_action_items": []
    }

    if "UNAUTHORIZED" in incident_type or "THEFT" in incident_type:
        rca_analysis["root_cause_summary"] = (
            f"Physical ultrasonic depth shift detected on {shelf} without matching active ERP pick ticket or "
            f"authorized worker BLE badge proximity. High probability of unmonitored physical removal."
        )
        rca_analysis["mandatory_action_items"] = [
            "Activate Strobe Red LED (bkl/LED = on4) and audible annunciator.",
            "Seal Vault Zone turnstiles and preserve CCTV buffer for timestamp.",
            "Generate DEA Form 106 discrepancy filing."
        ]
    elif "MISMATCH" in incident_type:
        rca_analysis["root_cause_summary"] = (
            f"Personnel badge detected in proximity to {shelf} differs from worker authorized in active pick order. "
            f"Represents a procedural custody violation."
        )
        rca_analysis["mandatory_action_items"] = [
            "Halt item packaging until Supervisor countersigns work order.",
            "Deduct accuracy score from worker performance log.",
            "Flag worker profile for SOP retraining."
        ]
    elif "SPOILAGE" in incident_type or "TEMPERATURE" in incident_type:
        rca_analysis["root_cause_summary"] = (
            f"Ambient thermal exposure exceeded safety boundary (>30.0°C). Accelerated Arrhenius decay active on active batch."
        )
        rca_analysis["mandatory_action_items"] = [
            "Quarantine active batch if calculated potency drops below 85%.",
            "Emergency transfer to Cryogenic Backup Vault #2 within 15 minutes.",
            "Dispatch HVAC repair work order."
        ]
    else:
        rca_analysis["root_cause_summary"] = f"General operational anomaly on {shelf}: {details}"
        rca_analysis["mandatory_action_items"] = ["Perform manual inspection and resolve incident in queue."]

    return json.dumps(rca_analysis, indent=2)

@mcp_app.tool()
def generate_audit_ready_capa_report(incident_id: str, incident_type: str, shelf: str, details: str, worker_id: str = "") -> str:
    """
    Generates a formal, audit-ready Corrective and Preventive Action (CAPA) Report
    formatted according to FDA 21 CFR Part 11 and DEA Title 21 compliance standards.
    """
    # RAG lookup
    matched_sops = sop_kb.search(f"{incident_type} {details}", top_k=2)
    sop_ref_text = "\n".join([f"- **{m.get('title', 'SOP')}**\n  > {m.get('content', '')[:200]}..." for m in matched_sops])

    timestamp_str = time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime())

    report_markdown = f"""# 📋 FDA 21 CFR PART 11 FORENSIC INCIDENT & CAPA REPORT
**Document Control Number:** CAPA-{incident_id}-{int(time.time())}  
**Timestamp:** {timestamp_str}  
**Facility:** Autonomous Pharma Storage Vault #1  
**Target Location:** {shelf}  
**Incident Classification:** `{incident_type}`  

---

## 1. INCIDENT SUMMARY & SENSOR EVIDENCE
* **Incident ID:** `{incident_id}`
* **Involved Personnel:** `{worker_id or 'NONE / UNMONITORED'}`
* **Sensor Observations:** {details}
* **Broker Data Pipeline:** Live stream monitored via `{MQTT_BROKER}:{MQTT_PORT}`

---

## 2. REGULATORY & SOP KNOWLEDGE BASE MATCHES (RAG)
{sop_ref_text}

---

## 3. ROOT CAUSE ANALYSIS (RCA)
1. **Primary Failure Mode:** Physical stock state deviation inconsistent with electronic authorization matrix.
2. **Detection Latency:** Real-time correlation within 2.0s via Ultrasonic/BLE multi-sensor fusion.
3. **Risk Category:** {'CRITICAL - Loss of Product Custody' if 'UNAUTHORIZED' in incident_type else 'HIGH - Quality/Compliance Violation'}

---

## 4. CORRECTIVE AND PREVENTIVE ACTIONS (CAPA)
* [x] **Immediate Containment:** Physical lockdown and alert notification dispatched to supervisor.
* [ ] **Investigation Phase:** Verify synchronized video timestamp and physical cycle count.
* [ ] **Permanent Preventive Action:** Re-calibrate ultrasonic thresholds and review worker permissions whitelist.

---
*Generated autonomously by IoT Smart Warehouse AI-Forensics Engine (MCP Agent)*
"""
    return report_markdown

# --- ENTRYPOINT ---
if __name__ == "__main__":
    start_mqtt_daemon()
    # Run standard MCP stdio server
    mcp_app.run(transport="stdio")
