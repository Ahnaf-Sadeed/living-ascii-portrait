from pathlib import Path
import json
import argparse

import numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

ROOT = Path(__file__).resolve().parent.parent

INPUT = ROOT / "input" / "portrait.png"
OUTPUT = ROOT / "portrait-data.js"
CUTOUT = ROOT / "output" / "portrait-cutout.png"

# Classic 160-column grid preserves distinct, visible ASCII character texture.
ASCII_WIDTH = 160

# Classic dark-to-bright character ramp.
CHARACTERS = "  .,:;-=+*ox%#@"


# --------------------------------------------------
# MODEL SESSION
# --------------------------------------------------

def get_session():
    return new_session("u2net")


# --------------------------------------------------
# STEP 1: REMOVE BACKGROUND
# --------------------------------------------------

def remove_background(image, session=None):
    print("[1/4] Removing background...")

    if session is None:
        session = get_session()

    result = remove(image, session=session)
    return result.convert("RGBA")


# --------------------------------------------------
# STEP 2: CROP THE PERSON
# --------------------------------------------------

def crop_subject(image, padding=8):
    alpha = np.array(image.getchannel("A"))
    ys, xs = np.where(alpha > 15)

    if len(xs) == 0:
        raise ValueError("No subject detected in image.")

    x1, x2 = xs.min(), xs.max()
    y1, y2 = ys.min(), ys.max()

    x1 = max(0, x1 - padding)
    y1 = max(0, y1 - padding)
    x2 = min(image.width, x2 + padding)
    y2 = min(image.height, y2 + padding)

    return image.crop((x1, y1, x2, y2))


def make_closeup_crop(cropped_image):
    """Creates a head-and-shoulders crop so facial features fill more ASCII columns."""
    w, h = cropped_image.size
    if h <= w * 0.9:
        return None

    upper_height = min(h, round(w * 0.92))
    upper_slice = cropped_image.crop((0, 0, w, upper_height))

    try:
        return crop_subject(upper_slice, padding=6)
    except ValueError:
        return None


# --------------------------------------------------
# STEP 3: CONVERT TO HIGH-CONTRAST ASCII GRID
# --------------------------------------------------

def make_ascii_grid(image):
    width = ASCII_WIDTH

    # Character cells are taller than they are wide.
    height = max(1, round(width * image.height / image.width * 0.55))

    resized = image.resize((width, height), Image.Resampling.LANCZOS)
    alpha = np.array(resized.getchannel("A"))

    # Sharpen facial contours (eyes, brows, nose, lips) before luminance mapping
    sharpened_rgb = resized.convert("RGB").filter(
        ImageFilter.UnsharpMask(radius=1.1, percent=90, threshold=2)
    )
    rgb = np.array(sharpened_rgb, dtype=np.float32)

    # Perceived luminance
    brightness = (
        0.2126 * rgb[:, :, 0] +
        0.7152 * rgb[:, :, 1] +
        0.0722 * rgb[:, :, 2]
    )

    # Normalize tonal range using subject foreground percentiles so lit skin hits #/@
    fg_mask = alpha >= 90
    if np.any(fg_mask):
        low = float(np.percentile(brightness[fg_mask], 3))
        high = float(np.percentile(brightness[fg_mask], 97))
        if high > low + 10.0:
            brightness = np.clip((brightness - low) / (high - low) * 255.0, 0, 255)

    # Sculpted S-curve contrast: deepens eye/mouth shadows & lifts facial highlights
    t = np.clip(brightness / 255.0, 0.0, 1.0)
    t = np.where(
        t < 0.5,
        0.5 * np.power(2.0 * t, 1.28),
        1.0 - 0.5 * np.power(2.0 * (1.0 - t), 1.28)
    )
    brightness = np.clip(t * 255.0, 0, 255)

    grid = []

    for y in range(height):
        row = []
        for x in range(width):
            if alpha[y, x] < 90:
                row.append(" ")
                continue

            value = brightness[y, x]
            index = int(value / 255.0 * (len(CHARACTERS) - 1))
            index = max(0, min(index, len(CHARACTERS) - 1))
            row.append(CHARACTERS[index])

        grid.append("".join(row))

    return grid


# --------------------------------------------------
# FULL PIPELINE HELPER (USED BY CLI & WEB SERVER)
# --------------------------------------------------

def process_image(original_image, session=None):
    rgba = original_image.convert("RGBA")
    subject = remove_background(rgba, session=session)

    print("[2/4] Cropping subject...")
    cropped = crop_subject(subject)
    closeup = make_closeup_crop(cropped)

    print("[3/4] Generating sculpted ASCII grid...")
    grid = make_ascii_grid(cropped)
    closeup_grid = make_ascii_grid(closeup) if closeup is not None else None

    return cropped, grid, closeup_grid


# --------------------------------------------------
# STEP 4: EXPORT JAVASCRIPT DATA
# --------------------------------------------------

def export_data(grid, closeup_grid=None):
    print("[4/4] Exporting portrait-data.js...")

    data = {
        "width": len(grid[0]),
        "height": len(grid),
        "grid": grid
    }

    if closeup_grid:
        data["closeupWidth"] = len(closeup_grid[0])
        data["closeupHeight"] = len(closeup_grid)
        data["closeupGrid"] = closeup_grid

    javascript = (
        "window.PORTRAIT_DATA = "
        + json.dumps(data, ensure_ascii=False)
        + ";\n"
    )

    OUTPUT.write_text(javascript, encoding="utf-8")

    print("\nSUCCESS!")
    print(f"Grid: {data['width']} x {data['height']}")
    print(f"Saved: {OUTPUT}")


# --------------------------------------------------
# MAIN
# --------------------------------------------------

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default=str(INPUT))
    args = parser.parse_args()

    input_path = Path(args.input)
    if not input_path.exists():
        raise FileNotFoundError(f"Image not found: {input_path}")

    original = Image.open(input_path).convert("RGBA")
    cropped, grid, closeup_grid = process_image(original)

    CUTOUT.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(CUTOUT)

    export_data(grid, closeup_grid)


if __name__ == "__main__":
    main()