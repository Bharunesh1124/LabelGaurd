import hashlib
import io
import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.ai_engine import draft_and_translate, parse_eco_intent, retrieve_regulatory_clauses
from app.audit import append_audit_log, verify_audit_chain
from app.auth import create_access_token, get_current_user, require_role, verify_secret
from app.config import CV_DIR, LABELS_DIR
from app.cv_engine import run_4stage_cv_validation
from app.database import Base, SessionLocal, engine, get_db
from app.graph_engine import analyze_change_impact
from app.label_compiler import compile_label_bundle
from app.models import AuditLog, ChangeOrder, LabelDraft, Product, RegulatoryClause, User
from app.seed_data import seed_database

app = FastAPI(title="MedLabel-Guardian API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/artifacts/labels", StaticFiles(directory=str(LABELS_DIR)), name="labels")
app.mount("/artifacts/cv", StaticFiles(directory=str(CV_DIR)), name="cv")


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


# --- Schemas ---
class LoginRequest(BaseModel):
    email: str
    password: str


class EcoIntakeRequest(BaseModel):
    prompt_text: str
    trigger_type: str = "ECO_PROMPT"  # ECO_PROMPT | REG_FEED


class DraftApproveRequest(BaseModel):
    draft_text: Optional[str] = None
    expert_approved: bool = True


class ESignRequest(BaseModel):
    password_or_pin: str
    signing_meaning: str = "Approved for Regulatory Compliance & Manufacturing Release"


class ProductUpsertRequest(BaseModel):
    sku: str
    name: str
    item_type: str = "Surgical / Medical Device"
    device_class: str = "Class IIb"
    gtin: str
    lot_number: str
    expiry_date: str
    storage_temp: str
    dimensions: str
    sterilization: str
    ce_notified_body: str = "CE 0123"
    manufacturer: str = "ApexMed Devices Pvt Ltd"
    markets: list[str] = ["EU", "US"]
    languages: list[str] = ["EN", "DE", "FR"]
    baseline_warning: str = "Single use only. Follow storage instructions. Do not use if package is damaged."


# --- Health & Auth ---
@app.get("/api/health")
def health():
    return {"status": "ok", "service": "MedLabel-Guardian"}


@app.post("/api/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user or not verify_secret(req.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token = create_access_token(user)
    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="USER_LOGIN",
        entity_type="User",
        entity_id=user.email,
        details={"title": user.title},
    )
    return {
        "access_token": token,
        "user": {
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "title": user.title,
        },
    }


@app.get("/api/auth/me")
def me(user: User = Depends(get_current_user)):
    return {
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "title": user.title,
    }


# --- PLM & Regulatory Feeds ---
@app.get("/api/products")
def list_products(db: Session = Depends(get_db)):
    rows = db.query(Product).all()
    return [
        {
            "sku": p.sku,
            "name": p.name,
            "item_type": p.item_type,
            "device_class": p.device_class,
            "gtin": p.gtin,
            "lot_number": p.lot_number,
            "expiry_date": p.expiry_date,
            "storage_temp": p.storage_temp,
            "dimensions": p.dimensions,
            "sterilization": p.sterilization,
            "ce_notified_body": p.ce_notified_body,
            "markets": json.loads(p.markets_json),
            "languages": json.loads(p.languages_json),
        }
        for p in rows
    ]


@app.post("/api/products")
def create_product(
    req: ProductUpsertRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("engineer", "qa_lead", "admin")),
):
    if db.query(Product).filter(Product.sku == req.sku).first():
        raise HTTPException(status_code=400, detail=f"SKU {req.sku} already exists")
    p = Product(
        sku=req.sku,
        name=req.name,
        item_type=req.item_type,
        device_class=req.device_class,
        gtin=req.gtin,
        lot_number=req.lot_number,
        expiry_date=req.expiry_date,
        storage_temp=req.storage_temp,
        dimensions=req.dimensions,
        sterilization=req.sterilization,
        ce_notified_body=req.ce_notified_body,
        manufacturer=req.manufacturer,
        markets_json=json.dumps(req.markets),
        languages_json=json.dumps(req.languages),
        baseline_warning=req.baseline_warning,
    )
    db.add(p)
    db.commit()
    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="WAREHOUSE_PRODUCT_CREATED",
        entity_type="Product",
        entity_id=p.sku,
        details={"name": p.name, "gtin": p.gtin, "lot": p.lot_number, "storage_temp": p.storage_temp},
    )
    return {"status": "created", "sku": p.sku}


