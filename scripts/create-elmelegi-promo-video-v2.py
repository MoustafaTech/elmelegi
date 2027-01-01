#!/usr/bin/env python3
"""Render Elmelegi's connected house-walkthrough, music-only social ad."""

from __future__ import annotations

import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "video" / "elmelegi-ad-v2"
ASSETS = OUT / "assets"
OVERLAYS = OUT / "overlays"
SCENES = OUT / "scenes"
PREVIEWS = OUT / "previews"
sys.path.insert(0, str(ROOT / "output" / "video" / "elmelegi-ad" / "python-deps"))

import arabic_reshaper  # noqa: E402
from bidi.algorithm import get_display  # noqa: E402


WIDTH, HEIGHT, FPS = 1080, 1920, 30
GOLD = (207, 151, 70)
IVORY = (250, 245, 236)
MUTED = (224, 214, 198)
INK = (15, 13, 11)
FONT_AR = "/System/Library/Fonts/SFArabic.ttf"
FONT_ROUNDED = "/System/Library/Fonts/SFArabicRounded.ttf"
FONT_LATIN = "/System/Library/Fonts/SFNS.ttf"


def run(*args: str) -> None:
    subprocess.run(args, cwd=ROOT, check=True)


def ar(text: str) -> str:
    return get_display(arabic_reshaper.reshape(text))


def font(size: int, rounded: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_ROUNDED if rounded else FONT_AR, size=size)


def mark(max_size: int) -> Image.Image:
    image = Image.open(ROOT / "public" / "brand" / "elmelegi-mark.png").convert("RGBA")
    image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    return image


def add_brand_bug(canvas: Image.Image, step: int) -> None:
    draw = ImageDraw.Draw(canvas)
    brand_mark = mark(72)
    canvas.alpha_composite(brand_mark, (910, 88))
    draw.text((889, 108), ar("المليجي"), font=font(39), fill=IVORY, anchor="ra")
    draw.rounded_rectangle((88, 112, 276, 148), radius=18, fill=(8, 7, 6, 135))
    draw.rounded_rectangle((96, 125, 268, 133), radius=4, fill=(255, 255, 255, 42))
    draw.rounded_rectangle((96, 125, 96 + int(172 * step / 6), 133), radius=4, fill=GOLD)


def soft_bottom_gradient(canvas: Image.Image, top: int = 1120) -> None:
    height = HEIGHT - top
    alpha = Image.new("L", (1, height))
    alpha.putdata([int(210 * ((y / max(1, height - 1)) ** 1.1)) for y in range(height)])
    alpha = alpha.resize((WIDTH, height))
    shade = Image.new("RGBA", (WIDTH, height), (7, 6, 5, 0))
    shade.putalpha(alpha)
    canvas.alpha_composite(shade, (0, top))


def make_scene_overlay(filename: str, step: int, eyebrow: str, headline: str, subline: str) -> None:
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    soft_bottom_gradient(canvas)
    add_brand_bug(canvas, step)
    draw = ImageDraw.Draw(canvas)
    x = WIDTH - 86
    y = 1390
    eye = ar(eyebrow)
    eye_font = font(30, rounded=True)
    eye_box = draw.textbbox((0, 0), eye, font=eye_font)
    eye_w = eye_box[2] - eye_box[0] + 48
    draw.rounded_rectangle((x - eye_w, y - 92, x, y - 38), radius=27, fill=GOLD)
    draw.text((x - 24, y - 65), eye, font=eye_font, fill=INK, anchor="rm")
    draw.text((x, y), ar(headline), font=font(73), fill=IVORY, anchor="ra", stroke_width=1, stroke_fill=(0, 0, 0))
    draw.text((x, y + 115), ar(subline), font=font(35), fill=MUTED, anchor="ra")
    draw.rounded_rectangle((86, 1772, WIDTH - 86, 1778), radius=3, fill=(207, 151, 70, 150))
    canvas.save(OVERLAYS / filename)


