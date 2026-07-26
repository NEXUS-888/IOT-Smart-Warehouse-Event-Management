import zipfile

docx_file = 'Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx'

with zipfile.ZipFile(docx_file) as z:
    for filename in z.namelist():
        content = z.read(filename)
        if b"CANCER" in content or b"cancer" in content or b"Cancer" in content or b"LUNG" in content or b"Lung" in content:
            print(f"Zip entry '{filename}' contains match!")
            # Print matching snippet
            text = content.decode('utf-8', errors='ignore')
            for chunk in text.split('>'):
                if 'cancer' in chunk.lower() or 'lung' in chunk.lower():
                    print("  Snippet:", chunk[:120])
