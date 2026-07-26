import zipfile

with zipfile.ZipFile('Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx') as z:
    for name in z.namelist():
        content = z.read(name)
        if b"LUNG" in content or b"Lung" in content or b"lung" in content or b"CANCER" in content or b"Cancer" in content:
            print(f"Found 'Lung/Cancer' in zip file entry: {name}")
