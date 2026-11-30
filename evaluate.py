"""Accuracy summary for the graded CSVs that ocr_test.py writes.

Scores only rows whose ground truth was filled in, and reports how many were
left blank, so a partly labelled batch cannot be mistaken for a full one.

    python3 evaluate.py                       # every ocr_results*.csv
    python3 evaluate.py ocr_results_batch2.csv
"""
import argparse
import csv
import glob
import os

FIELDS = [
    ("price", "correct", "match"),
    ("name", "name_correct", "name_match"),
    ("brand", "brand_correct", "brand_match"),
    ("size", "size_correct", "size_match"),
]


def score(rows, engine, truth_column, match_column):
    labelled = [r for r in rows if r["engine"] == engine and r.get(truth_column, "").strip()]
    correct = sum(1 for r in labelled if r.get(match_column) == "Y")
    return correct, len(labelled)


def report(path):
    with open(path, newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        print(f"{os.path.basename(path)}: empty")
        return

    engines = sorted({r["engine"] for r in rows})
    images = sorted({r["image"] for r in rows})
    print(f"\n{os.path.basename(path)}  {len(images)} images, {len(rows)} rows")
    print(f"{'field':<8}" + "".join(f"{e:>22}" for e in engines))
    print("-" * (8 + 22 * len(engines)))

    for name, truth_column, match_column in FIELDS:
        cells = []
        for engine in engines:
            correct, labelled = score(rows, engine, truth_column, match_column)
            if labelled == 0:
                cells.append(f"{'not labelled':>22}")
            else:
                cells.append(f"{correct:>9}/{labelled:<4}{correct / labelled:>7.0%}")
        print(f"{name:<8}" + "".join(cells))

    unlabelled = [i for i in images
                  if not any(r.get("correct", "").strip() for r in rows if r["image"] == i)]
    if unlabelled:
        print(f"\n  {len(unlabelled)} of {len(images)} images have no price ground truth:")
        print("  " + ", ".join(unlabelled))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("files", nargs="*", help="graded CSVs (default: every ocr_results*.csv)")
    paths = parser.parse_args().files or sorted(
        glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr_results*.csv"))
    )
    for path in paths:
        report(path)


if __name__ == "__main__":
    main()
