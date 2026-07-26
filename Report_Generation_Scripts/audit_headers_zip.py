import zipfile

with zipfile.ZipFile('IoT_Smart_Warehouse_Capstone_Report_PERFECT.docx') as z:
    for name in z.namelist():
        if 'header' in name:
            content = z.read(name).decode('utf-8', errors='ignore')
            print(f"=== {name} ===")
            for chunk in content.split('>'):
                if '<w:t' in chunk or '</w:t' in chunk:
                    clean = chunk.split('<')[0]
                    if clean.strip():
                        print("  Text node:", clean.strip())