@app.put("/api/products/{sku}")
def update_product(
    sku: str,
    req: ProductUpsertRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("engineer", "qa_lead", "admin")),
):
    p = db.query(Product).filter(Product.sku == sku).first()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    p.name = req.name
    p.item_type = req.item_type
    p.device_class = req.device_class
    p.gtin = req.gtin
    p.lot_number = req.lot_number
    p.expiry_date = req.expiry_date
    p.storage_temp = req.storage_temp
    p.dimensions = req.dimensions
    p.sterilization = req.sterilization
    p.ce_notified_body = req.ce_notified_body
    p.markets_json = json.dumps(req.markets)
    p.languages_json = json.dumps(req.languages)
    db.commit()
    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="WAREHOUSE_PRODUCT_UPDATED",
        entity_type="Product",
        entity_id=p.sku,
        details={"name": p.name, "lot": p.lot_number, "expiry": p.expiry_date, "storage_temp": p.storage_temp},
    )
    return {"status": "updated", "sku": p.sku}


@app.get("/api/regulatory/feeds")
def list_regulatory_feeds(db: Session = Depends(get_db)):
    clauses = db.query(RegulatoryClause).all()
    return [
        {
            "clause_code": c.clause_code,
            "authority": c.authority,
            "title": c.title,
            "text": c.text,
            "market": c.market,
        }
        for c in clauses
    ]


# --- Step 1 & 2: Change Intake + Knowledge Graph Impact Analysis ---
@app.post("/api/eco/intake")
def create_eco_intake(
    req: EcoIntakeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("engineer", "qa_lead", "admin")),
):
    intent = parse_eco_intent(req.prompt_text, db)
    impact = analyze_change_impact(
        db,
        product_sku=intent["product_sku"],
        field_changed=intent["field_changed"],
        old_value=intent["old_value"],
        new_value=intent["new_value"],
        target_markets=intent["markets"],
    )

    count = db.query(ChangeOrder).count() + 1
    eco_code = f"ECO-2026-{count:03d}"

    eco = ChangeOrder(
        eco_code=eco_code,
        trigger_type=req.trigger_type,
        prompt_text=req.prompt_text,
        product_sku=intent["product_sku"],
        field_changed=intent["field_changed"],
        old_value=intent["old_value"],
        new_value=intent["new_value"],
        markets_json=json.dumps(intent["markets"]),
        impact_summary_json=json.dumps(impact),
        status="IMPACT_ANALYZED",
        created_by=user.full_name,
    )
    db.add(eco)
    db.commit()
    db.refresh(eco)

    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="ECO_CREATED_AND_IMPACT_ANALYZED",
        entity_type="ChangeOrder",
        entity_id=eco_code,
        details={
            "product_name": impact["product_name"],
            "sku": eco.product_sku,
            "field": eco.field_changed,
            "old_value": eco.old_value,
            "new_value": eco.new_value,
            "impacted_labels_count": len(impact["impacted_labels"]),
            "llm_engine": intent["llm_engine"],
        },
    )

    return {
        "eco_code": eco.eco_code,
        "status": eco.status,
        "intent": intent,
        "impact": impact,
    }


@app.get("/api/eco/list")
def list_ecos(db: Session = Depends(get_db)):
    ecos = db.query(ChangeOrder).order_by(ChangeOrder.id.desc()).all()
    out = []
    for e in ecos:
        draft = db.query(LabelDraft).filter(LabelDraft.change_order_id == e.id).order_by(LabelDraft.id.desc()).first()
        out.append(
            {
                "eco_code": e.eco_code,
                "trigger_type": e.trigger_type,
                "prompt_text": e.prompt_text,
                "product_sku": e.product_sku,
                "field_changed": e.field_changed,
                "old_value": e.old_value,
                "new_value": e.new_value,
                "markets": json.loads(e.markets_json),
                "impact": json.loads(e.impact_summary_json),
                "status": e.status,
                "created_by": e.created_by,
                "created_at": e.created_at.isoformat(),
                "draft_id": draft.id if draft else None,
            }
        )
    return out


