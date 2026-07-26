import zipfile
import xml.etree.ElementTree as ET

doc_path = 'IoT_Smart_Warehouse_Capstone_Report_v3.docx'

with zipfile.ZipFile(doc_path) as z:
    for name in z.namelist():
        content = z.read(name)
        if b"LUNG" in content or b"Lung" in content or b"lung" in content or b"CANCER" in content or b"Cancer" in content:
            print(f"WARNING: Found 'Lung/Cancer' still in {name}")
        else:
            if "header" in name:
                print(f"Header file {name} clean!")

# Also check header text in python-docx
import docx
doc = docx.Document(doc_path)
for i, sec in enumerate(doc.sections):
    print(f"Section {i} header text: '{sec.header.paragraphs[0].text if sec.header.paragraphs else ''}'")
