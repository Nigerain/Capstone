"""Scans a folder of price-tag photos with both OCR engines and grades the guesses.

Writes one CSV per folder and preserves any ground truth already filled in there.

    python3 ocr_test.py                    # test_images -> ocr_results.csv
    python3 ocr_test.py test_images_batch2 # -> ocr_results_batch2.csv
"""
import argparse
import csv
import os
import re
import unicodedata

from extractor import (
    _SIZE_PATTERN,
    _SIZE_UNIT_NAMES,
    _annotate,
    _best_name_group,
    extract_brand,
    extract_final_price,
    extract_item_name,
    extract_name_candidates,
    extract_prices,
    extract_unit_size,
    extract_weight,
    get_vision_client,
    load_image_as_jpeg_bytes,
)
from tesseract_compare import run_tesseract

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))


def run_vision(client, image_path):
    return _annotate(client.text_detection, load_image_as_jpeg_bytes(image_path)).text


def build_row(filename, engine, text):
    final_price, price_source = extract_final_price(text)
    raw_name = _best_name_group(text)
    item_name = extract_item_name(text)
    return {
        "image": filename,
        "engine": engine,
        "final_price_guess": final_price,
        "price_source": price_source,
        "all_prices": ", ".join(extract_prices(text)),
        "item_name_guess": item_name or "",
        "item_name_suppressed": raw_name if (raw_name and not item_name) else "",
        "brand_guess": extract_brand(text) or "",
        "unit_size_guess": extract_unit_size(text) or "",
        "weight_unit_guess": ", ".join(extract_weight(text)),
        "name_candidates": " | ".join(extract_name_candidates(text)),
        "raw_text": text.replace("\n", " | "),
        "correct": "",
        "notes": "",
        "name_correct": "",
        "name_match": "",
        "brand_correct": "",
        "brand_match": "",
        "size_correct": "",
        "size_match": "",
    }


GROUND_TRUTH_FIELDS = ["correct", "notes", "name_correct", "brand_correct", "size_correct"]


def load_existing_ground_truth(path):
    # keyed by filename so a rerun doesn't erase verified ground truth
    ground_truth = {}
    if os.path.exists(path):
        with open(path, newline="") as f:
            for row in csv.DictReader(f):
                values = {field: row.get(field, "") for field in GROUND_TRUTH_FIELDS}
                if any(values.values()):
                    ground_truth[row["image"]] = values
    return ground_truth


def _strip_accents(s):
    # "Crème" -> "Creme", for comparison only, not the extractor's output
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


def _normalized_match(guess, correct):
    # case/whitespace/accent-insensitive compare
    if not correct:
        return ""
    normalize = lambda s: re.sub(r"\s+", "", _strip_accents(s or "")).upper()
    return "Y" if normalize(guess) == normalize(correct) else "N"


# unit -> (kind, size in ounces / fluid ounces / each), so "1.25 lb" can equal "20 oz".
# plain "oz" is weight; fluid ounces need "fl".
_SIZE_UNITS = {
    "oz": ("weight", 1.0), "lb": ("weight", 16.0), "g": ("weight", 0.035274), "kg": ("weight", 35.274),
    "floz": ("volume", 1.0), "gal": ("volume", 128.0), "ml": ("volume", 0.033814), "l": ("volume", 33.814),
    "ct": ("count", 1.0), "dz": ("count", 12.0),
}


# metric labels are rounded ("3.78 L" on a 1 gallon jug)
SIZE_TOLERANCE = 0.01


def _parse_size(s):
    # (kind, amount in base units), or None if it isn't a plain "<number> <unit>"
    match = _SIZE_PATTERN.match(re.sub(r"\s+", "", s or "").lower())
    if not match:
        return None
    numerator, denominator, amount, unit = match.groups()
    unit = unit.replace(".", "")
    unit = _SIZE_UNIT_NAMES.get(unit, unit)
    if unit not in _SIZE_UNITS or denominator == "0":
        return None
    value = float(numerator) / float(denominator) if numerator else float(amount)
    kind, factor = _SIZE_UNITS[unit]
    return kind, value * factor


def _normalized_size_match(guess, correct):
    if not correct:
        return ""
    parsed_guess, parsed_correct = _parse_size(guess), _parse_size(correct)
    if parsed_guess and parsed_correct:
        (guess_kind, guess_amount), (correct_kind, correct_amount) = parsed_guess, parsed_correct
        close = abs(guess_amount - correct_amount) <= SIZE_TOLERANCE * max(guess_amount, correct_amount)
        return "Y" if guess_kind == correct_kind and close else "N"
    # not a plain "<number> <unit>" (e.g. "6/13.2 OZ"): fall back to exact text
    compact = lambda s: re.sub(r"\s+", "", s or "").upper()
    return "Y" if compact(guess) == compact(correct) else "N"


DEFAULT_FOLDER = "test_images"


def results_filename(folder_name):
    # each folder scores into its own CSV, so one batch never overwrites another's ground truth
    if folder_name == DEFAULT_FOLDER:
        return "ocr_results.csv"
    return f"ocr_results_{folder_name.removeprefix(DEFAULT_FOLDER + '_')}.csv"


def main():
    parser = argparse.ArgumentParser(description="Scan price-tag photos and grade the guesses.")
    parser.add_argument("folder", nargs="?", default=DEFAULT_FOLDER,
                        help=f"folder of photos beside this script (default: {DEFAULT_FOLDER})")
    folder_name = parser.parse_args().folder.rstrip("/")

    folder = os.path.join(SCRIPT_DIR, folder_name)
    results_path = os.path.join(SCRIPT_DIR, results_filename(folder_name))
    ground_truth = load_existing_ground_truth(results_path)
    client = get_vision_client()
    rows = []

    for filename in sorted(os.listdir(folder)):
        if not filename.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".heic")):
            continue
        path = os.path.join(folder, filename)

        tess_text = run_tesseract(path)
        vision_text = run_vision(client, path)

        tess_row = build_row(filename, "tesseract", tess_text)
        vision_row = build_row(filename, "vision", vision_text)
        truth = ground_truth.get(filename, {field: "" for field in GROUND_TRUTH_FIELDS})
        for row in (tess_row, vision_row):
            row["correct"] = truth["correct"]
            row["notes"] = truth["notes"]
            row["name_correct"] = truth["name_correct"]
            row["brand_correct"] = truth["brand_correct"]
            row["size_correct"] = truth["size_correct"]
            row["match"] = "" if not truth["correct"] else ("Y" if row["final_price_guess"] == truth["correct"] else "N")
            row["name_match"] = _normalized_match(row["item_name_guess"], truth["name_correct"])
            row["brand_match"] = _normalized_match(row["brand_guess"], truth["brand_correct"])
            row["size_match"] = _normalized_size_match(row["unit_size_guess"], truth["size_correct"])
        rows += [tess_row, vision_row]

        print(f"{filename} — tesseract: {tess_row['final_price_guess'] or 'nothing'} | "
              f"vision: {vision_row['final_price_guess'] or 'nothing'} ({vision_row['price_source']})")

    fieldnames = ["image", "engine", "final_price_guess", "correct", "match", "price_source", "all_prices", "item_name_guess", "name_correct", "name_match", "item_name_suppressed", "brand_guess", "brand_correct", "brand_match", "unit_size_guess", "size_correct", "size_match", "weight_unit_guess", "name_candidates", "notes", "raw_text"]
    with open(results_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    main()
