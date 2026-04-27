import argparse
import json
from pathlib import Path

import numpy as np


def load_export(path: Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    samples = data.get("samples", [])
    rows = []
    labels = []
    for sample in samples:
        features = sample.get("normalizedFeatures")
        label = sample.get("label")
        if isinstance(features, list) and label:
            rows.append(features)
            labels.append(label)
    if not rows:
        raise SystemExit("No valid landmark samples found. Collect real samples first.")
    max_len = max(len(row) for row in rows)
    matrix = np.array([row + [0.0] * (max_len - len(row)) for row in rows], dtype=np.float32)
    return matrix, np.array(labels)


def main():
    parser = argparse.ArgumentParser(description="Preprocess exported TID landmark samples.")
    parser.add_argument("input", type=Path)
    parser.add_argument("--out", type=Path, default=Path("training/processed_dataset.npz"))
    args = parser.parse_args()

    x, y = load_export(args.input)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez(args.out, x=x, y=y)
    print(f"Saved {len(y)} samples to {args.out}")


if __name__ == "__main__":
    main()
