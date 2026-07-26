import docx

doc = docx.Document('Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx')

with open('sample_structure_audit.txt', 'w', encoding='utf-8') as f:
    f.write("=== SECTION MARGINS ===\n")
    for i, s in enumerate(doc.sections):
        f.write(f"Section {i}: Top={s.top_margin.pt if s.top_margin else 'def'}pt, Bottom={s.bottom_margin.pt if s.bottom_margin else 'def'}pt, Left={s.left_margin.pt if s.left_margin else 'def'}pt, Right={s.right_margin.pt if s.right_margin else 'def'}pt, PageW={s.page_width.pt if s.page_width else 'def'}pt, PageH={s.page_height.pt if s.page_height else 'def'}pt\n")

    f.write("\n=== PARAGRAPHS AUDIT (All Paragraphs) ===\n")
    for i, p in enumerate(doc.paragraphs):
        fmt = p.paragraph_format
        align = str(p.alignment)
        sb = fmt.space_before.pt if fmt.space_before else 0
        sa = fmt.space_after.pt if fmt.space_after else 0
        ls = fmt.line_spacing
        style = p.style.name
        runs_info = []
        for r in p.runs:
            fn = r.font.name
            fs = r.font.size.pt if r.font and r.font.size else None
            b = r.bold
            it = r.italic
            runs_info.append(f"Run('{r.text}', font={fn}, size={fs}, bold={b}, italic={it})")
        f.write(f"P{i:3d} | Align={align:12s} | Sb={sb:4.1f} | Sa={sa:4.1f} | Ls={str(ls):5s} | Style={style:12s} | Text='{p.text}'\n")
        if runs_info:
            f.write(f"      Runs: {'; '.join(runs_info)}\n")

    f.write("\n=== TABLES AUDIT ===\n")
    for t_idx, table in enumerate(doc.tables):
        f.write(f"Table {t_idx}: {len(table.rows)} rows, {len(table.columns)} cols\n")
        for r_idx, row in enumerate(table.rows):
            row_str = []
            for c_idx, cell in enumerate(row.cells):
                cell_p_texts = [p.text.strip() for p in cell.paragraphs]
                row_str.append(f"C{c_idx}('{ ' / '.join(cell_p_texts) }')")
            f.write(f"  Row {r_idx:2d}: " + " | ".join(row_str) + "\n")

print("Audit written to sample_structure_audit.txt")
