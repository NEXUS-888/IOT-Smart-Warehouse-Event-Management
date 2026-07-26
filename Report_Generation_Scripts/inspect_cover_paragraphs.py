import docx

doc = docx.Document('Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx')

for idx in [16, 17, 18, 19, 20, 21, 22, 23, 24, 25]:
    p = doc.paragraphs[idx]
    print(f"P{idx}: '{p.text}' | align={p.alignment} | style={p.style.name}")
    for r_idx, r in enumerate(p.runs):
        print(f"   Run {r_idx}: '{r.text}' | bold={r.bold} | size={r.font.size}")
