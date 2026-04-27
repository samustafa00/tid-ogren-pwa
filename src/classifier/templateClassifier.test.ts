import { describe, expect, it } from "vitest";
import { evaluateWordStageWithCompetition } from "./templateClassifier";
import type { LessonWord, LiveStageFeatures, NormalizedHand, ReferenceFeatureTemplate } from "../types/dataset";

const HAND_VECTOR_LENGTH = 68;

function vector(value: number): number[] {
  return [
    0.5,
    ...Array.from({ length: HAND_VECTOR_LENGTH }, () => value),
    ...Array.from({ length: HAND_VECTOR_LENGTH }, () => 0),
    0
  ];
}

function template(referenceId: string, value: number, options: Partial<ReferenceFeatureTemplate> = {}): ReferenceFeatureTemplate {
  return {
    referenceId,
    stageId: 0,
    handCount: 1,
    vector: vector(value),
    wrist: { x: 0.5, y: 0.5 },
    palmCenter: { x: 0.5, y: 0.5 },
    handBox: { minX: 0.45, minY: 0.45, maxX: 0.55, maxY: 0.55 },
    motion: {
      sampleCount: 5,
      wristPathLength: 0.05,
      netWristDistance: 0.02,
      startWrist: { x: 0.5, y: 0.5 },
      endWrist: { x: 0.52, y: 0.5 },
      centroid: { x: 0.5, y: 0.5 },
      requiresMotion: false
    },
    ...options
  };
}

function word(id: string, label: string, referenceTemplate: ReferenceFeatureTemplate): LessonWord {
  return {
    id,
    label,
    unitId: "Unit",
    stages: [],
    templateSets: [[]],
    referenceTemplates: [referenceTemplate],
    references: [],
    isDynamic: false,
    hasValidStages: true
  };
}

function features(value: number, wrist = { x: 0.5, y: 0.5 }, timestamp = 1): LiveStageFeatures {
  const landmarks = Array.from({ length: 21 }, (_, index) => ({
    x: wrist.x + (index % 4) * 0.005,
    y: wrist.y + Math.floor(index / 4) * 0.005,
    z: 0
  }));
  const hand = {
    handedness: "Right",
    handednessScore: 1,
    landmarks,
    normalizedLandmarks: [],
    fingerStates: ["acik", "acik", "acik", "acik", "acik"],
    featureVector: Array.from({ length: HAND_VECTOR_LENGTH }, () => value),
    wrist: { ...wrist, z: 0 },
    scale: 1
  } satisfies NormalizedHand;

  return {
    handCount: 1,
    hands: [hand],
    combinedVector: hand.featureVector,
    interHandDistance: -1,
    timestamp
  };
}

describe("evaluateWordStageWithCompetition", () => {
  it("rejects a target only when another sign is clearly better", () => {
    const target = word("target", "Hedef", template("target-ref", 0.75));
    const other = word("other", "Başka", template("other-ref", 1));

    const prediction = evaluateWordStageWithCompetition(target, 0, features(1), [target, other]);

    expect(prediction.accepted).toBe(false);
    expect(prediction.reason).toContain("Başka");
  });

  it("allows a correct target when a similar sign is only slightly better", () => {
    const target = word("target", "Hedef", template("target-ref", 0.95));
    const similar = word("similar", "Benzer", template("similar-ref", 1));

    const prediction = evaluateWordStageWithCompetition(target, 0, features(1), [target, similar]);

    expect(prediction.accepted).toBe(true);
  });

  it("rejects matching hand shape when the hand is in the wrong body area", () => {
    const target = word(
      "mouth-sign",
      "Ağız Hizası",
      template("mouth-ref", 1, {
        wrist: { x: 0.5, y: 0.25 },
        palmCenter: { x: 0.5, y: 0.25 },
        handBox: { minX: 0.45, minY: 0.2, maxX: 0.55, maxY: 0.3 }
      })
    );

    const prediction = evaluateWordStageWithCompetition(target, 0, features(1, { x: 0.5, y: 0.82 }), [target]);

    expect(prediction.accepted).toBe(false);
    expect(prediction.reason).toContain("yüz/gövde");
  });

  it("requires live movement for dynamic reference gestures", () => {
    const target = word(
      "dynamic-sign",
      "Hareketli",
      template("dynamic-ref", 1, {
        motion: {
          sampleCount: 8,
          wristPathLength: 0.7,
          netWristDistance: 0.12,
          startWrist: { x: 0.5, y: 0.75 },
          endWrist: { x: 0.5, y: 0.35 },
          centroid: { x: 0.5, y: 0.5 },
          requiresMotion: true
        }
      })
    );

    const stillHistory = Array.from({ length: 10 }, (_, index) => features(1, { x: 0.5, y: 0.5 }, index));
    const movingHistory = Array.from({ length: 10 }, (_, index) => features(1, { x: 0.5, y: 0.72 - index * 0.04 }, index));

    expect(evaluateWordStageWithCompetition(target, 0, features(1), [target], stillHistory).accepted).toBe(false);
    expect(evaluateWordStageWithCompetition(target, 0, features(1), [target], movingHistory).accepted).toBe(true);
  });
});
