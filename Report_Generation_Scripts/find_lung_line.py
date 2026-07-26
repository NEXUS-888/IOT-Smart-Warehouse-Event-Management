import zipfile
import xml.etree.ElementTree as ET

doc_path = 'IoT_Smart_Warehouse_Capstone_Report_FINAL.docx'

with zipfile.ZipFile(doc_path) as z:
    xml_content = z.read('word/document.xml').decode('utf-8', errors='ignore')
    
    for line in xml_content.split('>'):
        if 'lung' in line.lower() or 'cancer' in line.lower():
            print(f"Match line: {line[:120]}")
