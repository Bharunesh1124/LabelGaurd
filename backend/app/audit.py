import hashlib
import json
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models import AuditLog


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def append_audit_log(
    db: Session,
    *,
    actor: str,
    role: str,
    action: str,
    entity_type: str,
    entity_id: str,
    details: dict,
) -> AuditLog:
    """Append a tamper-evident entry to the SHA-256 hash-chained audit log."""
    last = db.query(AuditLog).order_by(AuditLog.id.desc()).first()
    prev_hash = last.chain_hash if last else "0" * 64

    ts = datetime.now(timezone.utc)
    details_json = json.dumps(details, sort_keys=True, ensure_ascii=False)
    payload = json.dumps(
        {
            "timestamp": ts.isoformat(),
            "actor": actor,
            "role": role,
            "action": action,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "details_json": details_json,
        },
        sort_keys=True,
        ensure_ascii=False,
    )
    payload_hash = _sha256(payload)
    chain_hash = _sha256(f"{prev_hash}:{payload_hash}")

    entry = AuditLog(
        timestamp=ts,
        actor=actor,
        role=role,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details_json=details_json,
        prev_hash=prev_hash,
        payload_hash=payload_hash,
        chain_hash=chain_hash,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def verify_audit_chain(db: Session) -> dict:
    """Verify the entire SHA-256 hash chain from genesis to the latest entry."""
    rows = db.query(AuditLog).order_by(AuditLog.id.asc()).all()
    expected_prev = "0" * 64
    for row in rows:
        if row.prev_hash != expected_prev:
            return {
                "verified": False,
                "total_entries": len(rows),
                "broken_at_id": row.id,
                "reason": "prev_hash mismatch",
            }
        expected_chain = _sha256(f"{row.prev_hash}:{row.payload_hash}")
        if row.chain_hash != expected_chain:
            return {
                "verified": False,
                "total_entries": len(rows),
                "broken_at_id": row.id,
                "reason": "chain_hash mismatch",
            }
        expected_prev = row.chain_hash

    return {
        "verified": True,
        "total_entries": len(rows),
        "latest_chain_hash": expected_prev,
    }
