# PHARMACEUTICAL VAULT STANDARD OPERATING PROCEDURES (SOP)
**Document ID:** SOP-VAULT-2026-V2  
**Effective Date:** 2026-01-01  
**Compliance Standards:** FDA 21 CFR Part 11, DEA Title 21 CFR § 1301.71, USP <1079> Good Storage & Distribution Practices  

> **Example document.** This manual was written for the project and describes a fictional facility. The prototype detects the events and opens incidents. It has no turnstiles, cameras or conveyors and does not send reports to authorities. The prototype runs at room temperature, so its limits are higher than the nominal storage range.

---

## SECTION 1: SYSTEM OVERVIEW & SCOPE
This document outlines the mandatory operational and regulatory guidelines for IoT-monitored high-density pharmaceutical storage vaults. All personnel, autonomous dispatch systems, and robotic/manual pick handlers must comply with these protocols.

---

## SECTION 2: PERMITTED OPERATING RANGES & ENVIRONMENTAL SPECIFICATIONS
### SOP-201: Cold-Chain Environmental Boundaries
1. **Insulin & Vaccine Storage (Bay 1 / Shelf 1):**
   - **Nominal Temperature:** 2.0°C to 8.0°C (35.6°F to 46.4°F).
   - **Warning Threshold (Stage 1 Alert):** > 30.0°C or < 1.0°C.
   - **Critical Excursion (Stage 2 Alarm):** > 32.0°C sustained for ≥ 20 seconds.
   - **Relative Humidity (RH):** 30% to 65% RH.
2. **Controlled Narcotics Storage (Bay 2 / Shelf 2):**
   - **Nominal Temperature:** 15.0°C to 25.0°C (Controlled Room Temperature).
   - **Relative Humidity (RH):** 40% to 60% RH.

---

## SECTION 3: PROTOCOLS FOR ENVIRONMENTAL EXCURSIONS (SPOILAGE RISK)
### SOP-301: Thermal Excursion & Mean Kinetic Temperature (MKT) Protocol
1. **Trigger Condition:** Ambient temperature sensor (`bkl/Sensor/Temperature`) reports > 32.0°C for 20 consecutive seconds.
2. **Immediate Corrective Actions:**
   - Immediately calculate Arrhenius thermal degradation on active vaccine batches (`BATCH-V2026`).
   - If estimated potency drops below 85%, quarantine the entire lot (`STATUS: QUARANTINED`).
   - Physically transfer inventory to Cryogenic Backup Vault #2 within 15 minutes.
   - Dispatch HVAC emergency inspection work order.
3. **Mandatory Documentation:**
   - Log total excursion duration, peak temperature, and integrated MKT in the FDA deviation log.

---

## SECTION 4: PICK-AND-PACK PROCEDURES & WORKER AUTHORIZATION
### SOP-401: Authorized Pick Execution
1. **Pre-requisites:**
   - Valid ERP Task Order generated and assigned to a registered personnel badge (`workerId`).
   - Worker must wear an active BLE Beacon (`bkl/BLE/scan`) registered on the authorized whitelist.
2. **Execution Sequence:**
   - Worker approaches assigned bay (BLE RSSI > -70 dBm within 2 meters).
   - Pick-to-light indicator flashes green on the target shelf.
   - Worker removes requested box quantity within 30 seconds.
   - Ultrasonic depth sensor registers expected distance delta (e.g., 3 cm → 15–28 cm).
   - System registers `AUTHORIZED_PICK` event and decrements inventory balance.
3. **Quantity Deviation (`QUANTITY_MISMATCH`):**
   - **Severity:** WARNING. The assigned worker removed more boxes than the task order allows.
   - Supervisor counts the remaining stock and corrects the task order before the next pick.

---

## SECTION 5: SECURITY ANOMALIES & THEFT PREVENTION (DEA SCHEDULE II)
### SOP-501: Unmonitored / Unauthorized Stock Removal (Possible Physical Theft)
1. **Trigger Condition:** Ultrasonic sensor (`bkl/Sensor/US1` or `US2`) detects a stock decrease (distance delta ≥ 5 cm) with **NO active pick order** assigned and/or **NO registered worker BLE presence** in the bay.
2. **Mandatory Response Protocol:**
   - **Severity:** CRITICAL (Rule Evidence Score: 75–100/100).
   - **Hardware Alarm:** Activate Strobe Red LED (`bkl/LED = on4`) and audible annunciator.
   - **System Actions:**
     1. Lock electronic access turnstiles to Vault Zone A.
     2. Send emergency push notifications to Vault Security and Pharmacy Manager.
     3. Export 60-second synchronized CCTV video footage covering timestamp of ultrasonic drop.
     4. Generate Form DEA-106 (Report of Theft or Loss of Controlled Substances).
     5. Freeze inventory lot balance until physical cycle count verification is completed.

---

## SECTION 6: PERSONNEL MISMATCH PROTOCOL
### SOP-601: Task-Personnel Discrepancy
1. **Trigger Condition:** Physical pick occurs where active BLE worker detected does NOT match the worker assigned to the task order (e.g., Task assigned to `W-104`, but Junior `W-105` performs the pick).
2. **Mandatory Response Protocol:**
   - **Severity:** WARNING (Rule Evidence Score: 50/100).
   - **System Actions:**
     1. Log `TASK_PERSONNEL_MISMATCH` incident.
     2. Send warning alert to Shift Supervisor.
     3. Deduct 10 points from worker accuracy rating (`workerStats`).
     4. Supervisor must countersign the work order before the medicine leaves the packaging zone.
3. **Badge Not Verifiable (`UNVERIFIED_PICK`):**
   - **Severity:** WARNING. A task order was open, but the badge scanner did not report, so nobody can be confirmed.
   - The assigned worker confirms the pick to the Shift Supervisor, and the scanner is inspected.

---

## SECTION 7: EMERGENCY LOCKDOWN & SYSTEM QUARANTINE
### SOP-701: Lockdown Mode Procedures
1. **Trigger Condition:** System operating mode switched to `LOCKDOWN` due to facility security alert or environmental contamination.
2. **Mandatory Response Protocol:**
   - Zero physical movement is permitted on any shelf.
   - Any distance change on Ultrasonic sensors triggers an immediate `RESTRICTED_STOCK_MOVEMENT` Critical Breach.
   - All robotic and conveyor feeders are instantly de-energized.
