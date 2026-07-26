import shutil

src = 'IoT_Smart_Warehouse_Capstone_Report_PURGED.docx'
targets = [
    'IoT_Smart_Warehouse_Capstone_Report.docx',
    'IoT_Smart_Warehouse_Capstone_Report_FINAL.docx',
    'IoT_Smart_Warehouse_Capstone_Report_PERFECT.docx',
    'IoT_Smart_Warehouse_Capstone_Report_FIXED.docx'
]

for t in targets:
    try:
        shutil.copyfile(src, t)
        print(f"Successfully updated: {t}")
    except Exception as e:
        print(f"Notice: Could not update {t}: {e}")
