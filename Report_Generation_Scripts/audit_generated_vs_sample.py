import docx

sample = docx.Document('Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx')
gen = docx.Document('IoT_Smart_Warehouse_Capstone_Report_v2.docx')

print(f"Sample Paragraphs: {len(sample.paragraphs)} | Generated Paragraphs: {len(gen.paragraphs)}")
print(f"Sample Tables: {len(sample.tables)} | Generated Tables: {len(gen.tables)}")

mismatches = []

# Check paragraph alignments & styles
for i in range(min(len(sample.paragraphs), len(gen.paragraphs))):
    sp = sample.paragraphs[i]
    gp = gen.paragraphs[i]
    
    s_align = str(sp.alignment)
    g_align = str(gp.alignment)
    
    s_style = sp.style.name
    g_style = gp.style.name
    
    if s_align != g_align:
        mismatches.append(f"P{i} Alignment mismatch: Sample '{s_align}' vs Generated '{g_align}'")
    if s_style != g_style:
        mismatches.append(f"P{i} Style mismatch: Sample '{s_style}' vs Generated '{g_style}'")

# Check Table 0
if sample.tables and gen.tables:
    st0 = sample.tables[0]
    gt0 = gen.tables[0]
    if len(st0.rows) != len(gt0.rows) or len(st0.columns) != len(gt0.columns):
        mismatches.append(f"Table 0 dimension mismatch: Sample ({len(st0.rows)}x{len(st0.columns)}) vs Generated ({len(gt0.rows)}x{len(gt0.columns)})")
    else:
        print("Table 0 dimensions match perfectly!")

if mismatches:
    print(f"\nFound {len(mismatches)} mismatches:")
    for m in mismatches[:10]:
        print("  -", m)
else:
    print("\nPERFECT AUDIT! Zero structural, style, or alignment mismatches found between Sample and Generated docx!")
