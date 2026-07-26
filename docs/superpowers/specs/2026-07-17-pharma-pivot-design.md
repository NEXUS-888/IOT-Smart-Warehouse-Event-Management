# Pharma Cold Chain Vault Pivot Design

## Goal
Convert the existing generic "Smart Warehouse" project into a specialized "Pharma Cold Chain Vault" to demonstrate strict medical security and temperature compliance.

## Scope
- Re-theme the Node-RED dashboard UI (tabs, titles, group labels).
- Update the Node.js and Python telemetry simulators to match the medical terminology.
- Validate that the existing correlation engine logic (EMA Smoothing, 15s windowing, restocking logic) continues to work flawlessly under the new terminology.
- **Excluded**: Do NOT touch the ESP32 hardware code (`aurdino_code.ino`), per user request.

## Proposed Changes

### 1. Dashboard (generate_flow.js)
- **Tabs/Global Names:**
  - "Warehouse" -> "Pharma Vault"
  - "Warehouse Summary" -> "Vault Security Summary"
- **Storage Zones:**
  - "Shelf 1 Inventory" -> "Vaccine Storage (2-8°C)"
  - "Shelf 2 Inventory" -> "Controlled Substances Safe"
- **Task Simulation Data:**
  - Mocked active picks to refer to "Moderna Batch" or "Morphine Restock" instead of generic "Item" identifiers.

### 2. Simulators (simulator.js & simulator.py)
- **CLI Interface:**
  - "WAREHOUSE TELEMETRY SIMULATOR" -> "PHARMA VAULT TELEMETRY SIMULATOR"
- **Prompts & Output:**
  - Change "Shelf 1" to "Vaccine Storage" in user prompts (e.g., "[p] - Trigger Authorized Pick Session on Vaccine Storage").

## Architecture & Data Flow
The actual MQTT topics (`bkl/Sensor/US1`, `bkl/Sensor/Temperature`) and underlying logic do not need to change. The thresholds for SPOILAGE_RISK will remain dynamic and configurable via the dashboard UI sliders. 

## Testing Plan
- Run `verify_remediation.js` to ensure the correlation engine logic remains strictly intact after the UI string changes.
- Launch the simulators to verify the new CLI prompts.
- Generate the Node-RED flow (`cla.json`) and verify no Node-RED validation errors occur.
