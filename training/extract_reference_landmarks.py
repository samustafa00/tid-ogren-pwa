import argparse
import json
import math
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python
from mediapipe.tasks.python import vision


def public_path_to_local(media_path: str, project_root: Path) -> Path:
    clean = media_path.lstrip("/")
    return project_root / "public" / clean


def iter_frames(path: Path, media_type: str, max_frames: int):
    if media_type in {"gif", "video"}:
        capture = cv2.VideoCapture(str(path))
        total = int(capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        step = max(1, total // max_frames) if total else 1
        index = 0
        yielded = 0
        while yielded < max_frames:
            ok, frame = capture.read()
            if not ok:
                break
            if index % step == 0:
                yielded += 1
                yield frame
            index += 1
        capture.release()
        return

    data = np.fromfile(path, np.uint8)
    frame = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if frame is not None:
        yield frame


def distance(a, b):
    return math.sqrt((a["x"] - b["x"]) ** 2 + (a["y"] - b["y"]) ** 2)


def normalize_landmarks(landmarks):
    wrist = landmarks[0]
    scale = max(max(distance(point, wrist) for point in landmarks), 1e-4)
    return [
        {
            "x": round((point["x"] - wrist["x"]) / scale, 6),
            "y": round((point["y"] - wrist["y"]) / scale, 6),
            "z": round((point.get("z", 0.0)) / scale, 6),
        }
        for point in landmarks
    ]


def detect_hands(frame, detector, backend):
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    if backend == "solutions":
        result = detector.process(rgb)
        hand_landmarks = result.multi_hand_landmarks or []
        handedness = result.multi_handedness or []
        payload = []
        for index, landmarks_result in enumerate(hand_landmarks):
            category = handedness[index].classification[0] if index < len(handedness) else None
            payload.append(
                {
                    "landmarks": [
                        {"x": lm.x, "y": lm.y, "z": lm.z}
                        for lm in landmarks_result.landmark
                    ],
                    "handedness": category.label if category else "Unknown",
                    "handednessScore": category.score if category else 0.0,
                }
            )
        return payload

    image = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb))
    result = detector.detect(image)
    payload = []
    for index, landmarks_result in enumerate(result.hand_landmarks or []):
        categories = result.handedness[index] if index < len(result.handedness or []) else []
        category = categories[0] if categories else None
        payload.append(
            {
                "landmarks": [
                    {"x": lm.x, "y": lm.y, "z": lm.z}
                    for lm in landmarks_result
                ],
                "handedness": category.category_name if category else "Unknown",
                "handednessScore": category.score if category else 0.0,
            }
        )
    return payload


def extract_for_reference(reference, project_root: Path, detector, backend: str, max_frames: int):
    local_path = public_path_to_local(reference["mediaPath"], project_root)
    examples = []
    if not local_path.exists():
        return {**reference, "extractionStatus": "media_missing", "landmarkExamples": []}

    for frame_index, frame in enumerate(iter_frames(local_path, reference["mediaType"], max_frames)):
        detected_hands = detect_hands(frame, detector, backend)
        if not detected_hands:
            continue

        hands_payload = []
        for detected_hand in detected_hands:
            landmarks = detected_hand["landmarks"]
            hands_payload.append(
                {
                    "handedness": detected_hand["handedness"],
                    "handednessScore": detected_hand["handednessScore"],
                    "landmarks": landmarks,
                    "normalizedLandmarks": normalize_landmarks(landmarks),
                }
            )
        examples.append({"frameIndex": frame_index, "hands": hands_payload})

    quality = "multi_frame" if len(examples) > 1 else "single_image"
    return {
        **reference,
        "quality": quality,
        "weakReference": quality == "single_image",
        "extractionStatus": "ok" if examples else "no_hands_detected",
        "landmarkExamples": examples,
    }


def main():
    parser = argparse.ArgumentParser(description="Extract MediaPipe hand landmarks from Isaretce reference media.")
    parser.add_argument("--references", type=Path, default=Path("public/data/reference/isaretce_references.json"))
    parser.add_argument("--out", type=Path, default=Path("public/data/reference/isaretce_landmark_references.json"))
    parser.add_argument("--max-frames", type=int, default=24)
    parser.add_argument("--task-model", type=Path, default=Path("training/models/hand_landmarker.task"))
    args = parser.parse_args()

    project_root = Path.cwd()
    data = json.loads(args.references.read_text(encoding="utf-8"))
    if hasattr(mp, "solutions"):
        backend = "solutions"
        mp_hands = mp.solutions.hands
        with mp_hands.Hands(static_image_mode=True, max_num_hands=2, min_detection_confidence=0.5) as detector:
            extracted = [
                extract_for_reference(reference, project_root, detector, backend, args.max_frames)
                for reference in data.get("references", [])
            ]
    else:
        if not args.task_model.exists():
            raise FileNotFoundError(f"MediaPipe task model not found: {args.task_model}")
        backend = "tasks"
        options = vision.HandLandmarkerOptions(
            base_options=python.BaseOptions(model_asset_path=str(args.task_model)),
            running_mode=vision.RunningMode.IMAGE,
            num_hands=2,
            min_hand_detection_confidence=0.45,
            min_hand_presence_confidence=0.45,
            min_tracking_confidence=0.45,
        )
        detector = vision.HandLandmarker.create_from_options(options)
        try:
            extracted = [
                extract_for_reference(reference, project_root, detector, backend, args.max_frames)
                for reference in data.get("references", [])
            ]
        finally:
            detector.close()

    payload = {
        "schemaVersion": "tid-reference-landmarks/v1",
        "generatedAt": __import__("datetime").datetime.utcnow().isoformat() + "Z",
        "source": "isaretce",
        "permission": True,
        "backend": backend,
        "references": extracted,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved extracted landmark references to {args.out}")


if __name__ == "__main__":
    main()
