import base64
import hashlib
import io
import json
import re
import textwrap
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import landscape
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
import zxingcpp

from app.config import LABELS_DIR
from app.models import Product


def compute_gs1_check_digit(gtin_13: str) -> str:
    digits = [int(d) for d in gtin_13[:13]]
    total = 0
    for i, d in enumerate(reversed(digits)):
        total += d * (3 if i % 2 == 0 else 1)
    return str((10 - (total % 10)) % 10)


def format_gs1_udi(product: Product) -> dict:
    """Format GS1 Application Identifiers (01) GTIN, (17) Expiry YYMMDD, (10) Lot."""
    gtin14 = product.gtin.ljust(14, "0")[:14]
    exp_yymmdd = product.expiry_date.replace("-", "")[2:8]  # YYMMDD
    lot = product.lot_number
    # GS1 DataMatrix payload with FNC1 representation
    hr_text = f"(01){gtin14}(17){exp_yymmdd}(10){lot}"
    ai_payload = f"\x1d01{gtin14}17{exp_yymmdd}10{lot}"
    return {
        "human_readable": hr_text,
        "raw_payload": ai_payload,
        "gtin": gtin14,
        "expiry_yymmdd": exp_yymmdd,
        "lot": lot,
    }


def generate_datamatrix_image(payload: str, target_size: int = 180) -> Image.Image:
    """Generate a crisp GS1 DataMatrix barcode image using zxing-cpp."""
    barcode = zxingcpp.write_barcode(zxingcpp.BarcodeFormat.DataMatrix, payload)
    arr = np.array(barcode)
    if arr.ndim == 2:
        img = Image.fromarray(arr.astype(np.uint8), mode="L").convert("RGB")
    else:
        img = Image.fromarray(arr.astype(np.uint8)).convert("RGB")
    return img.resize((target_size, target_size), Image.Resampling.NEAREST)


