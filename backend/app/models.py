from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), unique=True, index=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    role = Column(String(40), nullable=False)  # engineer | qa_lead | admin
    title = Column(String(120), nullable=False)
    password_hash = Column(String(255), nullable=False)
    pin_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(40), unique=True, index=True, nullable=False)
    name = Column(String(160), nullable=False)
    item_type = Column(String(80), nullable=False, default="Medical Device")
    device_class = Column(String(20), nullable=False)  # Class I, II, III
    gtin = Column(String(20), nullable=False)  # 14-digit GS1 GTIN
    lot_number = Column(String(40), nullable=False)
    expiry_date = Column(String(20), nullable=False)  # YYMMDD & display
    storage_temp = Column(String(40), nullable=False)
    dimensions = Column(String(40), nullable=False)
    sterilization = Column(String(40), nullable=False)
    ce_notified_body = Column(String(20), nullable=False)
    manufacturer = Column(String(160), nullable=False)
    markets_json = Column(Text, nullable=False)  # JSON list of markets e.g. ["EU","US","JP"]
    languages_json = Column(Text, nullable=False)  # JSON list e.g. ["EN","DE","FR","JA"]
    baseline_warning = Column(Text, nullable=False)


class RegulatoryClause(Base):
    __tablename__ = "regulatory_clauses"

    id = Column(Integer, primary_key=True, index=True)
    clause_code = Column(String(80), unique=True, index=True, nullable=False)
    authority = Column(String(40), nullable=False)  # EU MDR, FDA, ISO 15223-1, ISO 20417, PMDA, NMPA
    title = Column(String(200), nullable=False)
    text = Column(Text, nullable=False)
    keywords = Column(Text, nullable=False)
    market = Column(String(20), nullable=False)


class ChangeOrder(Base):
    __tablename__ = "change_orders"

    id = Column(Integer, primary_key=True, index=True)
    eco_code = Column(String(40), unique=True, index=True, nullable=False)
    trigger_type = Column(String(30), nullable=False)  # ECO_PROMPT | REG_FEED
    prompt_text = Column(Text, nullable=False)
    product_sku = Column(String(40), ForeignKey("products.sku"), nullable=False)
    field_changed = Column(String(60), nullable=False)
    old_value = Column(String(120), nullable=False)
    new_value = Column(String(120), nullable=False)
    markets_json = Column(Text, nullable=False)
    impact_summary_json = Column(Text, nullable=False)
    status = Column(String(40), default="IMPACT_ANALYZED")  # IMPACT_ANALYZED | DRAFTED | COMPILED | CV_PASSED | RELEASED
    created_by = Column(String(120), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    drafts = relationship("LabelDraft", back_populates="change_order", cascade="all, delete-orphan")


class LabelDraft(Base):
    __tablename__ = "label_drafts"

    id = Column(Integer, primary_key=True, index=True)
    change_order_id = Column(Integer, ForeignKey("change_orders.id"), nullable=False)
    version = Column(String(30), nullable=False, default="v2.4-RC1")
    language = Column(String(10), nullable=False, default="EN")
    draft_text = Column(Text, nullable=False)
    citations_json = Column(Text, nullable=False)
    translations_json = Column(Text, nullable=False)
    expert_approved = Column(Boolean, default=False)
    svg_path = Column(String(255), nullable=True)
    png_path = Column(String(255), nullable=True)
    pdf_path = Column(String(255), nullable=True)
    baseline_png_path = Column(String(255), nullable=True)
    artifact_sha256 = Column(String(64), nullable=True)
    udi_string = Column(String(120), nullable=True)
    cv_report_json = Column(Text, nullable=True)
    cv_passed = Column(Boolean, default=False)
    released = Column(Boolean, default=False)
    signed_by = Column(String(120), nullable=True)
    signed_meaning = Column(String(160), nullable=True)
    signed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    change_order = relationship("ChangeOrder", back_populates="drafts")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    actor = Column(String(120), nullable=False)
    role = Column(String(40), nullable=False)
    action = Column(String(80), nullable=False)
    entity_type = Column(String(40), nullable=False)
    entity_id = Column(String(60), nullable=False)
    details_json = Column(Text, nullable=False)
    prev_hash = Column(String(64), nullable=False)
    payload_hash = Column(String(64), nullable=False)
    chain_hash = Column(String(64), nullable=False)
