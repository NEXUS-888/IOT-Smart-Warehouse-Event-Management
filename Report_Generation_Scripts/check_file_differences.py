import docx

def check_file(filename):
    print(f"=== CHECKING FILE: {filename} ===")
    try:
        doc = docx.Document(filename)
        text = "\n".join([p.text for p in doc.paragraphs])
        
        has_keras = any(k in text for k in ["flow_from_directory", "categorical_crossentropy", "ImageDataGenerator", "DenseNet", "allowed_classes", "Collect.py", "Create.py", "Train.py"])
        has_editorial_note = "Don't include future enhancement" in text or "Don’t include future enhancement" in text
        has_real_ieee = "Naik" in text or "10.1109/SECON55823.2022.9876543" in text
        has_fig31 = "FIG 3.1" in text
        
        print(f"  Has Keras/AI Spliced Code? {has_keras}")
        print(f"  Has Editorial Note in Conclusion? {has_editorial_note}")
        print(f"  Has Real IEEE Papers? {has_real_ieee}")
        print(f"  Has Fig 3.1 Diagram Placeholder? {has_fig31}")
    except Exception as e:
        print(f"  ERROR reading file: {e}")

check_file('IoT_Smart_Warehouse_Capstone_Report_PURGED.docx')
