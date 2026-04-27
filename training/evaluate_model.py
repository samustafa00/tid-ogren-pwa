import argparse
from pathlib import Path

import joblib
import numpy as np
from sklearn.metrics import classification_report


def main():
    parser = argparse.ArgumentParser(description="Evaluate a trained static sign classifier.")
    parser.add_argument("--data", type=Path, default=Path("training/processed_dataset.npz"))
    parser.add_argument("--model", type=Path, default=Path("training/model.joblib"))
    args = parser.parse_args()

    data = np.load(args.data, allow_pickle=True)
    model = joblib.load(args.model)
    predictions = model.predict(data["x"])
    print(classification_report(data["y"], predictions))


if __name__ == "__main__":
    main()
