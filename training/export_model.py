import argparse
import json
from pathlib import Path

import joblib


def main():
    parser = argparse.ArgumentParser(description="Export baseline model metadata for web integration planning.")
    parser.add_argument("--model", type=Path, default=Path("training/model.joblib"))
    parser.add_argument("--out", type=Path, default=Path("training/model-metadata.json"))
    args = parser.parse_args()

    model = joblib.load(args.model)
    metadata = {
        "format": "sklearn-joblib",
        "classes": getattr(model, "classes_", []).tolist(),
        "note": "This is training metadata only. Convert to ONNX/TensorFlow.js before browser inference."
    }
    args.out.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved metadata to {args.out}")


if __name__ == "__main__":
    main()
