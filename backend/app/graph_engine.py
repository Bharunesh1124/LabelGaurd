import json
import networkx as nx
from sqlalchemy.orm import Session

from app.models import Product, RegulatoryClause


def build_knowledge_graph(db: Session) -> nx.DiGraph:
    """Build the single-source-of-truth Knowledge Graph connecting Products, Regulations, Markets, Languages, and Label Elements."""
    G = nx.DiGraph()

    products = db.query(Product).all()
    clauses = db.query(RegulatoryClause).all()

    label_elements = [
        ("ELEM_TEMP", "Storage Temp Warning", "storage_temp"),
        ("ELEM_STERILE", "Sterilization & Single-Use", "sterilization"),
        ("ELEM_UDI", "GS1 DataMatrix UDI", "gtin"),
        ("ELEM_CE", "CE Notified Body Mark", "ce_notified_body"),
    ]
    for eid, ename, field in label_elements:
        G.add_node(eid, type="LabelElement", label=ename, field=field)

    for c in clauses:
        cid = f"REG:{c.clause_code}"
        G.add_node(cid, type="Regulation", label=c.clause_code, authority=c.authority, market=c.market)
        if "temperature" in c.keywords or "°C" in c.keywords:
            G.add_edge(cid, "ELEM_TEMP", relation="GOVERNS")
        if "sterile" in c.keywords:
            G.add_edge(cid, "ELEM_STERILE", relation="GOVERNS")
        if "UDI" in c.keywords or "GS1" in c.keywords:
            G.add_edge(cid, "ELEM_UDI", relation="GOVERNS")

    for p in products:
        pid = f"PROD:{p.sku}"
        G.add_node(pid, type="Product", label=f"{p.name} ({p.sku})", sku=p.sku, device_class=p.device_class)
        markets = json.loads(p.markets_json)
        languages = json.loads(p.languages_json)

        for m in markets:
            mid = f"MKT:{m}"
            G.add_node(mid, type="Market", label=m)
            G.add_edge(pid, mid, relation="DISTRIBUTED_IN")

            for c in clauses:
                if c.market == m or c.market == "GLOBAL":
                    G.add_edge(mid, f"REG:{c.clause_code}", relation="ENFORCES")

        for lang in languages:
            lid = f"LANG:{p.sku}:{lang}"
            G.add_node(lid, type="LabelInstance", label=f"{p.sku} [{lang}]", sku=p.sku, language=lang)
            G.add_edge(pid, lid, relation="HAS_LABEL")
            for eid, _, _ in label_elements:
                G.add_edge(lid, eid, relation="CONTAINS")

    return G


def analyze_change_impact(
    db: Session,
    *,
    product_sku: str,
    field_changed: str,
    old_value: str,
    new_value: str,
    target_markets: list[str],
) -> dict:
    """Traverse the Knowledge Graph to compute the exact blast radius and graph visualization payload."""
    G = build_knowledge_graph(db)
    product = db.query(Product).filter(Product.sku == product_sku).first()
    if not product:
        raise ValueError(f"Product {product_sku} not found")

    pid = f"PROD:{product.sku}"
    languages = json.loads(product.languages_json)
    markets = target_markets or json.loads(product.markets_json)

    # Map field_changed -> LabelElement
    field_to_elem = {
        "storage_temp": "ELEM_TEMP",
        "sterilization": "ELEM_STERILE",
        "gtin": "ELEM_UDI",
        "ce_notified_body": "ELEM_CE",
        "warning": "ELEM_TEMP",
    }
    target_elem = field_to_elem.get(field_changed, "ELEM_TEMP")

    # Find governing regulations
    governing_regs = [
        u for u, v, d in G.in_edges(target_elem, data=True) if d.get("relation") == "GOVERNS"
    ]

    # Impacted label instances
    impacted_labels = []
    market_lang_map = {"EU": ["EN", "DE", "FR"], "US": ["EN"], "JP": ["JA"], "CN": ["ZH"]}
    allowed_langs = set()
    for m in markets:
        allowed_langs.update(market_lang_map.get(m, ["EN"]))

    for lang in languages:
        if lang in allowed_langs or lang == "EN":
            impacted_labels.append(
                {
                    "label_id": f"LBL-{product.sku}-{lang}",
                    "sku": product.sku,
                    "product_name": product.name,
                    "language": lang,
                    "element": G.nodes[target_elem]["label"],
                    "action_required": f"Update {field_changed} ({old_value} → {new_value}) + Re-compile UDI & CV Check",
                    "status": "ACTION_REQUIRED",
                }
            )

    # Build clean graph payload for frontend visualization
    nodes = [
        {"id": pid, "label": f"{product.name}\n({product.sku})", "group": "Product"},
        {"id": target_elem, "label": G.nodes[target_elem]["label"], "group": "LabelElement"},
    ]
    edges = [{"from": pid, "to": target_elem, "label": "IMPACTS"}]

    for m in markets:
        mid = f"MKT:{m}"
        nodes.append({"id": mid, "label": f"Market: {m}", "group": "Market"})
        edges.append({"from": pid, "to": mid, "label": "DISTRIBUTED_IN"})

    for r in governing_regs[:4]:
        nodes.append({"id": r, "label": r.replace("REG:", ""), "group": "Regulation"})
        edges.append({"from": r, "to": target_elem, "label": "GOVERNS"})

    for lbl in impacted_labels:
        lid = lbl["label_id"]
        nodes.append({"id": lid, "label": f"{lbl['sku']} [{lbl['language']}]", "group": "LabelInstance"})
        edges.append({"from": target_elem, "to": lid, "label": "UPDATES"})

    return {
        "product_sku": product.sku,
        "product_name": product.name,
        "markets": markets,
        "languages": [l["language"] for l in impacted_labels],
        "governing_regulations": [r.replace("REG:", "") for r in governing_regs],
        "impacted_labels": impacted_labels,
        "graph": {"nodes": nodes, "edges": edges},
    }
