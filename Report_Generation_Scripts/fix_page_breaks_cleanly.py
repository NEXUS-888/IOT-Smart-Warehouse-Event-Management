import docx
import zipfile
import os
import shutil

def fix_document_page_breaks():
    docx_file = 'IoT_Smart_Warehouse_Capstone_Report_FINAL.docx'
    doc = docx.Document(docx_file)

    print("=== APPLYING EXPLICIT PAGE BREAKS TO ALL CHAPTER HEADINGS ===")
    
    # List of headings that MUST start at the top of a fresh new page
    target_headings = [
        "ABSTRACT",
        "TABLE OF CONTENTS",
        "CHAPTER 1:",
        "CHAPTER 2:",
        "CHAPTER 3:",
        "CHAPTER 4:",
        "CHAPTER 5:",
        "REFERENCES"
    ]

    for i, p in enumerate(doc.paragraphs):
        text = p.text.strip()
        # Check if heading
        for th in target_headings:
            if text == th or text.startswith(th):
                p.paragraph_format.page_break_before = True
                print(f"  [OK] Set PageBreakBefore = True on P{i}: '{text}'")

    # Save to clean output
    out_docx = 'IoT_Smart_Warehouse_Capstone_Report_PERFECT_LAYOUT.docx'
    doc.save(out_docx)
    print(f"\nSaved report with clean page breaks to: {out_docx}")

    # Copy over main file if possible
    try:
        shutil.copyfile(out_docx, 'IoT_Smart_Warehouse_Capstone_Report.docx')
        print("Successfully updated IoT_Smart_Warehouse_Capstone_Report.docx")
    except Exception as e:
        print("Notice: Primary file locked, PERFECT_LAYOUT file available:", e)

if __name__ == "__main__":
    fix_document_page_breaks()
