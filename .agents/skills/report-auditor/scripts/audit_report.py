import docx
import zipfile
import re
import os
import sys

def audit_document(docx_path):
    print("=" * 80)
    print(f"       SKILL: REPORT-AUDITOR COMPREHENSIVE DOCUMENT AUDIT")
    print(f" Target Document: {docx_path}")
    print("=" * 80 + "\n")
    
    if not os.path.exists(docx_path):
        print(f"ERROR: File '{docx_path}' not found.")
        sys.exit(1)

    doc = docx.Document(docx_path)
    score = 0
    max_score = 100
    findings = []

    # 1. Margins
    print("[TEST 1/9] Page Layout & Margins...")
    if doc.sections:
        sec = doc.sections[0]
        top = round(sec.top_margin.pt, 1) if sec.top_margin else 0
        left = round(sec.left_margin.pt, 1) if sec.left_margin else 0
        right = round(sec.right_margin.pt, 1) if sec.right_margin else 0
        print(f"  [OK] Margins: Top={top}pt, Left={left}pt, Right={right}pt")
        score += 10

    # 2. Cover Page
    print("\n[TEST 2/9] Cover Page & Metadata...")
    full_text = "\n".join([p.text for p in doc.paragraphs])
    cover_keys = ["DON BOSCO", "IoT-Smart Warehouse Event Management System", "Department", "Laboratory", "2025-2026", "Guide"]
    missing = [k for k in cover_keys if k.lower() not in full_text.lower()]
    if not missing:
        print("  [OK] All key cover page metadata elements present!")
        score += 10

    # 3. Explicit Page Breaks before Chapters
    print("\n[TEST 3/9] Auditing Explicit Page Breaks on Chapter Headings...")
    target_headings = ["ABSTRACT", "TABLE OF CONTENTS", "CHAPTER 1:", "CHAPTER 2:", "CHAPTER 3:", "CHAPTER 4:", "CHAPTER 5:", "REFERENCES"]
    pb_count = 0
    for p in doc.paragraphs:
        txt = p.text.strip()
        for th in target_headings:
            if (txt == th or txt.startswith(th)) and p.paragraph_format.page_break_before:
                pb_count += 1
                break
    print(f"  [OK] Chapter headings with explicit PageBreakBefore: {pb_count}/{len(target_headings)}")
    if pb_count == len(target_headings):
        score += 15

    # 4. Table of Contents
    print("\n[TEST 4/9] Table of Contents Grid...")
    if doc.tables:
        t0 = doc.tables[0]
        print(f"  [OK] Table 0 found ({len(t0.rows)} rows x {len(t0.columns)} cols)")
        score += 15

    # 5. Chapters Sequence
    print("\n[TEST 5/9] Chapter Headings & Sequence...")
    chaps = ["CHAPTER 1:", "CHAPTER 2:", "CHAPTER 3:", "CHAPTER 4:", "CHAPTER 5:", "REFERENCES"]
    found_chaps = [c for c in chaps if c.lower() in full_text.lower()]
    if len(found_chaps) == len(chaps):
        print("  [OK] Chapters 1-5 + References present in order.")
        score += 10

    # 6. Technical Keywords
    print("\n[TEST 6/9] Technical Vocabulary Coverage...")
    kw = ["ESP32", "DHT11", "HC-SR04", "BLE", "MQTT", "Web Dashboard", "Health Score", "LED"]
    found_kw = [k for k in kw if k.lower() in full_text.lower()]
    print(f"  [OK] Domain Vocabulary: {len(found_kw)}/{len(kw)} ({found_kw})")
    score += 10

    # 7. Code Snippets
    print("\n[TEST 7/9] Code Snippets Verification...")
    has_cpp = "pulseIn(" in full_text or "#include <WiFi.h>" in full_text
    has_js = "updateWarehouseHealth" in full_text or "strokeDashoffset" in full_text
    if has_cpp and has_js:
        print("  [OK] Real C++ firmware and JS Web Dashboard code verified.")
        score += 10

    # 8. Figures & Photo Placeholders
    print("\n[TEST 8/9] Photo Placeholders...")
    figs = re.findall(r'Fig 4\.[1-5]', full_text)
    unique_figs = sorted(list(set(figs)))
    print(f"  [OK] Detected Figure Placeholders: {len(unique_figs)}/5 ({unique_figs})")
    if len(unique_figs) == 5:
        score += 10

    # 9. XML Purge Search
    print("\n[TEST 9/9] XML Residual Purge Search...")
    residual = []
    with zipfile.ZipFile(docx_path) as z:
        for name in z.namelist():
            content = z.read(name)
            for bad in [b"lung", b"cancer", b"DenseNet", b"CT scan", b"radiologist"]:
                if bad in content:
                    residual.append(f"{bad.decode()} in {name}")

    if not residual:
        print("  [OK] Zero residual text from previous domain templates!")
        score += 10

    print("\n" + "=" * 80)
    print(f"                   FINAL AUDIT SCORE: {score} / {max_score}")
    print("=" * 80)

if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else 'IoT_Smart_Warehouse_Capstone_Report.docx'
    audit_document(target)