def _load_font(size: int, bold: bool = False):
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def render_label_png(
    *,
    product: Product,
    warning_text: str,
    temp_limit: str,
    sterilization: str,
    udi_info: dict,
    out_path: Path,
    version_tag: str = "v2.4-RC1",
) -> Path:
    """Render deterministic high-DPI medical device label PNG for CV inspection & PDF embedding."""
    W, H = 1200, 760
    img = Image.new("RGB", (W, H), "#FFFFFF")
    draw = ImageDraw.Draw(img)

    # Outer clinical label border
    draw.rectangle([20, 20, W - 20, H - 20], outline="#141B2B", width=3)
    # Header bar
    draw.rectangle([20, 20, W - 20, 115], fill="#143065")

    f_title = _load_font(34, bold=True)
    f_sub = _load_font(20, bold=False)
    f_bold = _load_font(22, bold=True)
    f_body = _load_font(19, bold=False)
    f_mono = _load_font(17, bold=True)
    f_small = _load_font(15, bold=False)

    draw.text((44, 34), f"{product.name}  ({product.item_type} • {product.device_class})", fill="#FFFFFF", font=f_title)
    draw.text((44, 78), f"Manufacturer: {product.manufacturer}  |  Size: {product.dimensions}", fill="#DCE2F7", font=f_sub)
    draw.text((W - 220, 48), version_tag, fill="#9FB7F4", font=f_bold)

    # Left column: Locked ISO 15223-1 Symbols Grid
    sym_y = 140
    # 1. REF box
    draw.rectangle([44, sym_y, 134, sym_y + 44], outline="#141B2B", width=2)
    draw.text((62, sym_y + 10), "REF", fill="#141B2B", font=f_bold)
    draw.text((150, sym_y + 10), product.sku, fill="#141B2B", font=f_bold)

    # 2. LOT box
    draw.rectangle([44, sym_y + 58, 134, sym_y + 102], outline="#141B2B", width=2)
    draw.text((62, sym_y + 68), "LOT", fill="#141B2B", font=f_bold)
    draw.text((150, sym_y + 68), product.lot_number, fill="#141B2B", font=f_bold)

    # 3. EXP (Hourglass / Use-by)
    draw.rectangle([44, sym_y + 116, 134, sym_y + 160], outline="#141B2B", width=2)
    draw.text((58, sym_y + 126), "EXP", fill="#141B2B", font=f_bold)
    draw.text((150, sym_y + 126), product.expiry_date, fill="#141B2B", font=f_bold)

    # Center-Left: Structured Product Details Card
    markets_str = " • ".join(json.loads(product.markets_json))
    draw.rectangle([380, sym_y, 790, sym_y + 160], outline="#E5E7EB", width=2, fill="#F9FAFB")
    draw.text((398, sym_y + 12), "PRODUCT SPECIFICATION", fill="#2E477D", font=f_small)
    draw.text((398, sym_y + 38), f"Product: {product.name}", fill="#111827", font=f_body)
    draw.text((398, sym_y + 66), f"Type: {product.item_type} ({product.device_class})", fill="#111827", font=f_body)
    draw.text((398, sym_y + 94), f"Size: {product.dimensions}", fill="#111827", font=f_body)
    draw.text((398, sym_y + 122), f"Markets: {markets_str}", fill="#111827", font=f_body)

    # 4. STERILE | EO box
    draw.rectangle([44, sym_y + 178, 280, sym_y + 224], outline="#141B2B", width=2)
    draw.line([185, sym_y + 178, 185, sym_y + 224], fill="#141B2B", width=2)
    draw.text((58, sym_y + 189), "STERILE", fill="#141B2B", font=f_bold)
    ster_code = sterilization.split("|")[-1].strip() if "|" in sterilization else "EO"
    draw.text((208, sym_y + 189), ster_code, fill="#141B2B", font=f_bold)

    # 5. MD + CE 0123 + Temp Limit Row
    badge_y = sym_y + 244
    draw.rectangle([44, badge_y, 114, badge_y + 52], outline="#141B2B", width=2)
    draw.text((58, badge_y + 14), "MD", fill="#141B2B", font=f_bold)

    draw.rectangle([130, badge_y, 260, badge_y + 52], outline="#141B2B", width=2)
    draw.text((146, badge_y + 14), product.ce_notified_body, fill="#141B2B", font=f_bold)

    # Temperature Limit Symbol Box
    draw.rectangle([276, badge_y, 440, badge_y + 52], outline="#2E477D", width=2, fill="#F1F3FF")
    draw.text((292, badge_y + 14), f"MAX {temp_limit}", fill="#143065", font=f_bold)

    # Single-use (2) crossed circle symbol
    draw.ellipse([458, badge_y, 510, badge_y + 52], outline="#141B2B", width=2)
    draw.text((477, badge_y + 13), "2", fill="#141B2B", font=f_bold)
    draw.line([466, badge_y + 44, 502, badge_y + 8], fill="#BA1A1A", width=3)

    # Warning Text Panel (Clean print text without internal [clause] brackets)
    clean_warning = re.sub(r"\s*\[[^\]]+\]", "", warning_text).strip()
    warn_box_y = badge_y + 74
    draw.rectangle([44, warn_box_y, 790, H - 44], outline="#E5E7EB", width=2, fill="#F9FAFB")
    draw.text((62, warn_box_y + 14), "WARNINGS, STORAGE & HANDLING INSTRUCTIONS", fill="#2E477D", font=f_small)
    wrapped = textwrap.wrap(clean_warning, width=64)
    ty = warn_box_y + 44
    for line in wrapped[:6]:
        draw.text((62, ty), line, fill="#111827", font=f_body)
        ty += 28

    # Right Column: GS1 DataMatrix UDI Panel
    udi_x = 820
    draw.rectangle([udi_x, 140, W - 44, H - 44], outline="#141B2B", width=2, fill="#FFFFFF")
    draw.text((udi_x + 22, 158), "GS1 UDI (AIDC + HRI)", fill="#2E477D", font=f_small)

    dm_img = generate_datamatrix_image(udi_info["raw_payload"], target_size=240)
    img.paste(dm_img, (udi_x + 48, 196))

    draw.text((udi_x + 22, 464), "HUMAN READABLE UDI:", fill="#6B7280", font=f_small)
    hri_lines = [
        f"(01) {udi_info['gtin']}",
        f"(17) {udi_info['expiry_yymmdd']}",
        f"(10) {udi_info['lot']}",
    ]
    hy = 492
    for hl in hri_lines:
        draw.text((udi_x + 22, hy), hl, fill="#111827", font=f_mono)
        hy += 26

    draw.text((udi_x + 22, H - 84), "ISO 15415 GRADE A TARGET", fill="#2E477D", font=f_small)

    img.save(out_path, format="PNG")
    return out_path


