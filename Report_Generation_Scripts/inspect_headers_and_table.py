import docx

doc = docx.Document('Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx')

print("=== HEADERS AUDIT ===")
for i, sec in enumerate(doc.sections):
    hdr = sec.header
    print(f"Section {i} header has {len(hdr.paragraphs)} paragraphs:")
    for hp_idx, hp in enumerate(hdr.paragraphs):
        print(f"  P{hp_idx}: '{hp.text}'")
        for r_idx, r in enumerate(hp.runs):
            print(f"    Run {r_idx}: '{r.text}'")

print("\n=== TABLE 0 AUDIT ===")
t0 = doc.tables[0]
for r_idx, row in enumerate(t0.rows):
    for c_idx, cell in enumerate(row.cells):
        print(f"Row {r_idx} Col {c_idx}: {len(cell.paragraphs)} paragraphs")
        for p_idx, p in enumerate(cell.paragraphs):
            print(f"  P{p_idx}: '{p.text}'")