# --- Step 3: AI Authoring & Guarded Translation ---
@app.post("/api/eco/{eco_code}/draft")
def generate_ai_draft(
    eco_code: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("engineer", "qa_lead", "admin")),
):
    eco = db.query(ChangeOrder).filter(ChangeOrder.eco_code == eco_code).first()
    if not eco:
        raise HTTPException(status_code=404, detail="ECO not found")
    product = db.query(Product).filter(Product.sku == eco.product_sku).first()
    impact = json.loads(eco.impact_summary_json)
    markets = json.loads(eco.markets_json)
    languages = impact.get("languages", ["EN", "DE", "FR", "JA"])

    clauses = retrieve_regulatory_clauses(
        f"{eco.field_changed} {eco.new_value} {eco.prompt_text}", markets, db, top_k=3
    )
    result = draft_and_translate(
        product=product,
        field_changed=eco.field_changed,
        old_value=eco.old_value,
        new_value=eco.new_value,
        clauses=clauses,
        languages=languages,
    )

    draft = LabelDraft(
        change_order_id=eco.id,
        version=f"v2.{eco.id}-RC1",
        language="EN",
        draft_text=result["draft_en"],
        citations_json=json.dumps(result["clauses"]),
        translations_json=json.dumps(result["translations"]),
        expert_approved=False,
    )
    db.add(draft)
    eco.status = "DRAFTED"
    db.commit()
    db.refresh(draft)

    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="AI_DRAFT_AND_GUARDED_TRANSLATION",
        entity_type="LabelDraft",
        entity_id=f"{eco.eco_code}:{draft.version}",
        details={
            "product_name": product.name,
            "sku": product.sku,
            "engine": result["engine"],
            "clauses": [c["clause_code"] for c in result["clauses"]],
            "languages": [t["language"] for t in result["translations"]],
            "all_guards_passed": all(t["guard_passed"] for t in result["translations"]),
        },
    )

    return {
        "draft_id": draft.id,
        "eco_code": eco.eco_code,
        "product_name": product.name,
        "product_sku": product.sku,
        "version": draft.version,
        "engine": result["engine"],
        "draft_text": draft.draft_text,
        "clauses": result["clauses"],
        "translations": result["translations"],
        "expert_approved": draft.expert_approved,
    }


@app.post("/api/drafts/{draft_id}/approve-text")
def approve_draft_text(
    draft_id: int,
    req: DraftApproveRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("engineer", "qa_lead", "admin")),
):
    draft = db.query(LabelDraft).filter(LabelDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if req.draft_text:
        draft.draft_text = req.draft_text
    draft.expert_approved = req.expert_approved
    db.commit()

    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="EXPERT_REVIEW_APPROVED",
        entity_type="LabelDraft",
        entity_id=draft.version,
        details={"expert_approved": draft.expert_approved},
    )
    return {"draft_id": draft.id, "expert_approved": draft.expert_approved, "draft_text": draft.draft_text}


# --- Step 4 & 5: Parametric Label Compilation + 4-Stage CV Validation ---
@app.post("/api/drafts/{draft_id}/compile-and-validate")
def compile_and_validate(
    draft_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("engineer", "qa_lead", "admin")),
):
    draft = db.query(LabelDraft).filter(LabelDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    eco = draft.change_order
    product = db.query(Product).filter(Product.sku == eco.product_sku).first()

    temp_limit = eco.new_value if eco.field_changed == "storage_temp" else product.storage_temp
    steril = eco.new_value if eco.field_changed == "sterilization" else product.sterilization

    bundle = compile_label_bundle(
        eco_code=eco.eco_code,
        product=product,
        warning_text=draft.draft_text,
        temp_limit=temp_limit,
        sterilization=steril,
        language=draft.language,
        version_tag=draft.version,
    )

    cv_report = run_4stage_cv_validation(
        eco_code=eco.eco_code,
        product=product,
        baseline_png=Path(bundle["baseline_png_path"]),
        compiled_png=Path(bundle["png_path"]),
        expected_temp=temp_limit,
        expected_udi=bundle["udi_string"],
    )

    draft.svg_path = bundle["svg_path"]
    draft.png_path = bundle["png_path"]
    draft.baseline_png_path = bundle["baseline_png_path"]
    draft.pdf_path = bundle["pdf_path"]
    draft.artifact_sha256 = bundle["artifact_sha256"]
    draft.udi_string = bundle["udi_string"]
    draft.cv_report_json = json.dumps(cv_report)
    draft.cv_passed = cv_report["overall_passed"]
    eco.status = "CV_PASSED" if cv_report["overall_passed"] else "COMPILED"
    db.commit()

    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="PARAMETRIC_COMPILE_AND_4STAGE_CV",
        entity_type="LabelDraft",
        entity_id=f"{eco.eco_code}:{draft.version}",
        details={
            "product_name": product.name,
            "sku": product.sku,
            "artifact_sha256": draft.artifact_sha256,
            "udi": draft.udi_string,
            "ssim": cv_report["stage_1_visual"]["ssim_score"],
            "symbol_rate": cv_report["stage_2_symbols"]["detection_rate_pct"],
            "barcode_grade": cv_report["stage_4_barcode"]["iso_15415_grade"],
            "cv_passed": draft.cv_passed,
        },
    )

    return {
        "draft_id": draft.id,
        "eco_code": eco.eco_code,
        "product_name": product.name,
        "product_sku": product.sku,
        "version": draft.version,
        "udi_string": draft.udi_string,
        "artifact_sha256": draft.artifact_sha256,
        "svg_url": f"/artifacts/labels/{Path(bundle['svg_path']).name}",
        "png_url": f"/artifacts/labels/{Path(bundle['png_path']).name}",
        "pdf_url": f"/artifacts/labels/{Path(bundle['pdf_path']).name}",
        "redline_url": f"/artifacts/cv/{cv_report['stage_1_visual']['redline_image']}",
        "symbols_url": f"/artifacts/cv/{cv_report['stage_2_symbols']['annotated_image']}",
        "cv_report": cv_report,
    }


