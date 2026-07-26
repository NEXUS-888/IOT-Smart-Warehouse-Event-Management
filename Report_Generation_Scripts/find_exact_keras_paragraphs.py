import docx

doc = docx.Document('Sample_SIC_AI_B3_Group-Number-Name1-name2-name3-name4-Capstone-Report25-26.docx')

print("=== LOCATING ALL CODE PARAGRAPHS IN SAMPLE DOCX ===")
for i, p in enumerate(doc.paragraphs):
    text = p.text
    if any(k in text for k in ["train_datagen", "flow_from_directory", "categorical_crossentropy", "ImageDataGenerator", "DenseNet121", "Epoch 1/25", "Collect.py", "Create.py", "Train.py", "Out.py", "allowed_classes"]):
        print(f"P{i:3d}: {text[:100]}")
