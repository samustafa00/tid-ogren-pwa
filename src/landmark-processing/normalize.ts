import type { HandednessLabel, LiveStageFeatures, NormalizedHand, Point3D } from "../types/dataset";
import { recognitionConfig } from "../config/recognition";
import { distance2D } from "../utils/math";
import { calculateFingerStates, fingerStateToNumber } from "./fingerState";

const EPSILON = 0.0001;

function rotatePoint(x: number, y: number, angle: number): { x: number; y: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos
  };
}

function canonicalHandedness(label: string | undefined, mirrorInput: boolean): HandednessLabel {
  if (label !== "Left" && label !== "Right") return "Unknown";
  if (!mirrorInput) return label;
  return label === "Left" ? "Right" : "Left";
}

function handSortValue(hand: NormalizedHand): number {
  if (hand.handedness === "Right") return 0;
  if (hand.handedness === "Left") return 1;
  return 2 + hand.wrist.x;
}

export function normalizeHand(
  landmarks: Point3D[],
  handednessLabel = "Unknown",
  handednessScore = 0,
  mirrorInput = true
): NormalizedHand {
  const handedness = canonicalHandedness(handednessLabel, mirrorInput);
  const wrist = landmarks[0] ?? { x: 0, y: 0, z: 0 };
  const middleMcp = landmarks[9] ?? wrist;
  const maxDistance = Math.max(...landmarks.map((point) => distance2D(point, wrist)), EPSILON);
  const scale = Math.max(maxDistance, EPSILON);
  const palmAngle = Math.atan2(middleMcp.y - wrist.y, middleMcp.x - wrist.x);
  const rotateToVertical = -Math.PI / 2 - palmAngle;

  const normalizedLandmarks = landmarks.map((point) => {
    const centeredX = (point.x - wrist.x) / scale;
    const centeredY = (point.y - wrist.y) / scale;
    const rotated = rotatePoint(centeredX, centeredY, rotateToVertical);
    const mirrorNormalized = handedness === "Left" ? -rotated.x : rotated.x;
    return {
      x: mirrorNormalized,
      y: rotated.y,
      z: (point.z ?? 0) / scale
    };
  });

  const fingerStates = calculateFingerStates(landmarks);
  const featureVector = [
    ...normalizedLandmarks.flatMap((point) => [point.x, point.y, point.z ?? 0]),
    ...fingerStates.map(fingerStateToNumber),
    handedness === "Right" ? 1 : handedness === "Left" ? -1 : 0
  ];

  return {
    handedness,
    handednessScore,
    landmarks,
    normalizedLandmarks,
    fingerStates,
    featureVector,
    wrist,
    scale
  };
}

export function buildLiveStageFeatures(hands: NormalizedHand[], timestamp = Date.now()): LiveStageFeatures {
  const orderedHands = [...hands]
    .sort((a, b) => {
      const rank = handSortValue(a) - handSortValue(b);
      return rank !== 0 ? rank : a.wrist.x - b.wrist.x;
    })
    .slice(0, recognitionConfig.maxHands);

  const interHandDistance =
    orderedHands.length === 2 ? distance2D(orderedHands[0].wrist, orderedHands[1].wrist) : -1;

  return {
    handCount: orderedHands.length,
    hands: orderedHands,
    combinedVector: orderedHands.flatMap((hand) => hand.featureVector),
    interHandDistance,
    timestamp
  };
}

export function mediaPipeResultsToFeatures(results: {
  multiHandLandmarks?: Point3D[][];
  multiHandedness?: Array<{ label?: string; score?: number }>;
}, mirrorInput = true): LiveStageFeatures {
  const hands = (results.multiHandLandmarks ?? []).map((landmarks, index) =>
    normalizeHand(
      landmarks,
      results.multiHandedness?.[index]?.label ?? "Unknown",
      results.multiHandedness?.[index]?.score ?? 0,
      mirrorInput
    )
  );
  return buildLiveStageFeatures(hands);
}
