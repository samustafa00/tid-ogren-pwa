import { recognitionConfig } from "../config/recognition";
import { countFingerMismatches, fingerStateToNumber } from "../landmark-processing/fingerState";
import type {
  FingerState,
  GesturePrediction,
  LegacyStage,
  LessonWord,
  LiveStageFeatures,
  Point2D,
  BoundingBox2D,
  ReferenceFeatureTemplate
} from "../types/dataset";
import { clamp, distance2D, euclideanDistance } from "../utils/math";

const REFERENCE_HAND_VECTOR_LENGTH = 68;

function getWordStageCount(word: LessonWord): number {
  const referenceStageCount = word.referenceTemplates.reduce((count, template) => Math.max(count, template.stageId + 1), 0);
  return Math.max(word.stages.length, referenceStageCount, 1);
}

function padToLength(values: number[], length: number): number[] {
  if (values.length >= length) return values.slice(0, length);
  return [...values, ...Array.from({ length: length - values.length }, () => 0)];
}

function legacyStageVector(stage: LegacyStage): number[] {
  const vector: number[] = [stage.length / 2];
  const sorted = [...stage].sort((a, b) => a.konum.x - b.konum.x).slice(0, 2);

  for (const hand of sorted) {
    vector.push(...hand.parmaklar.map(fingerStateToNumber));
    vector.push((hand.konum.x - 0.5) * recognitionConfig.positionWeight);
    vector.push((hand.konum.y - 0.5) * recognitionConfig.positionWeight);
  }

  while (vector.length < 1 + 2 * 7) vector.push(0);
  const distance = sorted[0]?.eller_arasi_mesafe ?? -1;
  vector.push(distance > 0 ? distance * recognitionConfig.interHandDistanceWeight : 0);
  return vector;
}

function liveStageVector(features: LiveStageFeatures): number[] {
  const vector: number[] = [features.handCount / 2];
  for (const hand of features.hands.slice(0, 2)) {
    vector.push(...hand.fingerStates.map(fingerStateToNumber));
    vector.push((hand.wrist.x - 0.5) * recognitionConfig.positionWeight);
    vector.push((hand.wrist.y - 0.5) * recognitionConfig.positionWeight);
  }
  while (vector.length < 1 + 2 * 7) vector.push(0);
  vector.push(features.interHandDistance > 0 ? features.interHandDistance * recognitionConfig.interHandDistanceWeight : 0);
  return vector;
}

function liveReferenceStageVector(features: LiveStageFeatures): number[] {
  const hands = [...features.hands].sort((a, b) => a.wrist.x - b.wrist.x).slice(0, 2);
  const vector: number[] = [hands.length / 2];
  for (const hand of hands) {
    vector.push(...hand.featureVector.slice(0, REFERENCE_HAND_VECTOR_LENGTH));
  }
  while (vector.length < 1 + 2 * REFERENCE_HAND_VECTOR_LENGTH) vector.push(0);
  vector.push(features.interHandDistance > 0 ? features.interHandDistance : 0);
  return vector;
}

function averagePoint(points: Point2D[]): Point2D {
  if (points.length === 0) return { x: 0.5, y: 0.5 };
  return {
    x: points.reduce((total, point) => total + point.x, 0) / points.length,
    y: points.reduce((total, point) => total + point.y, 0) / points.length
  };
}

