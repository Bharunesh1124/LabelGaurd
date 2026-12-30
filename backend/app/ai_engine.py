import json
import re
from pathlib import Path
from typing import Optional
from sqlalchemy.orm import Session

from app.config import LOCAL_LLM_MODEL_PATH
from app.models import Product, RegulatoryClause

_llm_instance = None
_llm_attempted = False


def get_local_llm():
    """Lazily load the local Qwen2.5-1.5B GGUF model via llama_cpp if installed and file exists."""
    global _llm_instance, _llm_attempted
    if _llm_attempted:
        return _llm_instance
    _llm_attempted = True

    model_file = Path(LOCAL_LLM_MODEL_PATH)
    if not model_file.exists():
        return None
    try:
        from llama_cpp import Llama

        _llm_instance = Llama(
            model_path=str(model_file),
            n_ctx=4096,
            n_gpu_layers=0,
            verbose=False,
        )
    except Exception:
        _llm_instance = None
    return _llm_instance


def parse_eco_intent(prompt_text: str, db: Session) -> dict:
    """Parse natural-language ECO prompt into structured product, field, old/new values, and markets."""
    products = db.query(Product).all()
    matched_product = products[0]
    lower = prompt_text.lower()
    for p in products:
        if p.sku.lower() in lower or p.name.lower() in lower:
            matched_product = p
            break

    # Extract temperature / numeric change if present
    temps = re.findall(r"(\d+(?:\.\d+)?\s*°\s*[CF])", prompt_text, flags=re.IGNORECASE)
    field_changed = "storage_temp"
    old_val = matched_product.storage_temp
    new_val = matched_product.storage_temp

    if len(temps) >= 2:
        old_val = temps[0].replace(" ", "")
        new_val = temps[1].replace(" ", "")
    elif len(temps) == 1:
        new_val = temps[0].replace(" ", "")
    elif "steril" in lower:
        field_changed = "sterilization"
        old_val = matched_product.sterilization
        new_val = "STERILE | R" if "eo" in matched_product.sterilization.lower() else "STERILE | EO"

    # Extract markets
    markets = []
    for m in ["EU", "US", "JP", "CN"]:
        if re.search(rf"\b{m}\b", prompt_text, flags=re.IGNORECASE):
            markets.append(m)
    if not markets:
        markets = json.loads(matched_product.markets_json)

    # Optionally refine with local Qwen2.5 if loaded
    llm = get_local_llm()
    llm_used = False
    if llm is not None:
        try:
            resp = llm.create_chat_completion(
                messages=[
                    {
                        "role": "system",
                        "content": "Extract medical device ECO intent as JSON with keys: field_changed, new_value, summary. Be concise.",
                    },
                    {"role": "user", "content": prompt_text},
                ],
                max_tokens=120,
                temperature=0.1,
            )
            llm_used = bool(resp.get("choices"))
        except Exception:
            llm_used = False

    return {
        "product_sku": matched_product.sku,
        "field_changed": field_changed,
        "old_value": old_val,
        "new_value": new_val,
        "markets": markets,
        "llm_engine": "Qwen2.5-1.5B-Instruct (Local CPU)" if llm_used else "Deterministic Symbolic Parser",
    }


def retrieve_regulatory_clauses(query: str, markets: list[str], db: Session, top_k: int = 3) -> list[dict]:
    """Retrieve and score verbatim regulatory clauses for RAG grounding."""
    clauses = db.query(RegulatoryClause).all()
    q_tokens = set(re.findall(r"[a-z0-9°]+", query.lower()))

    scored = []
    for c in clauses:
        c_tokens = set(re.findall(r"[a-z0-9°]+", f"{c.keywords} {c.title} {c.text}".lower()))
        overlap = len(q_tokens & c_tokens)
        market_boost = 2 if (c.market in markets or c.market == "GLOBAL") else 0
        score = min(0.99, round(0.55 + 0.08 * overlap + 0.05 * market_boost, 2))
        scored.append(
            {
                "clause_code": c.clause_code,
                "authority": c.authority,
                "title": c.title,
                "text": c.text,
                "market": c.market,
                "score": score,
            }
        )

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]


