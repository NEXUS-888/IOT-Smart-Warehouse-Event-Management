# Graph Report - IOT-Smart Warehouse Event Management  (2026-07-15)

## Corpus Check
- 53 files · ~166,944 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 863 nodes · 1055 edges · 72 communities (62 shown, 10 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- PDF Bounding Box Height Checks & Tests
- PDF Bounding Box Verification Tests
- Base Schema XML Validation
- PowerPoint Text Replacement & Overflow
- DOCX Schema Validation & Formatting
- DOCX Tracked Changes & Redlining
- PPTX Slide Layout & Master Validation
- PowerPoint Text Extraction & Overlaps
- PowerPoint Shape Dimensions & Bullets
- PDF Form Field Info & Auto-Filling
- PowerPoint Shape Wrapping & Overflow Estimate
- OOXML Base Document Validators
- Office Document Pack & HTML Export
- Office Document Unpack & Safety Checks
- HTML-to-PPTX Generation via Puppeteer/Chromium
- PowerPoint Slide Reordering & Rearranging
- Slide Thumbnail Generation & Grid Layout
- Frontend & Modern JS Coding Guidelines
- Smart Warehouse IoT System Components
- Office File Advanced Reference Guides
- 2slides Presentation Download Service
- C Programming & Node.js Server Best Practices
- 2slides Audio Narration Generation
- 2slides Presentation Generation
- 2slides Presentation Job Status API
- 2slides Theme Search API
- OOXML Schema Validation Errors
- 2slides Custom Slides Creator
- PowerPoint Text Shape Positioning
- PowerPoint Paragraph Properties Extraction
- Samsung Innovation Campus Title Info
- PowerPoint Shape Inventory Export
- IoT Smart Warehouse Operations Dashboard
- 2slides Integration Suite Documentation
- PPT Slide JavaScript Reader
- Don Bosco Institute Academic Affiliations
- PDF Validation Image Builder
- OOXML Relationship ID Schema Checks
- SmartThings Edition Branding Assets
- Graphify Infrastructure & Workflow Configuration
- Agent UI Design Evolving Guidelines
- Conclusion Slide Visuals
- PDF Official License
- PPTX Official License
- Q&A Slide Visual Resource
- 2slides Presentation Generation
- PDF Processing Guide
- Modern JavaScript Patterns
- MCP Tool Details
- 2slides Pricing & Credit Information
- PPTX creation, editing, and analysis
- save_inventory
- Office Open XML Technical Reference for PowerPoint
- Step 1: Visual Analysis (REQUIRED)
- Presentation Structure
- Endpoints
- SKILL.md
- Modern JavaScript Patterns
- Example Cost Calculations
- Creating a new PowerPoint presentation **without a template**
- Raw XML access
- Ui Skills
- Best Practices
- Slide Operations
- graphify.md
- graphify.md

## God Nodes (most connected - your core abstractions)
1. `BaseSchemaValidator` - 25 edges
2. `parse_xml()` - 20 edges
3. `2slides Presentation Generation` - 20 edges
4. `ShapeData` - 19 edges
5. `Node.js Best Practices` - 19 edges
6. `2slides Pricing & Credit Information` - 16 edges
7. `extract_text_inventory()` - 13 edges
8. `Modern JavaScript Patterns` - 13 edges
9. `get_bounding_box_messages()` - 12 edges
10. `TestGetBoundingBoxMessages` - 12 edges

## Surprising Connections (you probably didn't know these)
- `main()` --indirect_call--> `PPTXSchemaValidator`  [INFERRED]
  .agents/skills/pptx-official/ooxml/scripts/validate.py → .agents/skills/pptx-official/ooxml/scripts/validation/pptx.py
- `main()` --indirect_call--> `RedliningValidator`  [INFERRED]
  .agents/skills/pptx-official/ooxml/scripts/validate.py → .agents/skills/pptx-official/ooxml/scripts/validation/redlining.py
- `DOCXSchemaValidator` --uses--> `BaseSchemaValidator`  [INFERRED]
  .agents/skills/pptx-official/ooxml/scripts/validation/docx.py → .agents/skills/pptx-official/ooxml/scripts/validation/base.py
- `PPTXSchemaValidator` --uses--> `BaseSchemaValidator`  [INFERRED]
  .agents/skills/pptx-official/ooxml/scripts/validation/pptx.py → .agents/skills/pptx-official/ooxml/scripts/validation/base.py
- `apply_replacements()` --calls--> `extract_text_inventory()`  [INFERRED]
  .agents/skills/pptx-official/scripts/replace.py → .agents/skills/pptx-official/scripts/inventory.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Academic and Industry Collaboration Program** — unpacked_ppt_docprops_thumbnail_dbit, unpacked_ppt_docprops_thumbnail_samsung_innovation_campus, unpacked_ppt_docprops_thumbnail_sic_ai_course [EXTRACTED 1.00]
- **Samsung Innovation Campus Smart Things Edition Branding** — unpacked_ppt_ppt_media_image1_banner, unpacked_ppt_ppt_media_image1_samsung_innovation_campus, unpacked_ppt_ppt_media_image1_smartthings_edition [EXTRACTED 1.00]
- **IoT Event Management Ingestion Pipeline** — unpacked_ppt_ppt_media_image5_esp32_edge_node, unpacked_ppt_ppt_media_image5_mqtt_broker, unpacked_ppt_ppt_media_image5_node_red_backend [EXTRACTED 1.00]
- **ESP32 Edge Sensors and Trackers** — unpacked_ppt_ppt_media_image5_dht11_sensor, unpacked_ppt_ppt_media_image5_hc_sr04_sensor, unpacked_ppt_ppt_media_image5_ble_tracking_module [EXTRACTED 1.00]
- **Node-RED Backend Components** — unpacked_ppt_ppt_media_image5_flow_editor, unpacked_ppt_ppt_media_image5_state_correlation_engine, unpacked_ppt_ppt_media_image5_real_time_dashboard, unpacked_ppt_ppt_media_image5_warehouse_rules_logic [EXTRACTED 1.00]
- **Warehouse Telemetry Flow** — unpacked_ppt_ppt_media_image6_environmental_tracking, unpacked_ppt_ppt_media_image6_inventory_status, unpacked_ppt_ppt_media_image6_asset_staff_logs [EXTRACTED 1.00]

## Communities (72 total, 10 thin omitted)

### Community 0 - "PDF Bounding Box Height Checks & Tests"
Cohesion: 0.06
Nodes (35): bleFuncCode, bleHeartbeatCode, bleRecvCode, bleRegCode, bleRemCode, brokenWires, correlationCode, dedupEmailCode (+27 more)

### Community 1 - "PDF Bounding Box Verification Tests"
Cohesion: 0.13
Nodes (14): get_bounding_box_messages(), RectAndField, Test that entry box height is checked against font size, Helper to create a JSON stream from data, Test that adequate entry box height passes, Test that default font size is used when not specified, Test case with no bounding box intersections, Test that missing entry_text doesn't cause height check (+6 more)

### Community 2 - "Base Schema XML Validation"
Cohesion: 0.11
Nodes (12): BaseSchemaValidator, Run all validation checks and return True if all pass., Validate that all XML files are well-formed., Validate that namespace prefixes in Ignorable attributes are declared., Validate that all .rels files properly reference files and that all files are re, Base validator with common validation logic for document files., Determine the appropriate schema path for an XML file., Remove attributes and elements not in allowed namespaces. (+4 more)

### Community 3 - "PowerPoint Text Replacement & Overflow"
Cohesion: 0.14
Nodes (20): apply_font_properties(), apply_paragraph_properties(), apply_replacements(), check_duplicate_keys(), clear_paragraph_bullets(), detect_frame_overflow(), main(), Any (+12 more)

### Community 4 - "DOCX Schema Validation & Formatting"
Cohesion: 0.13
Nodes (12): main(), DOCXSchemaValidator, Validate that w:t elements are not within w:del elements.         For some reas, Extract a zip archive without allowing members to escape destination., Count the number of paragraphs in the unpacked document., Count the number of paragraphs in the original docx file., Validate that w:delText elements are not within w:ins elements.         w:delTe, Compare paragraph counts between original and new document. (+4 more)

### Community 5 - "DOCX Tracked Changes & Redlining"
Cohesion: 0.15
Nodes (10): Validator for tracked changes in Word documents., Generate detailed word-level differences using git word diff., Extract a zip archive without allowing members to escape destination., Generate word diff using git with character-level precision., Remove tracked changes authored by Claude from the XML root., Extract text content from Word XML, preserving paragraph structure.          E, Validator for tracked changes in Word documents., Main validation method that returns True if valid, False otherwise. (+2 more)

### Community 6 - "PPTX Slide Layout & Master Validation"
Cohesion: 0.20
Nodes (8): PPTXSchemaValidator, Validator for PowerPoint presentation XML files against XSD schemas., Check if a value has the general structure of a UUID., Validate that sldLayoutId elements in slide masters reference valid slide layout, Validate that each slide has exactly one slideLayout reference., Validate that each notesSlide file is referenced by only one slide., Run all validation checks and return True if all pass., Validate that ID attributes that look like UUIDs contain only hex values.

### Community 7 - "PowerPoint Text Extraction & Overlaps"
Cohesion: 0.19
Nodes (15): calculate_overlap(), detect_overlaps(), extract_text_inventory(), main(), InventoryData, Save inventory to JSON file with proper formatting.      Converts ShapeData ob, Resolve a CLI path under the current workspace., Main entry point for command-line usage. (+7 more)

### Community 8 - "PowerPoint Shape Dimensions & Bullets"
Cohesion: 0.15
Nodes (9): Any, Initialize from a PowerPoint paragraph object.          Args:             par, Convert EMUs (English Metric Units) to inches., Get slide dimensions from slide object.          Args:             slide: Sli, Extract default font size from slide layout for a placeholder shape., Initialize from a PowerPoint shape object.          Args:             shape:, Get default font size from theme text styles or use conservative default., Calculate if shape overflows the slide boundaries. (+1 more)

### Community 9 - "PDF Form Field Info & Auto-Filling"
Cohesion: 0.21
Nodes (11): get_field_info(), get_full_annotation_field_id(), make_field_dict(), write_field_info(), fill_pdf_fields(), validation_error_for_field_value(), fill_pdf_form(), Transform bounding box from image coordinates to PDF coordinates (+3 more)

### Community 10 - "PowerPoint Shape Wrapping & Overflow Estimate"
Cohesion: 0.17
Nodes (9): Path, Data structure for shape properties extracted from a PowerPoint shape., Convert inches to pixels at given DPI., Get the font file path for a given font name.          Args:             font, Get usable width and height in pixels after accounting for margins., Wrap a single line of text to fit within max_width_px., Estimate if text overflows the shape bounds using PIL text measurement., Check if shape has any issues (overflow, overlap, or warnings). (+1 more)

### Community 11 - "OOXML Base Document Validators"
Cohesion: 0.20
Nodes (8): hardened_xml_parser(), parse_xml(), Base validator with common validation logic for document files., Validate that specific IDs are unique according to OOXML requirements., Validate that all content files are properly declared in [Content_Types].xml., Validator for Word document XML files against XSD schemas., Validation modules for Word document processing., Validator for PowerPoint presentation XML files against XSD schemas.

### Community 12 - "Office Document Pack & HTML Export"
Cohesion: 0.28
Nodes (12): condense_xml(), copy_tree_contents(), main(), pack_document(), Path, Validate document by converting to HTML with soffice., Strip unnecessary whitespace and remove comments., Resolve a CLI path under the current workspace. (+4 more)

### Community 13 - "Office Document Unpack & Safety Checks"
Cohesion: 0.38
Nodes (12): extract_archive_safely(), _extract_member(), _is_safe_destination(), _is_zip_symlink(), main(), pretty_print_xml(), Path, Resolve a CLI path under the current workspace. (+4 more)

### Community 14 - "HTML-to-PPTX Generation via Puppeteer/Chromium"
Cohesion: 0.26
Nodes (11): addBackground(), addElements(), { chromium }, extractSlideData(), getBodyDimensions(), html2pptx(), path, IMPORTANT: PptxGenJS/PowerPoint doesn't properly support inset shadows (+3 more)

### Community 15 - "PowerPoint Slide Reordering & Rearranging"
Cohesion: 0.24
Nodes (11): delete_slide(), duplicate_slide(), main(), Delete a slide from the presentation., Move a slide from one position to another., Create a new presentation with slides from template in specified order.      A, Resolve a CLI path under the current workspace., Duplicate a slide in the presentation. (+3 more)

### Community 16 - "Slide Thumbnail Generation & Grid Layout"
Cohesion: 0.24
Nodes (11): convert_to_images(), create_grid(), create_grids(), create_hidden_slide_placeholder(), get_placeholder_regions(), main(), Create placeholder image for hidden slides., Extract ALL text regions from the presentation.      Returns a tuple of (place (+3 more)

### Community 17 - "Frontend & Modern JS Coding Guidelines"
Cohesion: 0.06
Nodes (34): Frontend Development Patterns Skill, List Virtualization, Lexical this in Arrow Functions, Debouncing and Throttling, Lazy Evaluation with Generators, Async/Await vs Promises, Pure Functions & Immutability, Modern JavaScript Patterns Skill (+26 more)

### Community 18 - "Smart Warehouse IoT System Components"
Cohesion: 0.22
Nodes (11): Smart Warehouse System Architecture Diagram, BLE Tracking Module, DHT11 Sensor, ESP32 Edge Node, Node-RED Flow Editor, HC-SR04 Ultrasonic Sensor, MQTT Broker Cloud Message Bus, Node-RED Automation Backend (+3 more)

### Community 19 - "Office File Advanced Reference Guides"
Cohesion: 0.05
Nodes (42): PDF Forms Filling Guide, Non-fillable PDF Forms Workflow, PptxGenJS Hex Color Requirement, HTML to PPTX Constraints, PPTX Creation, Editing, and Analysis, Adding Charts, Adding Images, Adding Shapes (+34 more)

### Community 20 - "2slides Presentation Download Service"
Cohesion: 0.31
Nodes (9): download_slides_pages_voices(), get_api_key(), main(), Resolve a CLI path under the current workspace., Get API key from environment variable., Download slides pages and voice narrations as a ZIP archive.      Args:, safe_user_path(), validate_job_id() (+1 more)

### Community 21 - "C Programming & Node.js Server Best Practices"
Cohesion: 0.04
Nodes (46): C Pro Skill, Embedded Systems Constraints, C Memory Management, Event Loop Non-blocking Principle, Framework Selection Decision, Layered Architecture, Boundary Validation Principle, 10. Decision Checklist (+38 more)

### Community 22 - "2slides Audio Narration Generation"
Cohesion: 0.31
Nodes (8): generate_narration(), get_api_key(), list_voices(), main(), Any, Print available voices., Get API key from environment variable., Generate AI voice narration for slides.      Args:         job_id: Job ID fro

### Community 23 - "2slides Presentation Generation"
Cohesion: 0.36
Nodes (8): create_like_this(), generate_slides(), get_api_key(), main(), Any, Generate slides matching a reference image style (Nano Banana Pro).      Args:, Get API key from environment variable., Generate slides from user input.      Args:         user_input: Content to co

### Community 24 - "2slides Presentation Job Status API"
Cohesion: 0.33
Nodes (8): get_api_key(), get_job_status(), main(), Any, Get API key from environment variable., Get the status of a slide generation job.      Args:         job_id: Job ID f, validate_api_url(), validate_job_id()

### Community 25 - "2slides Theme Search API"
Cohesion: 0.33
Nodes (8): format_theme(), get_api_key(), main(), Any, Get API key from environment variable., Search for themes.      Args:         query: Search query (required keyword), Format a theme object for display., search_themes()

### Community 26 - "OOXML Schema Validation Errors"
Cohesion: 0.25
Nodes (5): Extract a zip archive without allowing members to escape destination., Validate a single XML file against XSD schema, comparing with original., Validate XML files against XSD schemas, showing only new errors compared to orig, Get XSD validation errors from a single file in the original document., safe_extract_all()

### Community 27 - "2slides Custom Slides Creator"
Cohesion: 0.38
Nodes (6): create_pdf_slides(), get_api_key(), main(), Any, Get API key from environment variable., Generate custom-designed slides from text with optional design specifications.

### Community 28 - "PowerPoint Text Shape Positioning"
Cohesion: 0.04
Nodes (46): 1. For Large PDFs, 2. For Text Extraction, 3. For Image Extraction, 4. For Form Filling, 5. Memory Management, Advanced Command-Line Operations, Advanced Encryption, Advanced Image Conversion (+38 more)

### Community 29 - "PowerPoint Paragraph Properties Extraction"
Cohesion: 0.29
Nodes (5): ParagraphData, Data structure for paragraph properties extracted from a PowerPoint paragraph., Convert to dictionary for JSON serialization, excluding None values., Calculate paragraphs from the shape's text frame., ParagraphDict

### Community 30 - "Samsung Innovation Campus Title Info"
Cohesion: 0.48
Nodes (7): Don Bosco Institute of Technology, Department of Computer Science and Engineering, Dr. Venugeetha Y, Mr. Kiran, Samsung Innovation Campus, SIC-AI Course Batch 3, Project Presentation Title Slide

### Community 31 - "PowerPoint Shape Inventory Export"
Cohesion: 0.33
Nodes (5): get_inventory_as_dict(), Convert to dictionary for JSON serialization., Extract text inventory and return as JSON-serializable dictionaries.      This, InventoryDict, ShapeDict

### Community 32 - "IoT Smart Warehouse Operations Dashboard"
Cohesion: 0.47
Nodes (6): Asset & Staff Logs Module, BLE Beacon Presence Tracking, IoT Smart Warehouse Operations Analytics Dashboard, Distance Sensor Monitoring, Environmental Tracking Module, Inventory Status Module

### Community 33 - "2slides Integration Suite Documentation"
Cohesion: 0.20
Nodes (11): 2slides MCP Integration Guide, 2slides Python Requirements, 2slides PPT Generator Skill, 2slides API Reference, Authentication, Base URL, Credit Costs, Download URL Expiration (+3 more)

### Community 34 - "PPT Slide JavaScript Reader"
Cohesion: 0.40
Nodes (4): files, fs, path, slidesDir

### Community 35 - "Don Bosco Institute Academic Affiliations"
Cohesion: 0.70
Nodes (5): Don Bosco Institute of Technology Banner Image, Department of CS&E, Don Bosco Institute of Technology, Visvesvaraya Technological University, Wayanamac Education Trust

### Community 38 - "SmartThings Edition Branding Assets"
Cohesion: 1.00
Nodes (3): Samsung Innovation Campus Banner, Samsung Innovation Campus, SmartThings Edition

### Community 49 - "2slides Presentation Generation"
Cohesion: 0.05
Nodes (44): 1. Content-Based Generation, 2. Reference Image Generation, 2slides Presentation Generation, 3. Custom PDF Generation, 4. Document Summarization, 5. Voice Narration, 6. Download Export, 7. Theme Search (+36 more)

### Community 50 - "PDF Processing Guide"
Cohesion: 0.07
Nodes (29): Add Watermark, Advanced Table Extraction, Basic PDF Creation, Command-Line Tools, Common Tasks, Create PDF with Multiple Pages, Extract Images, Extract Metadata (+21 more)

### Community 51 - "Modern JavaScript Patterns"
Cohesion: 0.08
Nodes (24): 1. Array Methods, 1. Arrow Functions, 1. Promises, 2. Async/Await, 2. Destructuring, 2. Higher-Order Functions, 3. Composition and Piping, 3. Spread and Rest Operators (+16 more)

### Community 52 - "MCP Tool Details"
Cohesion: 0.09
Nodes (23): API Key Issues, GitHub Repository, HTTP Mode Issues, Installation & Configuration, jobs_get, MCP Integration Guide, MCP Tool Details, Mode 1: Streamable HTTP Protocol (Recommended) (+15 more)

### Community 53 - "2slides Pricing & Credit Information"
Cohesion: 0.12
Nodes (16): 2slides Pricing & Credit Information, Best Practices for Credit Management, Checking Your Credit Balance, Common Questions, Credit Costs by Feature, Credit Expiration, Credit Packages, Credit System Overview (+8 more)

### Community 54 - "PPTX creation, editing, and analysis"
Cohesion: 0.17
Nodes (12): Code Style Guidelines, Converting Slides to Images, Creating a new PowerPoint presentation **using a template**, Creating Thumbnail Grids, Dependencies, Editing an existing PowerPoint presentation, Limitations, Overview (+4 more)

### Community 55 - "save_inventory"
Cohesion: 0.33
Nodes (7): collect_shapes_with_absolute_positions(), is_valid_shape(), A shape with its absolute position on the slide., Check if a shape contains meaningful text content., Recursively collect all shapes with valid text, calculating absolute positions., ShapeWithPosition, BaseShape

### Community 56 - "Office Open XML Technical Reference for PowerPoint"
Cohesion: 0.22
Nodes (9): XML Schema Compliance, Before Packing, Always:, Common Errors to Avoid, Common Template Duplication Pitfalls:, File Updates, Office Open XML Technical Reference for PowerPoint, Schema Compliance, Technical Guidelines (+1 more)

### Community 57 - "Step 1: Visual Analysis (REQUIRED)"
Cohesion: 0.22
Nodes (8): Automated intersection check, Fillable fields, Manual image inspection, Non-fillable fields, Step 1: Visual Analysis (REQUIRED), Step 2: Create fields.json and validation images (REQUIRED), Step 3: Validate Bounding Boxes (REQUIRED), Step 4: Add annotations to the PDF

### Community 58 - "Presentation Structure"
Cohesion: 0.22
Nodes (9): Basic Slide Structure, Images, Lists, Presentation Structure, Shapes, Slide Layouts, Tables, Text Box / Shape with Text (+1 more)

### Community 59 - "Endpoints"
Cohesion: 0.25
Nodes (8): 1. Generate Slides, 2. Create Like This (Reference Image), 3. Create PDF Slides, 4. Generate Narration, 5. Download Slides Pages and Voices, 6. Search Themes, 7. Get Job Status, Endpoints

### Community 60 - "SKILL.md"
Cohesion: 0.25
Nodes (7): Approach, Do not use this skill when, Focus Areas, Instructions, Limitations, Output, Use this skill when

### Community 61 - "Modern JavaScript Patterns"
Cohesion: 0.29
Nodes (6): Do not use this skill when, Instructions, Limitations, Modern JavaScript Patterns, Resources, Use this skill when

### Community 62 - "Example Cost Calculations"
Cohesion: 0.33
Nodes (6): Example Cost Calculations, Scenario 1: Quick Business Presentation, Scenario 2: Branded Marketing Deck, Scenario 3: Training Presentation with Audio, Scenario 4: High-Resolution Portfolio, Scenario 5: Complete Package

### Community 63 - "Creating a new PowerPoint presentation **without a template**"
Cohesion: 0.33
Nodes (6): Color Palette Selection, Creating a new PowerPoint presentation **without a template**, Design Principles, Layout Tips, Visual Details Options, Workflow

### Community 64 - "Raw XML access"
Cohesion: 0.33
Nodes (6): Key file structures, Raw XML access, Reading and analyzing content, Text extraction, Typography and color extraction, Unpacking a file

### Community 65 - "Ui Skills"
Cohesion: 0.33
Nodes (5): Instructions, Limitations, Overview, Ui Skills, When to Use This Skill

### Community 66 - "Best Practices"
Cohesion: 0.40
Nodes (5): Best Practices, Choosing Sync vs Async Mode, Content Formatting, Language Support, Theme Selection

### Community 67 - "Slide Operations"
Cohesion: 0.40
Nodes (5): Adding a New Slide, Deleting a Slide, Duplicating a Slide, Reordering Slides, Slide Operations

## Knowledge Gaps
- **351 isolated node(s):** `{ chromium }`, `path`, `sharp`, `fs`, `flow` (+346 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `HTML to PowerPoint Guide` connect `Office File Advanced Reference Guides` to `SKILL.md`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Why does `PDF Processing Guide` connect `PDF Processing Guide` to `Office File Advanced Reference Guides`, `PowerPoint Text Shape Positioning`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Why does `BaseSchemaValidator` connect `Base Schema XML Validation` to `DOCX Schema Validation & Formatting`, `OOXML Relationship ID Schema Checks`, `PPTX Slide Layout & Master Validation`, `OOXML Base Document Validators`, `OOXML Schema Validation Errors`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `BaseSchemaValidator` (e.g. with `DOCXSchemaValidator` and `PPTXSchemaValidator`) actually correct?**
  _`BaseSchemaValidator` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Are the 5 inferred relationships involving `Node.js Best Practices` (e.g. with `Event Loop Non-blocking Principle` and `Framework Selection Decision`) actually correct?**
  _`Node.js Best Practices` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `{ chromium }`, `path`, `sharp` to the rest of the system?**
  _351 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PDF Bounding Box Height Checks & Tests` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._