function pointBox(points: Point2D[]): BoundingBox2D {
  if (points.length === 0) return { minX: 0.5, minY: 0.5, maxX: 0.5, maxY: 0.5 };
  return {
    minX: Math.min(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
    maxX: Math.max(...points.map((point) => point.x)),
    maxY: Math.max(...points.map((point) => point.y))
  };
}

function unionBox(boxes: BoundingBox2D[]): BoundingBox2D {
  if (boxes.length === 0) return { minX: 0.5, minY: 0.5, maxX: 0.5, maxY: 0.5 };
  return {
    minX: Math.min(...boxes.map((box) => box.minX)),
    minY: Math.min(...boxes.map((box) => box.minY)),
    maxX: Math.max(...boxes.map((box) => box.maxX)),
    maxY: Math.max(...boxes.map((box) => box.maxY))
  };
}

function palmCenter(landmarks: Point2D[]): Point2D {
  return averagePoint([0, 5, 9, 13, 17].flatMap((index) => (landmarks[index] ? [landmarks[index]] : [])));
}

function boxCenter(box: BoundingBox2D): Point2D {
  return {
    x: (box.minX + box.maxX) / 2,
    y: (box.minY + box.maxY) / 2
  };
}

function liveSpatialContext(features: LiveStageFeatures):
  | { wrist: Point2D; palmCenter: Point2D; handBox: BoundingBox2D }
  | null {
  if (features.hands.length === 0) return null;
  return {
    wrist: averagePoint(features.hands.map((hand) => hand.wrist)),
    palmCenter: averagePoint(features.hands.map((hand) => palmCenter(hand.landmarks))),
    handBox: unionBox(features.hands.map((hand) => pointBox(hand.landmarks)))
  };
}

function mirroredDistance(a: Point2D, b: Point2D): number {
  return Math.min(distance2D(a, b), distance2D({ x: 1 - a.x, y: a.y }, b));
}

function spatialConfidence(
  template: ReferenceFeatureTemplate,
  features: LiveStageFeatures
): { confidence: number; distance: number } {
  const live = liveSpatialContext(features);
  if (!live) return { confidence: 0, distance: Number.POSITIVE_INFINITY };

  const wristDistance = mirroredDistance(live.wrist, template.wrist);
  const palmDistance = mirroredDistance(live.palmCenter, template.palmCenter);
  const boxDistance = mirroredDistance(boxCenter(live.handBox), boxCenter(template.handBox));
  const distance = wristDistance * 0.45 + palmDistance * 0.45 + boxDistance * 0.1;

  return {
    distance,
    confidence: clamp(1 - distance / recognitionConfig.spatialDistanceScale)
  };
}

function liveMotionPath(history: LiveStageFeatures[], fallback: LiveStageFeatures): number {
  const frames = history.length > 0 ? history : [fallback];
  const anchors = frames.flatMap((features) => {
    const context = liveSpatialContext(features);
    return context ? [context.wrist] : [];
  });

  return anchors
    .slice(1)
    .reduce((total, point, index) => total + distance2D(point, anchors[index]), 0);
}

function requiredLiveMotion(template: ReferenceFeatureTemplate): number {
  return clamp(
    template.motion.wristPathLength * recognitionConfig.motionMatchRatio,
    recognitionConfig.lowMotionDistance,
    recognitionConfig.maxRequiredLiveMotion
  );
}

function getExpectedFingers(stage: LegacyStage): FingerState[][] {
  return [...stage].sort((a, b) => a.konum.x - b.konum.x).map((hand) => hand.parmaklar);
}

function getActualFingers(features: LiveStageFeatures): FingerState[][] {
  return features.hands.map((hand) => hand.fingerStates);
}

function evaluateStageTemplate(
  word: LessonWord,
  stage: LegacyStage | undefined,
  stageIndex: number,
  features: LiveStageFeatures
): GesturePrediction {
  if (!stage) {
    return {
      label: word.label,
      unitId: word.unitId,
      stageIndex,
      distance: Number.POSITIVE_INFINITY,
      confidence: 0,
      accepted: false,
      reason: "Bu aşama için referans veri yok."
    };
  }

  if (features.handCount === 0) {
    return {
      label: word.label,
      unitId: word.unitId,
      stageIndex,
      distance: Number.POSITIVE_INFINITY,
      confidence: 0,
      accepted: false,
      reason: "Eller kadrajda görünmüyor."
    };
  }

  const expected = legacyStageVector(stage);
  const actual = padToLength(liveStageVector(features), expected.length);
  const expectedFingers = getExpectedFingers(stage);
  const actualFingers = getActualFingers(features);
  const fingerMismatches = expectedFingers.reduce(
    (total, fingers, index) => total + countFingerMismatches(fingers, actualFingers[index] ?? []),
    0
  );

  let distance = euclideanDistance(expected, actual);
  if (features.handCount !== stage.length) distance += recognitionConfig.handCountPenalty;
  distance += fingerMismatches * recognitionConfig.fingerMismatchPenalty;

  const confidence = clamp(1 - distance / recognitionConfig.templateDistanceScale);
  const accepted =
    features.handCount === stage.length &&
    fingerMismatches <= 1 &&
    confidence >= recognitionConfig.expectedStageThreshold;

  let reason = "Pozisyon ayarlanıyor.";
  if (features.handCount !== stage.length) reason = `${stage.length} el bekleniyor, ${features.handCount} el göründü.`;
  else if (fingerMismatches > 1) reason = "Parmak durumu hedef işarete benzemiyor.";
  else if (confidence < recognitionConfig.uncertainThreshold) reason = "Emin değilim, elini daha net kadraja al.";
  else if (!accepted) reason = "Yaklaştı, aynı pozu biraz daha net tut.";
  else reason = "Eşleşme güvenli.";

  return {
    label: word.label,
    unitId: word.unitId,
    stageIndex,
    distance,
    confidence,
    accepted,
    reason
  };
}

function evaluateReferenceTemplate(
  word: LessonWord,
  template: ReferenceFeatureTemplate | undefined,
  stageIndex: number,
  features: LiveStageFeatures,
  history: LiveStageFeatures[]
): GesturePrediction {
  if (!template) {
    return {
      label: word.label,
      unitId: word.unitId,
      stageIndex,
      distance: Number.POSITIVE_INFINITY,
      confidence: 0,
      accepted: false,
      reason: "Bu aşama için kamera şablonu yok."
    };
  }

  if (features.handCount === 0) {
    return {
      label: word.label,
      unitId: word.unitId,
      stageIndex,
      distance: Number.POSITIVE_INFINITY,
      confidence: 0,
      accepted: false,
      reason: "Eller kadrajda görünmüyor."
    };
  }

  const expected = template.vector;
  const actual = padToLength(liveReferenceStageVector(features), expected.length);
  const shapeDistance = euclideanDistance(expected, actual);
  const spatial = spatialConfidence(template, features);
  const motionNeeded = template.motion.requiresMotion;
  const liveMotion = liveMotionPath(history, features);
  const minimumMotion = motionNeeded ? requiredLiveMotion(template) : 0;
  const motionConfidence = motionNeeded ? clamp(liveMotion / minimumMotion) : 1;
  const shapeConfidence = clamp(1 - shapeDistance / recognitionConfig.referenceDistanceScale);
  const motionWeight = motionNeeded ? recognitionConfig.motionConfidenceWeight : 0;
  const shapeWeight = 1 - recognitionConfig.spatialConfidenceWeight - motionWeight;

  let distance = shapeDistance + (1 - spatial.confidence) * recognitionConfig.spatialConfidenceWeight;
  if (motionNeeded) distance += (1 - motionConfidence) * recognitionConfig.motionConfidenceWeight;
  if (features.handCount !== template.handCount) distance += recognitionConfig.handCountPenalty;

  const confidence = clamp(
    shapeConfidence * shapeWeight +
      spatial.confidence * recognitionConfig.spatialConfidenceWeight +
      motionConfidence * motionWeight
  );
  const accepted =
    features.handCount === template.handCount &&
    shapeConfidence >= recognitionConfig.uncertainThreshold &&
    spatial.confidence >= recognitionConfig.spatialMinimumConfidence &&
    (!motionNeeded || liveMotion >= minimumMotion) &&
    confidence >= recognitionConfig.referenceStageThreshold;

  let reason = "Pozisyon ayarlanıyor.";
  if (features.handCount !== template.handCount) {
    reason = `${template.handCount} el bekleniyor, ${features.handCount} el göründü.`;
  } else if (spatial.confidence < recognitionConfig.spatialMinimumConfidence) {
    reason = "İşareti ipucundaki yüz/gövde hizasında yap; sadece el şekli yeterli değil.";
  } else if (motionNeeded && liveMotion < minimumMotion) {
    reason = "Hareketi GIF'teki gibi tamamla; elini sadece sabit tutma.";
  } else if (shapeConfidence < recognitionConfig.uncertainThreshold) {
    reason = "El şekli hedef işarete yeterince benzemiyor.";
  } else if (confidence < recognitionConfig.uncertainThreshold) {
    reason = "Emin değilim, elini biraz daha net göster.";
  } else if (!accepted) {
    reason = "Yaklaştı, ipucundaki poza biraz daha net yaklaş.";
  } else {
    reason = "Eşleşme güvenli.";
  }

  return {
    label: word.label,
    unitId: word.unitId,
    stageIndex,
    distance,
    confidence,
    accepted,
    reason
  };
}

export function evaluateWordStage(
  word: LessonWord,
  stageIndex: number,
  features: LiveStageFeatures,
  history: LiveStageFeatures[] = []
): GesturePrediction {
  const templateSets = word.templateSets.length > 0 ? word.templateSets : [word.stages];
  const referenceTemplates = word.referenceTemplates.filter((template) => template.stageId === stageIndex);
  let best: GesturePrediction | null = null;

  if (referenceTemplates.length > 0) {
    for (const referenceTemplate of referenceTemplates) {
      const prediction = evaluateReferenceTemplate(word, referenceTemplate, stageIndex, features, history);
      if (!best || prediction.confidence > best.confidence) best = prediction;
    }

    return best ?? evaluateReferenceTemplate(word, undefined, stageIndex, features, history);
  }

  for (const templateSet of templateSets) {
    const prediction = evaluateStageTemplate(word, templateSet[stageIndex], stageIndex, features);
    if (!best || prediction.confidence > best.confidence) best = prediction;
  }

  return best ?? evaluateReferenceTemplate(word, undefined, stageIndex, features, history);
}

interface RankedPrediction {
  word: LessonWord;
  prediction: GesturePrediction;
}

function rankCandidatePredictions(
  words: LessonWord[],
  features: LiveStageFeatures,
  history: LiveStageFeatures[]
): RankedPrediction[] {
  return words
    .flatMap((candidate) =>
      Array.from({ length: getWordStageCount(candidate) }, (_, stageIndex) => ({
        word: candidate,
        prediction: evaluateWordStage(candidate, stageIndex, features, history)
      }))
    )
    .sort((a, b) => b.prediction.confidence - a.prediction.confidence);
}

export function evaluateWordStageWithCompetition(
  word: LessonWord,
  stageIndex: number,
  features: LiveStageFeatures,
  candidates: LessonWord[],
  history: LiveStageFeatures[] = []
): GesturePrediction {
  const target = evaluateWordStage(word, stageIndex, features, history);
  if (!target.accepted || candidates.length <= 1 || features.handCount === 0) return target;

  const ranked = rankCandidatePredictions(candidates, features, history);
  const best = ranked[0];
  if (!best) return target;

  const otherIsClearlyBetter =
    best.word.id !== word.id && best.prediction.confidence >= target.confidence + recognitionConfig.competitiveConfidenceMargin;

  if (otherIsClearlyBetter) {
    return {
      ...target,
      accepted: false,
      reason: `Bu hareket ${best.word.label} işaretine daha çok benziyor. Hedef işareti daha net yap.`
    };
  }

  return target;
}

export function classifyGesture(words: LessonWord[], features: LiveStageFeatures): GesturePrediction | null {
  let best: GesturePrediction | null = null;
  for (const word of words) {
    for (let stageIndex = 0; stageIndex < getWordStageCount(word); stageIndex += 1) {
      const prediction = evaluateWordStage(word, stageIndex, features);
      if (!best || prediction.confidence > best.confidence) best = prediction;
    }
  }
  return best;
}
