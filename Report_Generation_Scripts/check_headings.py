import docx

doc = docx.Document('IoT_Smart_Warehouse_Capstone_Report.docx')

print("=== CHECKING ALL PARAGRAPHS FOR BLANK LINES & CHAPTER POSITIONS ===")
for i, p in enumerate(doc.paragraphs):
    text = p.text.strip()
    if "CHAPTER" in text or "ABSTRACT" in text or "TABLE OF CONTENTS" in text or "REFERENCES" in text:
        print(f"P{i:3d} [HEADING]: '{text[:60]}' | PageBreakBefore={p.paragraph_format.page_break_before}")
    elif text == "":
        # Blank paragraph
        pass