def make_final_overlay() -> None:
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    shade = Image.new("RGBA", (WIDTH, HEIGHT), (5, 5, 4, 0))
    sdraw = ImageDraw.Draw(shade)
    for y in range(HEIGHT):
        opacity = int(95 + 100 * abs((y / HEIGHT) - 0.47))
        sdraw.line((0, y, WIDTH, y), fill=(5, 5, 4, min(205, opacity)))
    canvas.alpha_composite(shade)

    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((208, 160, 872, 830), fill=(207, 151, 70, 48))
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
    draw = ImageDraw.Draw(canvas)
    brand_mark = mark(210)
    canvas.alpha_composite(brand_mark, ((WIDTH - brand_mark.width) // 2, 250))
    draw.text((WIDTH // 2, 485), ar("المليجي"), font=font(85), fill=IVORY, anchor="ma")
    draw.text((WIDTH // 2, 585), ar("بيتك يبدأ هنا"), font=font(48, rounded=True), fill=GOLD, anchor="ma")
    draw.text((WIDTH // 2, 755), ar("أبواب، أرضيات، تجاليد حوائط"), font=font(36), fill=MUTED, anchor="ma")

    draw.rounded_rectangle((130, 930, WIDTH - 130, 1075), radius=73, fill=(31, 137, 82, 245))
    draw.text((WIDTH // 2, 973), "010 2933 2389", font=ImageFont.truetype(FONT_LATIN, 56), fill=(255, 255, 255), anchor="ma")
    draw.text((WIDTH // 2, 1040), ar("واتساب واتصال"), font=font(31, rounded=True), fill=(229, 255, 239), anchor="ma")
    draw.text((WIDTH // 2, 1228), ar("شوف الخامات على الطبيعة"), font=font(45), fill=IVORY, anchor="ma")
    draw.text((WIDTH // 2, 1302), ar("أبو داوود الظاهري، مدينة نصر"), font=font(34), fill=MUTED, anchor="ma")
    draw.rounded_rectangle((280, 1430, WIDTH - 280, 1523), radius=46, outline=GOLD, width=3, fill=(8, 7, 6, 115))
    draw.text((WIDTH // 2, 1474), ar("زور معرض المليجي"), font=font(34, rounded=True), fill=IVORY, anchor="mm")
    canvas.save(OVERLAYS / "06-final.png")


def build_overlays() -> None:
    make_scene_overlay("01-open-door.png", 1, "ادخل", "بيتك… بشكل مختلف", "رحلة تبدأ من أول خطوة")
    make_scene_overlay("02-entry-hall.png", 2, "الأمان", "البداية من الباب", "باب مصفح بحضور يطمنك")
    make_scene_overlay("03-living-room.png", 3, "التفاصيل", "كل زاوية تكمل ذوقك", "أبواب داخلية متناغمة مع المساحة")
    make_scene_overlay("04-flooring.png", 4, "الأرضيات", "دفء تحت كل خطوة", "باركيه وخامات تغيّر إحساس المكان")
    make_scene_overlay("05-panels.png", 5, "الحائط", "تفصيلة تصنع المشهد", "تجاليد تضيف عمقاً وحضوراً")
    make_final_overlay()


def make_ad_music(duration: float = 19.5, sample_rate: int = 48000) -> None:
    rng = np.random.default_rng(67)
    total = int(duration * sample_rate)
    t = np.arange(total) / sample_rate
    mix = np.zeros(total, dtype=np.float64)
    bpm = 112.0
    beat = 60.0 / bpm
    chords = [
        (73.42, 146.83, 174.61, 220.00),
        (58.27, 116.54, 146.83, 174.61),
        (65.41, 130.81, 164.81, 196.00),
        (55.00, 110.00, 138.59, 164.81),
    ]

    section = duration / 4
    for idx, chord in enumerate(chords):
        start = int(idx * section * sample_rate)
        end = min(total, int((idx + 1) * section * sample_rate))
        local = np.arange(end - start) / sample_rate
        env = np.sin(np.linspace(0, math.pi, end - start)) ** 0.3
        pad = sum(np.sin(2 * math.pi * f * local + idx * 0.18) for f in chord[1:])
        pad += 0.45 * np.sin(2 * math.pi * chord[0] * local)
        mix[start:end] += 0.052 * pad * env

    for n, moment in enumerate(np.arange(0, duration, beat)):
        start = int(moment * sample_rate)
        length = min(int(0.30 * sample_rate), total - start)
        local = np.arange(length) / sample_rate
        kick = np.sin(2 * math.pi * (82 - 45 * local) * local) * np.exp(-18 * local)
        mix[start : start + length] += 0.32 * kick
        if n % 4 in (1, 3):
            clap_len = min(int(0.16 * sample_rate), total - start)
            clap_t = np.arange(clap_len) / sample_rate
            clap = rng.normal(0, 1, clap_len) * np.exp(-30 * clap_t)
            mix[start : start + clap_len] += 0.045 * clap

    for moment in np.arange(0.25 * beat, duration, 0.5 * beat):
        start = int(moment * sample_rate)
        length = min(int(0.07 * sample_rate), total - start)
        local = np.arange(length) / sample_rate
        hat = rng.normal(0, 1, length)
        hat -= np.convolve(hat, np.ones(10) / 10, mode="same")
        mix[start : start + length] += 0.018 * hat * np.exp(-58 * local)

    arp_frequencies = [293.66, 349.23, 440.00, 523.25, 440.00, 349.23]
    for index, moment in enumerate(np.arange(0.45, duration - 0.3, beat / 2)):
        start = int(moment * sample_rate)
        length = min(int(0.24 * sample_rate), total - start)
        local = np.arange(length) / sample_rate
        freq = arp_frequencies[index % len(arp_frequencies)]
        pluck = (np.sin(2 * math.pi * freq * local) + 0.22 * np.sin(4 * math.pi * freq * local))
        mix[start : start + length] += 0.026 * pluck * np.exp(-13 * local)

    transitions = [3.05, 6.10, 9.15, 12.20, 15.25]
    for moment in transitions:
        riser_start = max(0, int((moment - 0.42) * sample_rate))
        riser_len = min(int(0.42 * sample_rate), total - riser_start)
        local = np.linspace(0, 1, riser_len)
        noise = rng.normal(0, 1, riser_len)
        smooth = np.convolve(noise, np.ones(24) / 24, mode="same")
        mix[riser_start : riser_start + riser_len] += 0.032 * smooth * (local ** 2)
        impact_start = int(moment * sample_rate)
        impact_len = min(int(0.38 * sample_rate), total - impact_start)
        impact_t = np.arange(impact_len) / sample_rate
        impact = np.sin(2 * math.pi * (68 - 30 * impact_t) * impact_t) * np.exp(-11 * impact_t)
        mix[impact_start : impact_start + impact_len] += 0.21 * impact

    final_start = int(15.25 * sample_rate)
    final_t = np.arange(total - final_start) / sample_rate
    shimmer = np.sin(2 * math.pi * 659.25 * final_t) + 0.45 * np.sin(2 * math.pi * 987.77 * final_t)
    mix[final_start:] += 0.028 * shimmer * np.exp(-0.75 * final_t)

    fade = np.ones(total)
    fade[: int(0.35 * sample_rate)] = np.linspace(0, 1, int(0.35 * sample_rate))
    fade[-int(1.0 * sample_rate) :] = np.linspace(1, 0, int(1.0 * sample_rate))
    mix *= fade
    mix = np.tanh(mix * 1.45)
    stereo = np.column_stack((mix * 0.97, mix))
    pcm = np.int16(np.clip(stereo, -1, 1) * 32767)
    with wave.open(str(ASSETS / "advertising-music.wav"), "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(sample_rate)
        output.writeframes(pcm.tobytes())


def render_scene(index: int, image_path: Path, overlay_path: Path, motion: str, duration: float = 3.5) -> Path:
    output = SCENES / f"{index:02d}.mp4"
    frames = int(duration * FPS)
    motion_filters = {
        "push": "z='min(zoom+0.00115,1.125)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
        "push_soft": "z='min(zoom+0.00082,1.090)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
        "turn_right": "z='min(zoom+0.00070,1.085)':x='min(iw-iw/zoom,iw/2-(iw/zoom/2)+on*0.32)':y='ih/2-(ih/zoom/2)'",
        "look_floor": "z='min(zoom+0.00072,1.088)':x='iw/2-(iw/zoom/2)':y='min(ih-ih/zoom,ih/2-(ih/zoom/2)+on*0.42)'",
        "panel_turn": "z='min(zoom+0.00066,1.080)':x='min(iw-iw/zoom,iw/2-(iw/zoom/2)+on*0.38)':y='ih/2-(ih/zoom/2)'",
        "reveal": "z='if(eq(on,0),1.085,max(zoom-0.00072,1.0))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
    }[motion]
    overlay_fades = (
        "format=rgba,fade=t=in:st=0.38:d=0.34:alpha=1"
        if index == 6
        else f"format=rgba,fade=t=in:st=0.38:d=0.34:alpha=1,fade=t=out:st={duration - 0.48:.2f}:d=0.34:alpha=1"
    )
    filtergraph = (
        f"[0:v]scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},"
        f"zoompan={motion_filters}:d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},"
        "eq=contrast=1.035:saturation=1.05:brightness=-0.012[bg];"
        f"[1:v]{overlay_fades}[ov];"
        "[bg][ov]overlay=0:0:format=auto,format=yuv420p[out]"
    )
    run(
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-loop", "1", "-framerate", str(FPS), "-i", str(image_path),
        "-loop", "1", "-framerate", str(FPS), "-i", str(overlay_path),
        "-filter_complex", filtergraph, "-map", "[out]", "-t", str(duration), "-r", str(FPS),
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-an", str(output),
    )
    return output


def assemble(scenes: list[Path]) -> Path:
    video_only = OUT / "elmelegi-walkthrough-video-only.mp4"
    offsets = [3.05, 6.10, 9.15, 12.20, 15.25]
    transitions = ["zoomin", "smoothleft", "smoothup", "smoothleft", "hblur"]
    graph = []
    previous = "[0:v]"
    for index, (offset, transition) in enumerate(zip(offsets, transitions), start=1):
        label = f"[x{index}]"
        graph.append(f"{previous}[{index}:v]xfade=transition={transition}:duration=0.45:offset={offset}{label}")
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

    final = OUT / "elmelegi-promo-walkthrough-music-only-20s.mp4"
    run(
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(video_only), "-i", str(ASSETS / "advertising-music.wav"),
        "-filter_complex", "[1:a]loudnorm=I=-14.5:TP=-1.0:LRA=7[a]",
        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-ar", "48000", "-b:a", "192k",
        "-t", "19.5", "-movflags", "+faststart", str(final),
    )
    return final


def previews(final: Path) -> None:
    run(
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", "16.7", "-i", str(final),
        "-frames:v", "1", str(PREVIEWS / "elmelegi-walkthrough-cover.jpg"),
    )
    times = [1.2, 4.2, 7.3, 10.4, 13.5, 17.2]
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
        "[0]scale=270:480[a];[1]scale=270:480[b];[2]scale=270:480[c];[3]scale=270:480[d];[4]scale=270:480[e];[5]scale=270:480[f];[a][b][c]hstack=3[top];[d][e][f]hstack=3[bottom];[top][bottom]vstack",
        "-frames:v", "1", str(PREVIEWS / "elmelegi-walkthrough-contact-sheet.jpg"),
    ]
    run(*command)


def main() -> None:
    for directory in (ASSETS, OVERLAYS, SCENES, PREVIEWS):
        directory.mkdir(parents=True, exist_ok=True)
    build_overlays()
    make_ad_music()
    specs = [
        (1, ASSETS / "01-open-door.png", OVERLAYS / "01-open-door.png", "push", 3.5),
        (2, ASSETS / "02-entry-hall.png", OVERLAYS / "02-entry-hall.png", "push_soft", 3.5),
        (3, ASSETS / "03-turn-living-room.png", OVERLAYS / "03-living-room.png", "turn_right", 3.5),
        (4, ASSETS / "04-flooring-walk.png", OVERLAYS / "04-flooring.png", "look_floor", 3.5),
        (5, ASSETS / "05-panel-turn.png", OVERLAYS / "05-panels.png", "panel_turn", 3.5),
        (6, ASSETS / "06-final-reveal.png", OVERLAYS / "06-final.png", "reveal", 4.25),
    ]
    scenes = [render_scene(*spec) for spec in specs]
    final = assemble(scenes)
    previews(final)
    print(final)


if __name__ == "__main__":
    main()
