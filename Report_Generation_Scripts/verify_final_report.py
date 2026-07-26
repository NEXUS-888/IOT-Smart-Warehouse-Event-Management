import zipfile
import docx

doc_path = 'IoT_Smart_Warehouse_Capstone_Report_FINAL.docx'

print("=== CHECKING ZIP CONTENTS FOR ANY RESIDUAL AI LUNG CANCER TEXT ===")
found_residual = False
with zipfile.ZipFile(doc_path) as z:
    for name in z.namelist():
        content = z.read(name)
        for target in [b"LUNG", b"Lung", b"lung", b"CANCER", b"Cancer", b"cancer", b"DenseNet", b"CT scan", b"radiologist"]:
            if target in content:
                print(f"FAILED: Found '{target.decode()}' in zip entry {name}")
                found_residual = True

if not found_residual:
    print("SUCCESS: 100% CLEAN! Zero residual AI lung cancer text found anywhere in zip archive!")

print("\n=== CHECKING TABLE OF CONTENTS & COVER PAGE ===")
doc = docx.Document(doc_path)
print("Paragraph 11 (Title):", doc.paragraphs[11].text)
print("Paragraph 18 (Students Line 1):", doc.paragraphs[18].text)
print("Paragraph 19 (Students Line 2):", doc.paragraphs[19].text)

print("\n=== TABLE 0 CELL CONTENT AUDIT ===")
t0 = doc.tables[0]
for r_idx, row in enumerate(t0.rows):
    row_strs = []
    for c_idx, cell in enumerate(row.cells):
        cell_p_texts = [p.text.strip() for p in cell.paragraphs if p.text.strip()]
        row_strs.append(f"C{c_idx}('{ ' / '.join(cell_p_texts) }')")
    print(f"Row {r_idx}: " + " | ".join(row_strs))
