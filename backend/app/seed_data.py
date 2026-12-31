import json
from sqlalchemy.orm import Session

from app.audit import append_audit_log
from app.auth import hash_secret
from app.models import Product, RegulatoryClause, User


def seed_database(db: Session):
    # 1. Seed Users (Engineer, QA/Regulatory Lead, Admin)
    if db.query(User).count() == 0:
        users = [
            User(
                email="engineer@medlabel.io",
                full_name="Labeling Engineer",
                role="engineer",
                title="Senior Labeling Systems Engineer",
                password_hash=hash_secret("medlabel123"),
                pin_hash=hash_secret("1234"),
            ),
            User(
                email="qa@medlabel.io",
                full_name="QA / Regulatory Lead",
                role="qa_lead",
                title="Quality Assurance & Regulatory Affairs",
                password_hash=hash_secret("medlabel123"),
                pin_hash=hash_secret("2026"),
            ),
            User(
                email="admin@medlabel.io",
                full_name="Manufacturing Admin",
                role="admin",
                title="Manufacturing Release Director",
                password_hash=hash_secret("medlabel123"),
                pin_hash=hash_secret("9999"),
            ),
        ]
        db.add_all(users)
        db.commit()

        append_audit_log(
            db,
            actor="SYSTEM",
            role="system",
            action="SYSTEM_INITIALIZED",
            entity_type="Platform",
            entity_id="MedLabel-Guardian",
            details={"message": "Seeded RBAC users, PLM product master, and regulatory knowledge base"},
        )

    # 2. Seed PLM Product Master
    if db.query(Product).count() == 0:
        products = [
            Product(
                sku="SKU-CS-402",
                name="CardioStent Pro",
                item_type="Surgical Implant",
                device_class="Class III",
                gtin="08901234560017",
                lot_number="LOT2026A04",
                expiry_date="2029-12-31",
                storage_temp="25°C",
                dimensions="3.0 mm x 18 mm",
                sterilization="STERILE | EO",
                ce_notified_body="CE 0123",
                manufacturer="ApexMed Devices Pvt Ltd",
                markets_json=json.dumps(["EU", "US", "JP"]),
                languages_json=json.dumps(["EN", "DE", "FR", "JA"]),
                baseline_warning="Single use only. Store below 25°C in a dry place. Sterilized using ethylene oxide (EO). Do not use if package is damaged.",
            ),
            Product(
                sku="SKU-VC-108",
                name="VascuCath Mini",
                item_type="Surgical Catheter",
                device_class="Class IIb",
                gtin="08901234560024",
                lot_number="LOT2026B11",
                expiry_date="2028-06-30",
                storage_temp="30°C",
                dimensions="1.8 mm x 120 mm",
                sterilization="STERILE | R",
                ce_notified_body="CE 0123",
                manufacturer="ApexMed Devices Pvt Ltd",
                markets_json=json.dumps(["EU", "US", "CN"]),
                languages_json=json.dumps(["EN", "DE", "ZH"]),
                baseline_warning="For intravascular use only. Store below 30°C. Do not resterilize. Consult instructions for use.",
            ),
            Product(
                sku="SKU-IF-210",
                name="InsuFlow Precision Pen",
                item_type="Syringe / Injection Pen",
                device_class="Class IIa",
                gtin="08901234560031",
                lot_number="LOT2026C07",
                expiry_date="2028-09-30",
                storage_temp="2°C–8°C",
                dimensions="4.0 mm x 32G",
                sterilization="STERILE | A",
                ce_notified_body="CE 0482",
                manufacturer="ApexMed Devices Pvt Ltd",
                markets_json=json.dumps(["EU", "US", "JP", "CN"]),
                languages_json=json.dumps(["EN", "DE", "FR", "JA", "ZH"]),
                baseline_warning="Store between 2°C and 8°C. Do not freeze. Single patient use only.",
            ),
            Product(
                sku="SKU-GL-512",
                name="GlucoSense Test Strips",
                item_type="Glucose / Diagnostic",
                device_class="Class IIa",
                gtin="08901234560048",
                lot_number="LOT2026G12",
                expiry_date="2028-11-30",
                storage_temp="2°C–30°C",
                dimensions="50 Strips / Vial",
                sterilization="NON-STERILE",
                ce_notified_body="CE 0123",
                manufacturer="ApexMed Diagnostics",
                markets_json=json.dumps(["EU", "US"]),
                languages_json=json.dumps(["EN", "DE", "FR"]),
                baseline_warning="In-vitro diagnostic use only. Store between 2°C and 30°C in a dry place. Keep vial tightly closed.",
            ),
        ]
        db.add_all(products)
        db.commit()

    # 3. Seed Regulatory Clauses (RAG Knowledge Base)
    if db.query(RegulatoryClause).count() == 0:
        clauses = [
            RegulatoryClause(
                clause_code="EU MDR Annex I §23.2",
                authority="EU MDR 2017/745",
                title="Information on the Label — Storage & Handling Conditions",
                text="The label shall bear any special storage and/or handling conditions applicable to the device, including upper and lower temperature limits expressed clearly with numeric values and SI units (°C).",
                keywords="temperature storage handling limit °C warning label",
                market="EU",
            ),
            RegulatoryClause(
                clause_code="EU MDR Annex I §23.4",
                authority="EU MDR 2017/745",
                title="Warnings, Precautions, and Sterility",
                text="Warnings and precautions to be taken that need to be brought to the immediate attention of the user of the device shall be clearly indicated on the label, including single-use and sterilization method (STERILE EO / STERILE R).",
                keywords="sterile warning precaution single use EO",
                market="EU",
            ),
            RegulatoryClause(
                clause_code="ISO 15223-1 §5.3.7",
                authority="ISO 15223-1:2021",
                title="Temperature Limit Graphical Symbol",
                text="Indicates the temperature limits to which the medical device can be safely exposed. The upper and/or lower numeric temperature limit in °C shall be placed adjacent to the thermometer symbol.",
                keywords="temperature symbol thermometer limit °C",
                market="GLOBAL",
            ),
            RegulatoryClause(
                clause_code="ISO 15223-1 §5.2.3",
                authority="ISO 15223-1:2021",
                title="Sterilized Using Ethylene Oxide (STERILE EO)",
                text="Indicates a medical device that has been sterilized using ethylene oxide. Must appear in locked box format alongside lot and expiry indicators.",
                keywords="sterile EO ethylene oxide symbol",
                market="GLOBAL",
            ),
            RegulatoryClause(
                clause_code="FDA 21 CFR 801.20",
                authority="FDA",
                title="Unique Device Identification (UDI) Labeling Requirement",
                text="The label of every medical device shall bear a Unique Device Identifier (UDI) in both easily readable plain-text (HRI) and Automatic Identification and Data Capture (AIDC) GS1 DataMatrix format.",
                keywords="UDI barcode DataMatrix GS1 GTIN FDA",
                market="US",
            ),
            RegulatoryClause(
                clause_code="ISO 20417 §6.1",
                authority="ISO 20417:2021",
                title="Legibility & Translation Integrity of Manufacturer Information",
                text="Information supplied by the manufacturer shall be legible, indelible, and accurately translated into official national languages without altering numeric tolerances, units, or clinical meaning.",
                keywords="translation numeric unit guard legibility language",
                market="GLOBAL",
            ),
            RegulatoryClause(
                clause_code="PMDA Notification 0801-1",
                authority="PMDA",
                title="Japanese Medical Device Electronic Package Insert & Label Alignment",
                text="Class II and III medical devices distributed in Japan must display Japanese storage conditions, GS1-128 or DataMatrix UDI, and matching PMDA registration identifiers.",
                keywords="Japan PMDA Japanese storage UDI",
                market="JP",
            ),
        ]
        db.add_all(clauses)
        db.commit()