def compile_label_bundle(
    *,
    eco_code: str,
    product: Product,
    warning_text: str,
    temp_limit: str,
    sterilization: str,
    language: str = "EN",
    version_tag: str = "v2.4-RC1",
) -> dict:
    """Compile parametric SVG, baseline PNG, updated PNG, Print PDF, and SHA-256 digest."""
    udi_info = format_gs1_udi(product)
    dm_img = generate_datamatrix_image(udi_info["raw_payload"], target_size=160)
    buf = io.BytesIO()
    dm_img.save(buf, format="PNG")
    dm_b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    # Parametric SVG
    safe_warn = warning_text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    ster_code = sterilization.split("|")[-1].strip() if "|" in sterilization else "EO"
    svg_content = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" width="100%" height="100%">
  <rect x="10" y="10" width="1180" height="740" rx="8" fill="#ffffff" stroke="#141b2b" stroke-width="3"/>
  <rect x="10" y="10" width="1180" height="96" fill="#143065"/>
  <text x="36" y="52" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff">{product.name} — {product.device_class}</text>
  <text x="36" y="84" font-family="Inter, Arial, sans-serif" font-size="18" fill="#dce2f7">{product.manufacturer} | {product.dimensions} | Lang: {language}</text>
  <text x="1020" y="60" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="700" fill="#9fb7f4">{version_tag}</text>

  <g font-family="Inter, Arial, sans-serif" font-size="18" font-weight="700" fill="#141b2b">
    <rect x="36" y="130" width="84" height="38" fill="none" stroke="#141b2b" stroke-width="2"/>
    <text x="56" y="156">REF</text><text x="136" y="156">{product.sku}</text>

    <rect x="36" y="180" width="84" height="38" fill="none" stroke="#141b2b" stroke-width="2"/>
    <text x="56" y="206">LOT</text><text x="136" y="206">{product.lot_number}</text>

    <rect x="36" y="230" width="84" height="38" fill="none" stroke="#141b2b" stroke-width="2"/>
    <text x="56" y="256">EXP</text><text x="136" y="256">{product.expiry_date}</text>

    <rect x="36" y="282" width="230" height="42" fill="none" stroke="#141b2b" stroke-width="2"/>
    <line x1="175" y1="282" x2="175" y2="324" stroke="#141b2b" stroke-width="2"/>
    <text x="52" y="309">STERILE</text><text x="198" y="309">{ster_code}</text>

    <rect x="36" y="344" width="68" height="46" fill="none" stroke="#141b2b" stroke-width="2"/>
    <text x="52" y="374">MD</text>
    <rect x="118" y="344" width="124" height="46" fill="none" stroke="#141b2b" stroke-width="2"/>
    <text x="134" y="374">{product.ce_notified_body}</text>
    <rect x="256" y="344" width="170" height="46" fill="#f1f3ff" stroke="#2e477d" stroke-width="2"/>
    <text x="274" y="374" fill="#143065">MAX {temp_limit}</text>
  </g>

  <rect x="36" y="416" width="740" height="304" rx="6" fill="#f9fafb" stroke="#e5e7eb" stroke-width="2"/>
  <text x="56" y="446" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#2e477d">REGULATORY WARNINGS &amp; STORAGE INSTRUCTIONS</text>
  <foreignObject x="56" y="460" width="700" height="240">
    <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: Inter, Arial, sans-serif; font-size: 18px; line-height: 1.5; color: #111827;">{safe_warn}</div>
  </foreignObject>

  <rect x="804" y="130" width="360" height="590" rx="6" fill="#ffffff" stroke="#141b2b" stroke-width="2"/>
  <text x="826" y="160" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#2e477d">GS1 UDI (AIDC + HRI)</text>
  <image x="864" y="190" width="240" height="240" href="data:image/png;base64,{dm_b64}"/>
  <text x="826" y="470" font-family="monospace" font-size="15" font-weight="700" fill="#111827">{udi_info["human_readable"]}</text>
  <text x="826" y="690" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#2e477d">ISO 15415 GRADE A TARGET</text>
</svg>"""

    stem = f"{eco_code}_{product.sku}_{language}"
    svg_path = LABELS_DIR / f"{stem}.svg"
    png_path = LABELS_DIR / f"{stem}.png"
    baseline_png_path = LABELS_DIR / f"{stem}_baseline.png"
    pdf_path = LABELS_DIR / f"{stem}.pdf"

    svg_path.write_text(svg_content, encoding="utf-8")

    # Render Baseline PNG (with original product temp/warning) for genuine SSIM redline diff
    render_label_png(
        product=product,
        warning_text=product.baseline_warning,
        temp_limit=product.storage_temp,
        sterilization=product.sterilization,
        udi_info=udi_info,
        out_path=baseline_png_path,
        version_tag="v2.3-APPROVED",
    )

    # Render Updated PNG
    render_label_png(
        product=product,
        warning_text=warning_text,
        temp_limit=temp_limit,
        sterilization=sterilization,
        udi_info=udi_info,
        out_path=png_path,
        version_tag=version_tag,
    )

    # Compile Print-Ready PDF (150mm x 95mm label stock)
    page_size = (150 * mm, 95 * mm)
    c = canvas.Canvas(str(pdf_path), pagesize=page_size)
    c.drawImage(str(png_path), 0, 0, width=150 * mm, height=95 * mm)
    c.showPage()
    c.save()

    artifact_sha256 = hashlib.sha256(png_path.read_bytes()).hexdigest()

    return {
        "svg_path": str(svg_path),
        "png_path": str(png_path),
        "baseline_png_path": str(baseline_png_path),
        "pdf_path": str(pdf_path),
        "udi_string": udi_info["human_readable"],
        "artifact_sha256": artifact_sha256,
    }