@app.get("/api/drafts/{draft_id}/pdf")
def download_print_pdf(draft_id: int, db: Session = Depends(get_db)):
    draft = db.query(LabelDraft).filter(LabelDraft.id == draft_id).first()
    if not draft or not draft.pdf_path or not Path(draft.pdf_path).exists():
        raise HTTPException(status_code=404, detail="Compiled PDF not found")
    return FileResponse(draft.pdf_path, media_type="application/pdf", filename=Path(draft.pdf_path).name)


# --- Step 6: 21 CFR Part 11 E-Sign & Label Dossier ---
@app.post("/api/drafts/{draft_id}/esign")
def esign_and_release(
    draft_id: int,
    req: ESignRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("qa_lead", "admin")),
):
    draft = db.query(LabelDraft).filter(LabelDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")
    if not draft.cv_passed:
        raise HTTPException(status_code=400, detail="Cannot release: 4-Stage CV validation has not passed")

    # 21 CFR Part 11 Re-authentication: verify password OR PIN
    valid_auth = verify_secret(req.password_or_pin, user.password_hash) or verify_secret(
        req.password_or_pin, user.pin_hash
    )
    if not valid_auth:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="E-Signature re-authentication failed")

    draft.released = True
    draft.signed_by = f"{user.full_name} ({user.title})"
    draft.signed_meaning = req.signing_meaning
    draft.signed_at = datetime.now(timezone.utc)
    draft.change_order.status = "RELEASED"
    db.commit()

    append_audit_log(
        db,
        actor=user.full_name,
        role=user.role,
        action="21CFR11_ESIGN_MANUFACTURING_RELEASE",
        entity_type="LabelDraft",
        entity_id=f"{draft.change_order.eco_code}:{draft.version}",
        details={
            "product_name": product.name if (product := db.query(Product).filter(Product.sku == draft.change_order.product_sku).first()) else draft.change_order.product_sku,
            "sku": draft.change_order.product_sku,
            "signing_meaning": req.signing_meaning,
            "artifact_sha256": draft.artifact_sha256,
            "signed_at": draft.signed_at.isoformat(),
        },
    )

    return {
        "released": True,
        "signed_by": draft.signed_by,
        "signed_meaning": draft.signed_meaning,
        "signed_at": draft.signed_at.isoformat(),
        "artifact_sha256": draft.artifact_sha256,
    }


@app.get("/api/drafts/{draft_id}/dossier")
def export_label_dossier(draft_id: int, db: Session = Depends(get_db)):
    draft = db.query(LabelDraft).filter(LabelDraft.id == draft_id).first()
    if not draft:
        raise HTTPException(status_code=404, detail="Draft not found")

    eco = draft.change_order
    logs = db.query(AuditLog).order_by(AuditLog.id.asc()).all()
    chain_status = verify_audit_chain(db)

    manifest = {
        "platform": "MedLabel-Guardian",
        "eco_code": eco.eco_code,
        "product_sku": eco.product_sku,
        "version": draft.version,
        "udi_string": draft.udi_string,
        "artifact_sha256": draft.artifact_sha256,
        "released": draft.released,
        "signed_by": draft.signed_by,
        "signed_meaning": draft.signed_meaning,
        "signed_at": draft.signed_at.isoformat() if draft.signed_at else None,
        "cv_report": json.loads(draft.cv_report_json) if draft.cv_report_json else None,
        "audit_chain_verification": chain_status,
        "audit_entries_count": len(logs),
    }

    mem = io.BytesIO()
    with zipfile.ZipFile(mem, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("dossier_manifest.json", json.dumps(manifest, indent=2))
        for p_str in [draft.svg_path, draft.png_path, draft.pdf_path]:
            if p_str and Path(p_str).exists():
                zf.write(p_str, Path(p_str).name)

    mem.seek(0)
    filename = f"MedLabel_Dossier_{eco.eco_code}_{draft.version}.zip"
    return StreamingResponse(
        mem,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@app.get("/api/audit/logs")
def get_audit_logs(db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.id.desc()).limit(50).all()
    chain = verify_audit_chain(db)
    return {
        "chain_verification": chain,
        "entries": [
            {
                "id": l.id,
                "timestamp": l.timestamp.isoformat(),
                "actor": l.actor,
                "role": l.role,
                "action": l.action,
                "entity_type": l.entity_type,
                "entity_id": l.entity_id,
                "details": json.loads(l.details_json),
                "prev_hash": l.prev_hash,
                "chain_hash": l.chain_hash,
            }
            for l in logs
        ],
    }
