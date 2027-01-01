#!/usr/bin/env python3
"""Create Elmelegi's two-sided, print-ready business card."""

from __future__ import annotations

import subprocess
from pathlib import Path

import arabic_reshaper
from bidi.algorithm import get_display
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, FloatObject, NameObject
from reportlab.graphics import renderPDF
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.lib.colors import Color, HexColor, black, white
from reportlab.lib.pagesizes import landscape
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "output" / "pdf"
TMP_DIR = ROOT / "tmp" / "pdfs"
LOGO = ROOT / "public" / "brand" / "elmelegi-mark.png"
WORDMARK_SVG = ROOT / "public" / "brand" / "elmelegi-wordmark.svg"
WORDMARK_PNG = TMP_DIR / "elmelegi-wordmark.png"
OUTPUT_PDF = OUTPUT_DIR / "elmelegi-business-card-print.pdf"
TEMP_PDF = TMP_DIR / "elmelegi-business-card-working.pdf"

PAGE_W = 96 * mm
PAGE_H = 56 * mm
BLEED = 3 * mm
TRIM_W = 90 * mm
TRIM_H = 50 * mm

CHARCOAL = HexColor("#0B0A09")
CHARCOAL_2 = HexColor("#15120F")
GOLD = HexColor("#C58B45")
GOLD_LIGHT = HexColor("#E4B86F")
IVORY = HexColor("#F4EFE6")
MUTED = HexColor("#B9AEA0")
WHITE_PANEL = HexColor("#FBF8F2")

ARABIC_FONT = "/System/Library/Fonts/SFArabic.ttf"
LATIN_FONT = "/System/Library/Fonts/Supplemental/Arial.ttf"
LATIN_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
SYMBOL_FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"


def register_fonts() -> None:
    pdfmetrics.registerFont(TTFont("ElmelegiArabic", ARABIC_FONT))
    pdfmetrics.registerFont(TTFont("ElmelegiLatin", LATIN_FONT))
    pdfmetrics.registerFont(TTFont("ElmelegiLatinBold", LATIN_BOLD))
    pdfmetrics.registerFont(TTFont("ElmelegiSymbols", SYMBOL_FONT))


def ar(text: str) -> str:
    return get_display(arabic_reshaper.reshape(text))


def background(c: canvas.Canvas) -> None:
    c.setFillColor(CHARCOAL)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    c.setFillColor(GOLD)
    c.rect(0, PAGE_H - 1.8 * mm, PAGE_W, 1.8 * mm, stroke=0, fill=1)


def draw_logo(c: canvas.Canvas, x: float, y: float, size: float) -> None:
    c.drawImage(ImageReader(str(LOGO)), x, y, size, size, mask="auto", preserveAspectRatio=True)


