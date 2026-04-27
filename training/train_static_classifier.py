import argparse
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split


def main():
    parser = argparse.ArgumentParser(description="Train a baseline static sign classifier.")
    parser.add_argument("--data", type=Path, default=Path("training/processed_dataset.npz"))
    parser.add_argument("--out", type=Path, default=Path("training/model.joblib"))
    args = parser.parse_args()

    data = np.load(args.data, allow_pickle=True)
    x = data["x"]
    y = data["y"]
    if len(set(y.tolist())) < 2:
        raise SystemExit("At least two labels are required to train a classifier.")

    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.2, random_state=42, stratify=y)
    model = RandomForestClassifier(n_estimators=160, random_state=42, class_weight="balanced")
    model.fit(x_train, y_train)
    print(f"Validation accuracy: {model.score(x_test, y_test):.3f}")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, args.out)
    print(f"Saved model to {args.out}")


if __name__ == "__main__":
    main()
