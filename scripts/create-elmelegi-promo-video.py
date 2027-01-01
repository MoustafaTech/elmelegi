#!/usr/bin/env python3
"""Render Elmelegi's 9:16 Arabic social advertising video."""

from __future__ import annotations

import math
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "video" / "elmelegi-ad"
ASSETS = OUT / "assets"
OVERLAYS = OUT / "overlays"
SCENES = OUT / "scenes"
PREVIEWS = OUT / "previews"
DEPS = OUT / "python-deps"
sys.path.insert(0, str(DEPS))

import arabic_reshaper  # noqa: E402
from bidi.algorithm import get_display  # noqa: E402


WIDTH, HEIGHT, FPS = 1080, 1920, 30
GOLD = (207, 151, 70)
IVORY = (248, 242, 231)
MUTED = (222, 211, 194)
INK = (16, 14, 12)
ARABIC_FONT = "/System/Library/Fonts/SFArabic.ttf"
ARABIC_ROUNDED = "/System/Library/Fonts/SFArabicRounded.ttf"


def run(*args: str) -> None:
    subprocess.run(args, cwd=ROOT, check=True)


def ar(text: str) -> str:
    return get_display(arabic_reshaper.reshape(text))


def font(size: int, rounded: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(ARABIC_ROUNDED if rounded else ARABIC_FONT, size=size)


def fit_mark(max_size: int) -> Image.Image:
    mark = Image.open(ROOT / "public" / "brand" / "elmelegi-mark.png").convert("RGBA")
    mark.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    return mark


def draw_rtl_lines(
    draw: ImageDraw.ImageDraw,
    text: str,
    x: int,
    y: int,
    typeface: ImageFont.FreeTypeFont,
    fill: tuple[int, int, int] | tuple[int, int, int, int],
    spacing: int,
    *,
    anchor: str = "ra",
    stroke_width: int = 0,
    stroke_fill: tuple[int, int, int] | tuple[int, int, int, int] | None = None,
) -> int:
    current_y = y
    for line in text.split("\n"):
        shaped = ar(line)
        box = draw.textbbox((x, current_y), shaped, font=typeface, anchor=anchor, stroke_width=stroke_width)
        draw.text(
            (x, current_y),
            shaped,
            font=typeface,
            fill=fill,
            anchor=anchor,
            stroke_width=stroke_width,
            stroke_fill=stroke_fill,
        )
        current_y += box[3] - box[1] + spacing
    return current_y


def add_bottom_gradient(canvas: Image.Image, top: int = 880, opacity: int = 225) -> None:
    grad = Image.new("RGBA", (WIDTH, HEIGHT - top), (0, 0, 0, 0))
    pixels = grad.load()
    span = HEIGHT - top
    for y in range(span):
        t = y / max(1, span - 1)
        alpha = int(opacity * (t ** 0.75))
        for x in range(WIDTH):
            pixels[x, y] = (8, 7, 6, alpha)
    canvas.alpha_composite(grad, (0, top))


def add_brand_bug(canvas: Image.Image, scene_number: int) -> None:
    draw = ImageDraw.Draw(canvas)
    mark = fit_mark(84)
    canvas.alpha_composite(mark, (892, 92))
    draw.text((870, 112), ar("المليجي"), font=font(43), fill=IVORY, anchor="ra")
    draw.rounded_rectangle((92, 110, 300, 150), radius=20, fill=(8, 7, 6, 145))
    draw.rectangle((100, 127, 100 + int(192 * scene_number / 7), 133), fill=GOLD)


def create_standard_overlay(
    filename: str,
    scene_number: int,
    badge: str,
    headline: str,
    subhead: str,
    *,
    y: int = 1280,
) -> None:
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    add_bottom_gradient(canvas)
    add_brand_bug(canvas, scene_number)
    draw = ImageDraw.Draw(canvas)

    badge_text = ar(badge)
    badge_font = font(34, rounded=True)
    badge_box = draw.textbbox((0, 0), badge_text, font=badge_font)
    badge_width = badge_box[2] - badge_box[0] + 58
    draw.rounded_rectangle((WIDTH - 92 - badge_width, y - 96, WIDTH - 92, y - 38), radius=28, fill=GOLD)
    draw.text((WIDTH - 121, y - 67), badge_text, font=badge_font, fill=INK, anchor="rm")

    bottom = draw_rtl_lines(
        draw,
        headline,
        WIDTH - 92,
        y,
        font(82),
        IVORY,
        18,
        stroke_width=1,
        stroke_fill=(0, 0, 0),
    )
    draw_rtl_lines(draw, subhead, WIDTH - 92, bottom + 22, font(39), MUTED, 10)
    draw.rectangle((92, 1765, WIDTH - 92, 1771), fill=(207, 151, 70, 135))
    canvas.save(OVERLAYS / filename)


def create_end_overlay() -> None:
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    shade = Image.new("RGBA", (WIDTH, HEIGHT), (7, 6, 5, 150))
    canvas.alpha_composite(shade)
    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse((190, 260, 890, 960), fill=(190, 120, 45, 44))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    canvas.alpha_composite(glow)

    draw = ImageDraw.Draw(canvas)
    mark = fit_mark(250)
    canvas.alpha_composite(mark, ((WIDTH - mark.width) // 2, 260))
    draw.text((WIDTH // 2, 555), ar("المليجي"), font=font(92), fill=IVORY, anchor="ma")
    draw.text((WIDTH // 2, 660), ar("بيتك يبدأ هنا"), font=font(54, rounded=True), fill=GOLD, anchor="ma")

    draw.rounded_rectangle((112, 850, WIDTH - 112, 1000), radius=75, fill=(35, 130, 83, 245))
    draw.text((WIDTH // 2, 902), "010 2933 2389", font=ImageFont.truetype("/System/Library/Fonts/SFNS.ttf", 55), fill=(255, 255, 255), anchor="ma")
    draw.text((WIDTH // 2, 968), ar("واتساب واتصال"), font=font(34, rounded=True), fill=(232, 255, 241), anchor="ma")

    draw.text((WIDTH // 2, 1128), ar("زورنا في مدينة نصر"), font=font(52), fill=IVORY, anchor="ma")
    draw.text((WIDTH // 2, 1202), ar("شارع أبو داوود الظاهري • الحي العاشر"), font=font(35), fill=MUTED, anchor="ma")
    draw.rounded_rectangle((244, 1325, WIDTH - 244, 1422), radius=48, outline=GOLD, width=3, fill=(10, 9, 8, 120))
    draw.text((WIDTH // 2, 1370), ar("شوف الخامات على الطبيعة"), font=font(35, rounded=True), fill=IVORY, anchor="mm")
    draw.text((WIDTH // 2, 1675), "ELMELEGI", font=ImageFont.truetype("/System/Library/Fonts/SFNS.ttf", 28), fill=GOLD, anchor="ma")
    canvas.save(OVERLAYS / "07-end.png")


def build_overlays() -> None:
    create_standard_overlay(
        "01-hook.png",
        1,
        "ابدأ صح",
        "بيتك… مش مجرد مساحة",
        "كل تفصيلة فيه بتحكي ذوقك",
        y=1300,
    )
    create_standard_overlay(
        "02-armored.png",
        2,
        "أبواب مصفحة",
        "أمان يليق ببيتك",
        "موديلات مختارة • حضور قوي • تفاصيل متقنة",
    )
    create_standard_overlay(
        "03-interior.png",
        3,
        "أبواب داخلية",
        "التفاصيل تصنع الذوق",
        "خطوط هادئة وتشطيبات تكمل كل مساحة",
    )
    create_standard_overlay(
        "04-flooring.png",
        4,
        "باركيه وأرضيات",
        "الدفء يبدأ من الأرض",
        "ألوان وخامات تغيّر إحساس المكان",
    )
    create_standard_overlay(
        "05-panels.png",
        5,
        "تجاليد حوائط",
        "حائط واحد… يغيّر المشهد",
        "ملمس وعمق ولمسة عصرية واضحة",
    )
    create_standard_overlay(
        "06-all.png",
        6,
        "كل بيتك",
        "اختياراتك كلها\nفي مكان واحد",
        "من الباب… للحائط والأرضية",
        y=1230,
    )
    create_end_overlay()


def generate_music(duration: float = 19.9, sample_rate: int = 48000) -> None:
    rng = np.random.default_rng(27)
    count = int(duration * sample_rate)
    t = np.arange(count, dtype=np.float64) / sample_rate
    audio = np.zeros(count, dtype=np.float64)
    progression = [
        (146.83, 174.61, 220.00),  # Dm
        (116.54, 146.83, 174.61),  # Bb
        (130.81, 164.81, 196.00),  # C
        (110.00, 138.59, 164.81),  # Am
    ]
    section = duration / len(progression)
    for index, chord in enumerate(progression):
        start = int(index * section * sample_rate)
        end = min(count, int((index + 1) * section * sample_rate))
        local_t = np.arange(end - start, dtype=np.float64) / sample_rate
        envelope = np.sin(np.linspace(0, math.pi, end - start)) ** 0.35
        pad = sum(np.sin(2 * math.pi * f * local_t + index * 0.25) for f in chord)
        pad += 0.35 * sum(np.sin(2 * math.pi * (f / 2) * local_t) for f in chord)
        audio[start:end] += 0.09 * pad * envelope

    for beat in np.arange(0.15, duration, 0.75):
        start = int(beat * sample_rate)
        length = min(int(0.26 * sample_rate), count - start)
        lt = np.arange(length) / sample_rate
        kick = np.sin(2 * math.pi * (72 - 32 * lt) * lt) * np.exp(-16 * lt)
        audio[start : start + length] += 0.24 * kick

    for pulse in np.arange(0.45, duration, 0.375):
        start = int(pulse * sample_rate)
        length = min(int(0.09 * sample_rate), count - start)
        lt = np.arange(length) / sample_rate
        noise = rng.normal(0, 1, length)
        audio[start : start + length] += 0.018 * noise * np.exp(-45 * lt)

    for note_time, freq in [(0.0, 440.0), (5.3, 523.25), (10.6, 587.33), (15.9, 659.25)]:
        start = int(note_time * sample_rate)
        length = min(int(1.6 * sample_rate), count - start)
        lt = np.arange(length) / sample_rate
        chime = (np.sin(2 * math.pi * freq * lt) + 0.4 * np.sin(2 * math.pi * freq * 2.01 * lt))
        audio[start : start + length] += 0.035 * chime * np.exp(-2.9 * lt)

    fade = np.ones(count)
    fade_in = int(0.45 * sample_rate)
    fade_out = int(1.2 * sample_rate)
    fade[:fade_in] = np.linspace(0, 1, fade_in)
    fade[-fade_out:] = np.linspace(1, 0, fade_out)
    audio *= fade
    audio = np.tanh(audio * 1.25)
    stereo = np.column_stack((audio * 0.96, audio))
    pcm = np.int16(np.clip(stereo, -1, 1) * 32767)
    with wave.open(str(ASSETS / "music.wav"), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(pcm.tobytes())


def generate_voiceover() -> None:
    script = (
        "بيتك يستاهل بداية تليق بيه. "
        "مع المليجي، أبواب مصفحة للأمان، أبواب داخلية بذوقك، "
        "أرضيات تدفي المكان، وتجاليد تصنع الفرق. "
        "شوف كل الخامات والألوان على الطبيعة في معرضنا بمدينة نصر. "
        "المليجي. بيتك يبدأ هنا."
    )
    run("say", "-v", "Majed", "-r", "242", "-o", str(ASSETS / "voice.aiff"), script)
    run(
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(ASSETS / "voice.aiff"),
        "-af",
        "highpass=f=90,lowpass=f=10500,acompressor=threshold=-18dB:ratio=2.2:attack=18:release=160,alimiter=limit=0.92",
        "-ar",
        "48000",
        str(ASSETS / "voice.wav"),
    )


def render_scene(index: int, image_path: Path, overlay_path: Path, duration: float, zoom: float) -> Path:
    output = SCENES / f"{index:02d}.mp4"
    frames = int(duration * FPS)
    zoom_step = (zoom - 1.0) / max(1, frames)
    filtergraph = (
        f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
        f"crop={WIDTH}:{HEIGHT},"
        f"zoompan=z='min(zoom+{zoom_step:.7f},{zoom:.4f})':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},"
        "eq=contrast=1.035:saturation=1.06:brightness=-0.018[bg];"
        "[bg][1:v]overlay=0:0:format=auto,format=yuv420p[out]"
    )
    run(
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-loop",
        "1",
        "-framerate",
        str(FPS),
        "-i",
        str(image_path),
        "-i",
        str(overlay_path),
        "-filter_complex",
        filtergraph,
        "-map",
        "[out]",
        "-t",
        str(duration),
        "-r",
        str(FPS),
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-an",
        str(output),
    )
    return output


def assemble_video(scene_paths: list[Path]) -> Path:
    video_only = OUT / "elmelegi-promo-vertical-video-only.mp4"
    transition = 0.35
    offsets = [2.65, 5.30, 7.95, 10.60, 13.25, 15.90]
    styles = ["fade", "smoothleft", "fade", "smoothup", "fadeblack", "fade"]
    parts = []
    previous = "[0:v]"
    for idx, (offset, style) in enumerate(zip(offsets, styles), start=1):
        out_label = f"[x{idx}]"
        parts.append(f"{previous}[{idx}:v]xfade=transition={style}:duration={transition}:offset={offset}{out_label}")
        previous = out_label
    filtergraph = ";".join(parts)
    command = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    for scene in scene_paths:
        command += ["-i", str(scene)]
    command += [
        "-filter_complex",
        filtergraph,
        "-map",
        previous,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(video_only),
    ]
    run(*command)

    final = OUT / "elmelegi-promo-vertical-20s.mp4"
    run(
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(video_only),
        "-i",
        str(ASSETS / "music.wav"),
        "-i",
        str(ASSETS / "voice.wav"),
        "-filter_complex",
        "[1:a]volume=0.55[music];[2:a]volume=1.38,adelay=420|420[voice];[music][voice]amix=inputs=2:duration=first:dropout_transition=0,loudnorm=I=-15:TP=-1.0:LRA=7[a]",
        "-map",
        "0:v",
        "-map",
        "[a]",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-b:a",
        "192k",
        "-t",
        "19.9",
        "-movflags",
        "+faststart",
        str(final),
    )
    return final


def create_previews(final: Path) -> None:
    run(
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        "11.2",
        "-i",
        str(final),
        "-frames:v",
        "1",
        str(PREVIEWS / "elmelegi-promo-cover.jpg"),
    )
    run(
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(final),
        "-vf",
        "fps=1/3.2,scale=270:480,tile=4x2",
        "-frames:v",
        "1",
        str(PREVIEWS / "elmelegi-promo-contact-sheet.jpg"),
    )


def main() -> None:
    for directory in (ASSETS, OVERLAYS, SCENES, PREVIEWS):
        directory.mkdir(parents=True, exist_ok=True)

    generated_source = Path("/Users/work/.codex/generated_images/01a018ee-e6d7-71a2-b4c0-faad271fe5b4/exec-6ce36bcc-bb39-4414-82c4-d67a8b54b687.png")
    generated_asset = ASSETS / "generated-hero.png"
    if not generated_asset.exists():
        shutil.copy2(generated_source, generated_asset)

    build_overlays()
    generate_music()
    generate_voiceover()

    specs = [
        (1, generated_asset, OVERLAYS / "01-hook.png", 3.0, 1.055),
        (2, ROOT / "public/catalog/branded/13-elmelegi-installed-v4.webp", OVERLAYS / "02-armored.png", 3.0, 1.065),
        (3, ROOT / "public/catalog/branded/21-elmelegi-v3.webp", OVERLAYS / "03-interior.png", 3.0, 1.055),
        (4, ROOT / "public/catalog/branded/83-elmelegi-v3.webp", OVERLAYS / "04-flooring.png", 3.0, 1.070),
        (5, ROOT / "public/catalog/branded/wp-137-elmelegi-v2.webp", OVERLAYS / "05-panels.png", 3.0, 1.055),
        (6, ROOT / "public/brand/elmelegi-collection-hero.webp", OVERLAYS / "06-all.png", 3.0, 1.065),
        (7, ROOT / "public/brand/storefront.jpg", OVERLAYS / "07-end.png", 4.0, 1.035),
    ]
    scenes = [render_scene(*spec) for spec in specs]
    final = assemble_video(scenes)
    create_previews(final)
    print(final)


if __name__ == "__main__":
    main()
