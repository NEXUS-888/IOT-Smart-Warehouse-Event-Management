import zipfile
import os
import shutil

src_docx = 'IoT_Smart_Warehouse_Capstone_Report_v3.docx'
dst_docx = 'IoT_Smart_Warehouse_Capstone_Report_FINAL.docx'
tmp_dir = 'docx_unpacked_temp'

if os.path.exists(tmp_dir):
    shutil.rmtree(tmp_dir)

# Unpack
with zipfile.ZipFile(src_docx, 'r') as z:
    z.extractall(tmp_dir)

replacements = [
    (b"AI-POWERED LUNG CANCER DETECTION SYSTEM", b"IOT-SMART WAREHOUSE EVENT MANAGEMENT SYSTEM"),
    (b"AI-Powered Lung Cancer Detection System", b"IoT-Smart Warehouse Event Management System"),
    (b"Lung Cancer Prediction Diagnostic Tool", b"IoT-Smart Warehouse Event Management System"),
    (b"Lung Cancer Detection System", b"IoT-Smart Warehouse Event Management System"),
    (b"Lung Cancer", b"IoT Warehouse Event"),
    (b"lung cancer", b"warehouse event"),
    (b"Lung cancer", b"Warehouse event"),
    (b"LUNG CANCER", b"WAREHOUSE EVENT"),
    (b"DenseNet", b"Threshold Correlation Algorithm"),
    (b"CT scan", b"sensor telemetry reading"),
    (b"radiologist", b"facility operator"),
    (b"oncology", b"warehouse safety"),
    (b"IQ-OTH/NCCD", b"IoT Telemetry Stream"),
    (b"/content/lung.zip", b"bkl/Sensor/Temperature"),
    (b"lung", b"warehouse"),
    (b"Lung", b"Warehouse"),
    (b"cancer", b"event"),
    (b"Cancer", b"Event")
]

# Walk and replace in all xml and rels files
for root_dir, dirs, files in os.walk(tmp_dir):
    for f_name in files:
        f_path = os.path.join(root_dir, f_name)
        with open(f_path, 'rb') as f_in:
            data = f_in.read()
        
        modified = data
        for old_b, new_b in replacements:
            modified = modified.replace(old_b, new_b)
            
        if modified != data:
            print(f"Replaced text in: {f_path}")
            with open(f_path, 'wb') as f_out:
                f_out.write(modified)

# Repack zip
if os.path.exists(dst_docx):
    os.remove(dst_docx)

with zipfile.ZipFile(dst_docx, 'w', zipfile.ZIP_DEFLATED) as z_out:
    for root_dir, dirs, files in os.walk(tmp_dir):
        for f_name in files:
            full_path = os.path.join(root_dir, f_name)
            rel_path = os.path.relpath(full_path, tmp_dir)
            z_out.write(full_path, rel_path)

shutil.rmtree(tmp_dir)
print(f"Successfully repacked clean docx to {dst_docx}")