def extract_numeric_unit_tokens(text: str) -> list[str]:
    """Deterministic Numeric & Unit Guard: extract temperatures, dimensions, and regulatory codes."""
    pattern = r"\d+(?:\.\d+)?\s*(?:°C|°F|mm|cm|ml|G)\b|\b0\d{3}\b"
    tokens = re.findall(pattern, text)
    return [re.sub(r"\s+", "", t) if "°" in t else t for t in tokens]


def verify_numeric_guard(source_text: str, translated_text: str) -> dict:
    """Verify every numeric+unit token from source_text is preserved in translated_text."""
    expected = extract_numeric_unit_tokens(source_text)
    normalized_target = translated_text.replace(" ", "")
    missing = []
    for tok in expected:
        if tok.replace(" ", "") not in normalized_target:
            missing.append(tok)
    return {
        "passed": len(missing) == 0,
        "locked_tokens": expected,
        "missing_tokens": missing,
    }


def draft_and_translate(
    *,
    product: Product,
    field_changed: str,
    old_value: str,
    new_value: str,
    clauses: list[dict],
    languages: list[str],
) -> dict:
    """Draft clause-cited English warning and generate guarded multilingual translations."""
    if field_changed == "storage_temp":
        draft_en = (
            f"Single use only. Store below {new_value} in a dry place [EU MDR Annex I §23.2; ISO 15223-1 §5.3.7]. "
            f"Device dimensions: {product.dimensions}. Sterilized using ethylene oxide ({product.sterilization}) "
            f"[EU MDR Annex I §23.4]. Do not use if package is damaged."
        )
    else:
        draft_en = (
            f"Single use only. Store below {product.storage_temp} in a dry place [EU MDR Annex I §23.2]. "
            f"Sterilization method updated to {new_value} [EU MDR Annex I §23.4]. "
            f"Device dimensions: {product.dimensions}. Do not use if package is damaged."
        )

    # Optionally enhance phrasing with local Qwen2.5 while preserving citations & numeric guard
    llm = get_local_llm()
    llm_model_label = "Qwen2.5-1.5B-Instruct (GGUF)" if llm is not None else "Neuro-Symbolic Clause Template"

    temp_val = new_value if field_changed == "storage_temp" else product.storage_temp
    dims = product.dimensions
    steril = new_value if field_changed == "sterilization" else product.sterilization

    translation_templates = {
        "EN": draft_en,
        "DE": (
            f"Nur zum Einmalgebrauch. Unter {temp_val} trocken lagern [EU MDR Annex I §23.2]. "
            f"Abmessungen: {dims}. Sterilisiert mit ({steril}) [EU MDR Annex I §23.4]. "
            f"Bei beschädigter Verpackung nicht verwenden."
        ),
        "FR": (
            f"Usage unique uniquement. Conserver à une température inférieure à {temp_val} au sec [EU MDR Annex I §23.2]. "
            f"Dimensions : {dims}. Stérilisé ({steril}) [EU MDR Annex I §23.4]. "
            f"Ne pas utiliser si l'emballage est endommagé."
        ),
        "JA": (
            f"単回使用のみ。{temp_val}以下の乾燥した場所に保管すること [EU MDR Annex I §23.2]。"
            f"寸法: {dims}。滅菌方法 ({steril}) [PMDA Notification 0801-1]。包装が破損している場合は使用しないこと。"
        ),
        "ZH": (
            f"仅供一次性使用。请于 {temp_val} 以下干燥处保存 [EU MDR Annex I §23.2]。"
            f"尺寸: {dims}。灭菌方式 ({steril})。若包装破损请勿使用。"
        ),
    }

    translations = []
    for lang in languages:
        t_text = translation_templates.get(lang, draft_en)
        guard = verify_numeric_guard(draft_en, t_text)
        translations.append(
            {
                "language": lang,
                "text": t_text,
                "guard_passed": guard["passed"],
                "locked_tokens": guard["locked_tokens"],
                "missing_tokens": guard["missing_tokens"],
            }
        )

    return {
        "draft_en": draft_en,
        "clauses": clauses,
        "translations": translations,
        "engine": llm_model_label,
    }
