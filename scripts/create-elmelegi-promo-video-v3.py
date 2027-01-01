#!/usr/bin/env python3
"""Render Elmelegi's calm, continuous, music-only house walkthrough ad."""

from __future__ import annotations

import importlib.util
import math
import subprocess
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "video" / "elmelegi-ad-v3"
ASSETS = OUT / "assets"
OVERLAYS = OUT / "overlays"
SCENES = OUT / "scenes"
PREVIEWS = OUT / "previews"
WIDTH, HEIGHT, FPS = 1080, 1920, 30
GOLD = (207, 151, 70)
IVORY = (250, 246, 238)
MUTED = (225, 216, 201)
INK = (15, 13, 11)
FONT_AR = "/System/Library/Fonts/SFArabic.ttf"
FONT_ROUNDED = "/System/Library/Fonts/SFArabicRounded.ttf"
FONT_LATIN = "/System/Library/Fonts/SFNS.ttf"


def load_v2_helpers():
    path = ROOT / "scripts" / "create-elmelegi-promo-video-v2.py"
    spec = importlib.util.spec_from_file_location("elmelegi_v2_helpers", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


HELPERS = load_v2_helpers()
ar = HELPERS.ar


def run(*args: str) -> None:
    subprocess.run(args, cwd=ROOT, check=True)


def font(size: int, rounded: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_ROUNDED if rounded else FONT_AR, size=size)


def mark(max_size: int) -> Image.Image:
    image = Image.open(ROOT / "public" / "brand" / "elmelegi-mark.png").convert("RGBA")
    image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    return image


def brand_bug(canvas: Image.Image) -> None:
    draw = ImageDraw.Draw(canvas)
    logo = mark(62)
    canvas.alpha_composite(logo, (922, 86))
    draw.text((904, 104), ar("المليجي"), font=font(35), fill=IVORY, anchor="ra")


def label_overlay(filename: str, label: str | None) -> None:
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    brand_bug(canvas)
    if label:
        draw = ImageDraw.Draw(canvas)
        shaped = ar(label)
        typeface = font(42, rounded=True)
        box = draw.textbbox((0, 0), shaped, font=typeface)
        width = box[2] - box[0] + 76
        left = (WIDTH - width) // 2
        draw.rounded_rectangle((left, 1598, left + width, 1686), radius=44, fill=(8, 7, 6, 174), outline=(207, 151, 70, 155), width=2)
        draw.text((WIDTH // 2, 1640), shaped, font=typeface, fill=IVORY, anchor="mm")
    canvas.save(OVERLAYS / filename)


def final_overlay() -> None:
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    shade = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shade)
    for y in range(HEIGHT):
        distance = abs((y / HEIGHT) - 0.46)
        alpha = int(82 + distance * 165)
        sdraw.line((0, y, WIDTH, y), fill=(5, 5, 4, min(alpha, 188)))
    canvas.alpha_composite(shade)

    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((240, 135, 840, 735), fill=(207, 151, 70, 42))
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(110)))
    draw = ImageDraw.Draw(canvas)
    logo = mark(180)
    canvas.alpha_composite(logo, ((WIDTH - logo.width) // 2, 225))
    draw.text((WIDTH // 2, 430), ar("المليجي"), font=font(74), fill=IVORY, anchor="ma")
    draw.text((WIDTH // 2, 645), "290+", font=ImageFont.truetype(FONT_LATIN, 96), fill=GOLD, anchor="ma")
    draw.text((WIDTH // 2, 760), ar("موديل للاختيار"), font=font(47, rounded=True), fill=IVORY, anchor="ma")

    draw.rounded_rectangle((158, 915, WIDTH - 158, 1049), radius=67, fill=(31, 137, 82, 244))
    draw.text((WIDTH // 2, 954), "010 2933 2389", font=ImageFont.truetype(FONT_LATIN, 53), fill=(255, 255, 255), anchor="ma")
    draw.text((WIDTH // 2, 1018), ar("واتساب واتصال"), font=font(29, rounded=True), fill=(230, 255, 239), anchor="ma")
    draw.text((WIDTH // 2, 1208), ar("مدينة نصر"), font=font(43), fill=IVORY, anchor="ma")
    draw.text((WIDTH // 2, 1272), ar("أبو داوود الظاهري"), font=font(31), fill=MUTED, anchor="ma")
    canvas.save(OVERLAYS / "08-final.png")


def build_overlays() -> None:
    labels = [
        ("01.png", None),
        ("02.png", "أبواب مصفحة"),
        ("03.png", None),
        ("04.png", "أبواب داخلية"),
        ("05.png", "أرضيات وباركيه"),
        ("06.png", None),
        ("07.png", "تجاليد حوائط"),
    ]
    for filename, label in labels:
        label_overlay(filename, label)
    final_overlay()


def calm_music(duration: float = 21.0, sample_rate: int = 48000) -> None:
    rng = np.random.default_rng(114)
    total = int(duration * sample_rate)
    mix = np.zeros(total, dtype=np.float64)
    bpm = 88.0
    beat = 60.0 / bpm
    progression = [
        (73.42, 146.83, 174.61, 220.00, 261.63),
        (58.27, 116.54, 146.83, 174.61, 220.00),
        (87.31, 174.61, 220.00, 261.63, 329.63),
        (65.41, 130.81, 164.81, 196.00, 293.66),
    ]
    section = duration / 4

    for index, chord in enumerate(progression):
        start = int(index * section * sample_rate)
        end = min(total, int((index + 1) * section * sample_rate))
        local = np.arange(end - start) / sample_rate
        envelope = np.sin(np.linspace(0, math.pi, end - start)) ** 0.22
        pad = sum(np.sin(2 * math.pi * frequency * local + index * 0.12) for frequency in chord[1:])
        pad += 0.4 * np.sin(2 * math.pi * chord[0] * local)
        mix[start:end] += 0.043 * pad * envelope

    note_sets = [
        [293.66, 349.23, 440.00, 523.25],
        [233.08, 293.66, 349.23, 440.00],
        [349.23, 440.00, 523.25, 659.25],
        [261.63, 329.63, 392.00, 587.33],
    ]
    for index, moment in enumerate(np.arange(0.55, duration - 0.5, beat)):
        section_index = min(3, int(moment / section))
        frequency = note_sets[section_index][index % 4]
        start = int(moment * sample_rate)
        length = min(int(0.72 * sample_rate), total - start)
        local = np.arange(length) / sample_rate
        felt = np.sin(2 * math.pi * frequency * local) + 0.18 * np.sin(4 * math.pi * frequency * local)
        mix[start : start + length] += 0.036 * felt * np.exp(-5.2 * local)

    for index, moment in enumerate(np.arange(0, duration, beat)):
        start = int(moment * sample_rate)
        length = min(int(0.28 * sample_rate), total - start)
        local = np.arange(length) / sample_rate
        if index % 2 == 0:
            kick = np.sin(2 * math.pi * (62 - 23 * local) * local) * np.exp(-16 * local)
            mix[start : start + length] += 0.13 * kick
        brush_length = min(int(0.12 * sample_rate), total - start)
        brush_t = np.arange(brush_length) / sample_rate
        brush = rng.normal(0, 1, brush_length)
        brush -= np.convolve(brush, np.ones(16) / 16, mode="same")
        mix[start : start + brush_length] += 0.008 * brush * np.exp(-32 * brush_t)

    bass_notes = [73.42, 58.27, 87.31, 65.41]
    for index, moment in enumerate(np.arange(0, duration, beat * 2)):
        frequency = bass_notes[min(3, int(moment / section))]
        start = int(moment * sample_rate)
        length = min(int(1.1 * sample_rate), total - start)
        local = np.arange(length) / sample_rate
        bass = np.sin(2 * math.pi * frequency * local)
        mix[start : start + length] += 0.055 * bass * np.exp(-2.9 * local)

    final_start = int(max(0, duration - 4.2) * sample_rate)
    final_t = np.arange(total - final_start) / sample_rate
    resolve = np.sin(2 * math.pi * 523.25 * final_t) + 0.32 * np.sin(2 * math.pi * 783.99 * final_t)
    mix[final_start:] += 0.018 * resolve * np.exp(-0.62 * final_t)

    fade_in = int(0.7 * sample_rate)
    fade_out = int(1.4 * sample_rate)
    mix[:fade_in] *= np.linspace(0, 1, fade_in)
    mix[-fade_out:] *= np.linspace(1, 0, fade_out)
    mix = np.tanh(mix * 1.35)
    stereo = np.column_stack((mix * 0.98, mix))
    pcm = np.int16(np.clip(stereo, -1, 1) * 32767)
    with wave.open(str(ASSETS / "calm-premium-music.wav"), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(sample_rate)
        output.writeframes(pcm.tobytes())


def render_scene(index: int, image_path: Path, overlay_path: Path, duration: float, turn: float = 0.0, pull_back: bool = False) -> Path:
    output = SCENES / f"{index:02d}.mp4"
    frames = int(duration * FPS)
    n = max(1, frames - 1)
    progress = f"(1-cos(PI*on/{n}))/2"
    if pull_back:
        zoom = f"1.055-0.045*{progress}"
    else:
        zoom = f"1.012+0.050*{progress}"
    x = f"iw/2-(iw/zoom/2)+{turn:.2f}*{progress}"
    y = "ih/2-(ih/zoom/2)"
    if index == 8:
        overlay_chain = "format=rgba,fade=t=in:st=0.55:d=0.65:alpha=1"
    else:
        overlay_chain = f"format=rgba,fade=t=in:st=0.70:d=0.45:alpha=1,fade=t=out:st={duration - 0.75:.2f}:d=0.45:alpha=1"
    graph = (
        f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},"
        f"zoompan=z='{zoom}':x='{x}':y='{y}':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},"
        "eq=contrast=1.025:saturation=1.035:brightness=-0.010[bg];"
        f"[1:v]{overlay_chain}[ov];[bg][ov]overlay=0:0:format=auto,format=yuv420p[out]"
    )
    run(
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-loop", "1", "-framerate", str(FPS), "-i", str(image_path),
        "-loop", "1", "-framerate", str(FPS), "-i", str(overlay_path),
        "-filter_complex", graph, "-map", "[out]", "-t", str(duration), "-r", str(FPS),
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-an", str(output),
    )
    return output


def assemble(scenes: list[Path], durations: list[float]) -> Path:
    transition = 0.55
    offsets = []
    elapsed = durations[0] - transition
    offsets.append(elapsed)
    for duration in durations[1:-1]:
        elapsed += duration - transition
        offsets.append(elapsed)

    video_only = OUT / "elmelegi-calm-walkthrough-video-only.mp4"
    graph = []
    previous = "[0:v]"
    for index, offset in enumerate(offsets, start=1):
        label = f"[x{index}]"
        graph.append(f"{previous}[{index}:v]xfade=transition=fade:duration={transition}:offset={offset:.3f}{label}")
        previous = label
    command = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    for scene in scenes:
        command += ["-i", str(scene)]
    command += [
        "-filter_complex", ";".join(graph), "-map", previous,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(video_only),
    ]
    run(*command)

    total_duration = sum(durations) - transition * (len(durations) - 1)
    final = OUT / "elmelegi-promo-calm-continuous-music-only-19s.mp4"
    run(
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(video_only), "-i", str(ASSETS / "calm-premium-music.wav"),
        "-filter_complex", "[1:a]loudnorm=I=-16:TP=-1.2:LRA=7[a]",
        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-ar", "48000", "-b:a", "192k",
        "-t", f"{total_duration:.3f}", "-movflags", "+faststart", str(final),
    )
    return final


def create_previews(final: Path) -> None:
    run("ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", "16.2", "-i", str(final), "-frames:v", "1", str(PREVIEWS / "cover.jpg"))
    times = [1.2, 3.5, 5.7, 8.0, 10.3, 12.6, 14.9, 17.3]
    frames = []
    for index, moment in enumerate(times, start=1):
        frame = PREVIEWS / f"frame-{index:02d}.jpg"
        run("ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", str(moment), "-i", str(final), "-frames:v", "1", str(frame))
        frames.append(frame)
    command = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    for frame in frames:
        command += ["-i", str(frame)]
    command += [
        "-filter_complex",
        "[0]scale=270:480[a];[1]scale=270:480[b];[2]scale=270:480[c];[3]scale=270:480[d];[4]scale=270:480[e];[5]scale=270:480[f];[6]scale=270:480[g];[7]scale=270:480[h];[a][b][c][d]hstack=4[top];[e][f][g][h]hstack=4[bottom];[top][bottom]vstack",
        "-frames:v", "1", str(PREVIEWS / "contact-sheet.jpg"),
    ]
    run(*command)


def main() -> None:
    for directory in (ASSETS, OVERLAYS, SCENES, PREVIEWS):
        directory.mkdir(parents=True, exist_ok=True)
    build_overlays()
    durations = [2.80, 2.70, 2.60, 2.70, 2.60, 2.60, 2.70, 3.80]
    total_duration = sum(durations) - 0.55 * (len(durations) - 1)
    calm_music(total_duration)
    specs = [
        (1, ASSETS / "01-open-door.png", OVERLAYS / "01.png", durations[0], 0.0, False),
        (2, ASSETS / "02-entry-hall.png", OVERLAYS / "02.png", durations[1], 0.0, False),
        (3, ASSETS / "03-hallway-bridge.png", OVERLAYS / "03.png", durations[2], 12.0, False),
        (4, ASSETS / "04-living-room-turn.png", OVERLAYS / "04.png", durations[3], 18.0, False),
        (5, ASSETS / "05-flooring-walk.png", OVERLAYS / "05.png", durations[4], 0.0, False),
        (6, ASSETS / "06-floor-to-panel-bridge.png", OVERLAYS / "06.png", durations[5], 14.0, False),
        (7, ASSETS / "07-panel-turn.png", OVERLAYS / "07.png", durations[6], 16.0, False),
        (8, ASSETS / "08-final-reveal.png", OVERLAYS / "08-final.png", durations[7], 0.0, True),
    ]
    scenes = [render_scene(*spec) for spec in specs]
    final = assemble(scenes, durations)
    create_previews(final)
    print(final)


if __name__ == "__main__":
    main()