def build_wordmark() -> None:
    """Render Arabic through CoreText so the brand word is never malformed."""
    subprocess.run(
        ["sips", "-s", "format", "png", str(WORDMARK_SVG), "--out", str(WORDMARK_PNG)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def centered_text(c: canvas.Canvas, text: str, y: float, font: str, size: float, color) -> None:
    centered_at(c, text, PAGE_W / 2, y, font, size, color)


def centered_at(c: canvas.Canvas, text: str, x: float, y: float, font: str, size: float, color) -> None:
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawCentredString(x, y, text)


def spaced_text(c: canvas.Canvas, text: str, center_x: float, y: float, font: str, size: float, spacing: float, color) -> None:
    widths = [pdfmetrics.stringWidth(ch, font, size) for ch in text]
    total = sum(widths) + spacing * max(0, len(text) - 1)
    x = center_x - total / 2
    c.setFillColor(color)
    c.setFont(font, size)
    for ch, width in zip(text, widths):
        c.drawString(x, y, ch)
        x += width + spacing


def front(c: canvas.Canvas) -> None:
    background(c)

    logo_size = 17.5 * mm
    draw_logo(c, (PAGE_W - logo_size) / 2, 33.0 * mm, logo_size)
    wordmark_w = 42.0 * mm
    wordmark_h = wordmark_w * 260 / 720
    c.drawImage(
        ImageReader(str(WORDMARK_PNG)),
        (PAGE_W - wordmark_w) / 2,
        19.7 * mm,
        wordmark_w,
        wordmark_h,
        mask="auto",
        preserveAspectRatio=True,
    )

    c.setStrokeColor(GOLD)
    c.setStrokeAlpha(0.75)
    c.setLineWidth(0.18 * mm)
    c.line(39.5 * mm, 18.2 * mm, 56.5 * mm, 18.2 * mm)

    centered_text(c, ar("كل تفاصيل بيتك تبدأ هنا"), 13.4 * mm, "ElmelegiArabic", 7.8, IVORY)
    centered_text(c, ar("أبواب مصفحة وداخلية، باركيه وأرضيات، تجاليد حوائط"), 8.5 * mm, "ElmelegiArabic", 5.25, MUTED)


def icon_phone(c: canvas.Canvas, cx: float, cy: float) -> None:
    c.saveState()
    c.setFillColor(GOLD)
    c.circle(cx, cy, 3.1 * mm, stroke=0, fill=1)
    c.setFillColor(CHARCOAL)
    c.setFont("ElmelegiSymbols", 11.2)
    c.drawCentredString(cx, cy - 1.35 * mm, "☎")
    c.restoreState()


def icon_pin(c: canvas.Canvas, cx: float, cy: float) -> None:
    c.saveState()
    c.setFillColor(GOLD)
    c.circle(cx, cy, 3.1 * mm, stroke=0, fill=1)
    c.setStrokeColor(CHARCOAL)
    c.setLineWidth(0.44 * mm)
    c.circle(cx, cy + 0.75 * mm, 1.25 * mm, stroke=1, fill=0)
    c.circle(cx, cy + 0.75 * mm, 0.38 * mm, stroke=1, fill=0)
    c.line(cx - 0.85 * mm, cy - 0.1 * mm, cx, cy - 1.85 * mm)
    c.line(cx + 0.85 * mm, cy - 0.1 * mm, cx, cy - 1.85 * mm)
    c.restoreState()


def icon_web(c: canvas.Canvas, cx: float, cy: float) -> None:
    c.saveState()
    c.setFillColor(GOLD)
    c.circle(cx, cy, 3.1 * mm, stroke=0, fill=1)
    c.setStrokeColor(CHARCOAL)
    c.setLineWidth(0.34 * mm)
    c.circle(cx, cy, 1.75 * mm, stroke=1, fill=0)
    c.ellipse(cx - 0.72 * mm, cy - 1.75 * mm, cx + 0.72 * mm, cy + 1.75 * mm, stroke=1, fill=0)
    c.line(cx - 1.6 * mm, cy, cx + 1.6 * mm, cy)
    c.restoreState()


def draw_qr(c: canvas.Canvas, data: str, x: float, y: float, size: float) -> None:
    c.saveState()
    c.setFillColor(WHITE_PANEL)
    c.roundRect(x - 2.2 * mm, y - 2.2 * mm, size + 4.4 * mm, size + 4.4 * mm, 2.2 * mm, stroke=0, fill=1)
    widget = qr.QrCodeWidget(data)
    bounds = widget.getBounds()
    drawing = Drawing(size, size, transform=[size / (bounds[2] - bounds[0]), 0, 0, size / (bounds[3] - bounds[1]), 0, 0])
    widget.barFillColor = black
    drawing.add(widget)
    renderPDF.draw(drawing, c, x, y)
    c.restoreState()


def back(c: canvas.Canvas) -> None:
    background(c)

    text_right = 53.2 * mm
    icon_x = 10.8 * mm

    c.setFillColor(GOLD_LIGHT)
    c.setFont("ElmelegiArabic", 12.2)
    c.drawRightString(text_right, 45.3 * mm, ar("تواصل معنا"))
    c.setFillColor(MUTED)
    c.setFont("ElmelegiArabic", 5.0)
    c.drawRightString(text_right, 41.5 * mm, ar("معرض المليجي، مدينة نصر"))

    c.setStrokeColor(GOLD)
    c.setStrokeAlpha(0.52)
    c.setLineWidth(0.18 * mm)
    c.line(16.7 * mm, 39.1 * mm, text_right, 39.1 * mm)

    # Phone block - every bilingual pair shares the same right edge.
    icon_phone(c, icon_x, 31.9 * mm)
    c.setFillColor(GOLD_LIGHT)
    c.setFont("ElmelegiArabic", 6.2)
    c.drawRightString(text_right, 34.0 * mm, ar("اتصال وواتساب"))
    c.setFillColor(IVORY)
    c.setFont("ElmelegiLatinBold", 9.0)
    c.drawRightString(text_right, 29.7 * mm, "+20 102 933 2389")

    # Address block.
    icon_pin(c, icon_x, 18.8 * mm)
    c.setFillColor(GOLD_LIGHT)
    c.setFont("ElmelegiArabic", 5.8)
    c.drawRightString(text_right, 21.9 * mm, ar("معرض مدينة نصر"))
    c.setFillColor(IVORY)
    c.setFont("ElmelegiArabic", 5.0)
    c.drawRightString(text_right, 18.5 * mm, ar("٢٥ ش هشام لبيب، متفرع من مصطفى النحاس"))
    c.setFillColor(MUTED)
    c.setFont("ElmelegiArabic", 4.5)
    c.drawRightString(text_right, 15.4 * mm, ar("خلف أسماك الشاطىء"))

    # Website block.
    icon_web(c, icon_x, 8.5 * mm)
    c.setFillColor(IVORY)
    c.setFont("ElmelegiLatinBold", 7.1)
    c.drawRightString(text_right, 7.4 * mm, "elmelegi.com")

    c.setStrokeColor(GOLD)
    c.setStrokeAlpha(0.52)
    c.setLineWidth(0.18 * mm)
    c.line(58.2 * mm, 7.2 * mm, 58.2 * mm, 48.7 * mm)

    # Map block.
    logo_size = 7.7 * mm
    qr_center = 76.4 * mm
    draw_logo(c, qr_center - logo_size / 2, 42.2 * mm, logo_size)
    map_url = "https://www.google.com/maps/dir//30.05422,31.349825/@3.080192,101.7409951,4093m/data=!3m1!1e3?entry=ttu&g_ep=EgoyMDI2MDgxOS4wIKXMDSoASAFQAw%3D%3D"
    qr_size = 21.5 * mm
    qr_x = qr_center - qr_size / 2
    qr_y = 18.7 * mm
    qr_center = qr_x + qr_size / 2
    draw_qr(c, map_url, qr_x, qr_y, qr_size)
    centered_at(c, ar("امسح للوصول إلى المعرض"), qr_center, 11.1 * mm, "ElmelegiArabic", 5.4, IVORY)


def add_page_boxes(source: Path, destination: Path) -> None:
    reader = PdfReader(str(source))
    writer = PdfWriter()
    writer.append_pages_from_reader(reader)
    trim_box = ArrayObject([
        FloatObject(BLEED),
        FloatObject(BLEED),
        FloatObject(BLEED + TRIM_W),
        FloatObject(BLEED + TRIM_H),
    ])
    media_box = ArrayObject([FloatObject(0), FloatObject(0), FloatObject(PAGE_W), FloatObject(PAGE_H)])
    for page in writer.pages:
        page[NameObject("/MediaBox")] = media_box
        page[NameObject("/BleedBox")] = media_box
        page[NameObject("/CropBox")] = media_box
        page[NameObject("/TrimBox")] = trim_box
    writer.add_metadata({
        "/Title": "Elmelegi Business Card - Print Ready",
        "/Author": "Elmelegi",
        "/Subject": "Two-sided 90 x 50 mm business card with 3 mm bleed",
    })
    with destination.open("wb") as stream:
        writer.write(stream)


def main() -> None:
    register_fonts()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    build_wordmark()

    c = canvas.Canvas(str(TEMP_PDF), pagesize=(PAGE_W, PAGE_H), pageCompression=1)
    c.setTitle("Elmelegi Business Card - Print Ready")
    front(c)
    c.showPage()
    back(c)
    c.showPage()
    c.save()

    add_page_boxes(TEMP_PDF, OUTPUT_PDF)
    print(OUTPUT_PDF)


if __name__ == "__main__":
    main()
