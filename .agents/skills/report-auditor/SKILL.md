---
name: report-auditor
description: Audit academic, capstone, internship, and technical reports for structure, cover page alignment, Table of Contents accuracy, vocabulary coverage, code snippet validity, figure placeholders, and template matching.
---

# Report Auditor Skill

Use this skill when auditing academic capstone reports, internship reports, or technical documentation.

## Audit Criteria

When inspecting a report document (`.docx` or `.md`), evaluate the following 8 core dimensions:

1. **Page Layout & Margins**: Ensure margins (top, bottom, left, right) are standard (1 inch / ~72pt) and consistent.
2. **Cover Page & Metadata**: Verify presence of Institution Name, Project Title, Department, Laboratory, Academic Year, Student Names/USNs, and External/Internal Guides. Ensure text does not wrap awkwardly onto new lines.
3. **Table of Contents (TOC)**: Check that the TOC is a clean grid/table, matching chapter headings and subtopics without text duplication or overlapping page numbers.
4. **Chapter Headings & Sequence**: Confirm all standard chapters (Chapters 1-5 + References) exist in correct sequential order.
5. **Technical Vocabulary Coverage**: Ensure domain-specific key terms (e.g., microcontrollers, sensors, protocols, frameworks) are rich and accurate across the document.
6. **Code Snippets & Telemetry Logs**: Verify code snippets strictly represent the actual project implementation (e.g., C++ firmware, JS dashboard, real logs) rather than placeholder or unrelated domain code.
7. **Figure & Photo Placeholders**: Confirm all required project figure/photo slots are present with captions and descriptive text.
8. **Deep XML & Residual Purge**: Perform a zip-level XML check across headers, footers, and metadata to guarantee zero residual text from old templates or unrelated domains.

## Reusable Audit Script

Run the automated audit script helper:
```bash
python .agents/skills/report-auditor/scripts/audit_report.py <path_to_docx>
```
