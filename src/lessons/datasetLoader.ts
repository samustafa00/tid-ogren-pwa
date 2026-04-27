import type {
  DatasetValidationResult,
  LegacyDataset,
  LegacyHandPose,
  LegacyStage,
  LessonUnit,
  LessonWord,
  ReferenceDataFile,
  ReferenceFeatureTemplate,
  ReferenceLandmarkDataFile,
  ReferenceLandmarkExample,
  ReferenceMotionProfile,
  Point2D,
  BoundingBox2D,
  SignLabelsFile
} from "../types/dataset";
import { normalizeHand } from "../landmark-processing/normalize";
import { slugifyTurkish } from "../utils/slug";
import { hasUsableReferenceMedia } from "../utils/referenceMedia";
import { distance2D } from "../utils/math";
import { recognitionConfig } from "../config/recognition";

const LEGACY_DATASET_URL = "/data/legacy/veri_seti_old.json";
const LABELS_URL = "/data/labels/sign_labels.json";
const REFERENCES_URL = "/data/reference/isaretce_references.json";
const REFERENCE_LANDMARKS_URL = "/data/reference/isaretce_landmark_references.json";
const REFERENCE_HAND_VECTOR_LENGTH = 68;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFinitePoint(value: unknown): value is { x: number; y: number } {
  return isRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.y);
}

function isValidHandPose(value: unknown): value is LegacyHandPose {
  return (
    isRecord(value) &&
    Array.isArray(value.parmaklar) &&
    value.parmaklar.length === 5 &&
    value.parmaklar.every((finger) => finger === "acik" || finger === "kapali") &&
    isFinitePoint(value.konum) &&
    Number.isFinite(value.eller_arasi_mesafe)
  );
}

function isValidStage(value: unknown): value is LegacyStage {
  return Array.isArray(value) && value.length > 0 && value.length <= 2 && value.every(isValidHandPose);
}

export function hasValidStages(stages: unknown): boolean {
  return Array.isArray(stages) && stages.length > 0 && stages.every(isValidStage);
}

export function validateLegacyDataset(raw: unknown): DatasetValidationResult {
  const result: DatasetValidationResult = {
    unitCount: 0,
    wordCount: 0,
    stageCount: 0,
    validWordCount: 0,
    emptyUnits: [],
    errors: [],
    warnings: []
  };

  if (!isRecord(raw)) {
    result.errors.push("Dataset kök yapısı obje olmalı.");
    return result;
  }

  for (const [unitId, unitValue] of Object.entries(raw)) {
    result.unitCount += 1;
    if (!isRecord(unitValue)) {
      result.errors.push(`${unitId}: ünite kelime objesi içermeli.`);
      continue;
    }

    const words = Object.entries(unitValue);
    if (words.length === 0) {
      result.emptyUnits.push(unitId);
      result.warnings.push(`${unitId}: ünite boş, UI tarafında pasif gösterilecek.`);
      continue;
    }

    for (const [wordLabel, stages] of words) {
      result.wordCount += 1;
      if (!hasValidStages(stages)) {
        result.errors.push(`${unitId}/${wordLabel}: geçersiz veya boş aşama verisi.`);
        continue;
      }
      result.validWordCount += 1;
      result.stageCount += (stages as LegacyStage[]).length;
    }
  }

  return result;
}

export function migrateLegacyDataset(raw: LegacyDataset): LessonUnit[] {
  return Object.entries(raw).map(([unitId, words]) => {
    const lessonWords: LessonWord[] = Object.entries(words)
      .map(([label, stages]) => ({
        id: `${slugifyTurkish(unitId)}-${slugifyTurkish(label)}`,
        label,
        unitId,
        stages,
        templateSets: [stages],
        references: [],
        referenceTemplates: [],
        isDynamic: stages.length > 1,
        hasValidStages: hasValidStages(stages)
      }))
      .filter((word) => word.hasValidStages || hasUsableReferenceMedia(word));

    return {
      id: unitId,
      title: unitId.replaceAll("_", " "),
      words: lessonWords,
      isEmpty: lessonWords.length === 0
    };
  });
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`${url} yüklenemedi.`);
  }
  return (await response.json()) as T;
}

async function fetchOptionalJson<T>(url: string): Promise<T | null> {
  try {
    return await fetchJson<T>(url);
  } catch {
    return null;
  }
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

function palmCenterFromLandmarks(landmarks: Point2D[]): Point2D {
  return averagePoint([0, 5, 9, 13, 17].flatMap((index) => (landmarks[index] ? [landmarks[index]] : [])));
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

function frameAnchor(example: ReferenceLandmarkExample): Point2D | null {
  const wrists = example.hands.flatMap((hand) => (hand.landmarks[0] ? [hand.landmarks[0]] : []));
  return wrists.length ? averagePoint(wrists) : null;
}

function buildReferenceMotionProfile(examples: ReferenceLandmarkExample[]): ReferenceMotionProfile {
  const anchors = examples
    .slice()
    .sort((a, b) => a.frameIndex - b.frameIndex)
    .flatMap((example) => {
      const anchor = frameAnchor(example);
      return anchor ? [anchor] : [];
    });

  if (anchors.length === 0) {
    return {
      sampleCount: 0,
      wristPathLength: 0,
      netWristDistance: 0,
      startWrist: { x: 0.5, y: 0.5 },
      endWrist: { x: 0.5, y: 0.5 },
      centroid: { x: 0.5, y: 0.5 },
      requiresMotion: false
    };
  }

  const wristPathLength = anchors
    .slice(1)
    .reduce((total, point, index) => total + distance2D(point, anchors[index]), 0);
  const startWrist = anchors[0];
  const endWrist = anchors[anchors.length - 1];
  const netWristDistance = anchors.length > 1 ? distance2D(startWrist, endWrist) : 0;

  return {
    sampleCount: anchors.length,
    wristPathLength,
    netWristDistance,
    startWrist,
    endWrist,
    centroid: averagePoint(anchors),
    requiresMotion: anchors.length >= 4 && wristPathLength >= recognitionConfig.referenceMotionThreshold
  };
}

function examplesForRecognitionTemplates(
  examples: ReferenceLandmarkExample[],
  motion: ReferenceMotionProfile
): ReferenceLandmarkExample[] {
  const orderedExamples = examples.slice().sort((a, b) => a.frameIndex - b.frameIndex);
  if (!motion.requiresMotion || orderedExamples.length < 5) return orderedExamples;

  const start = Math.floor(orderedExamples.length * 0.2);
  const end = Math.ceil(orderedExamples.length * 0.8);
  return orderedExamples.slice(start, Math.max(start + 1, end));
}

function toReferenceStageVector(
  example: ReferenceLandmarkExample
): { handCount: number; vector: number[]; wrist: Point2D; palmCenter: Point2D; handBox: BoundingBox2D } | null {
  if (!example.hands.length) return null;
  const normalizedHands = example.hands
    .map((hand) => normalizeHand(hand.landmarks, "Unknown", hand.handednessScore ?? 0, false))
    .sort((a, b) => a.wrist.x - b.wrist.x)
    .slice(0, 2);
  const vector: number[] = [normalizedHands.length / 2];
  for (const hand of normalizedHands) {
    vector.push(...hand.featureVector.slice(0, REFERENCE_HAND_VECTOR_LENGTH));
  }
  while (vector.length < 1 + 2 * REFERENCE_HAND_VECTOR_LENGTH) vector.push(0);
  const interHandDistance =
    normalizedHands.length === 2 ? distance2D(normalizedHands[0].wrist, normalizedHands[1].wrist) : -1;
  vector.push(interHandDistance > 0 ? interHandDistance : 0);
  return {
    handCount: normalizedHands.length,
    vector,
    wrist: averagePoint(normalizedHands.map((hand) => hand.wrist)),
    palmCenter: averagePoint(normalizedHands.map((hand) => palmCenterFromLandmarks(hand.landmarks))),
    handBox: unionBox(normalizedHands.map((hand) => pointBox(hand.landmarks)))
  };
}

function buildReferenceTemplates(
  labelReferenceIds: string[],
  landmarkReferencesById: Map<string, ReferenceLandmarkDataFile["references"][number]>
): ReferenceFeatureTemplate[] {
  return labelReferenceIds.flatMap((referenceId) => {
    const reference = landmarkReferencesById.get(referenceId);
    if (!reference?.landmarkExamples?.length) return [];
    const motion = buildReferenceMotionProfile(reference.landmarkExamples);
    return examplesForRecognitionTemplates(reference.landmarkExamples, motion).flatMap((example) => {
      const stageVector = toReferenceStageVector(example);
      if (!stageVector) return [];
      return {
        referenceId,
        stageId: reference.stageId,
        handCount: stageVector.handCount,
        vector: stageVector.vector,
        wrist: stageVector.wrist,
        palmCenter: stageVector.palmCenter,
        handBox: stageVector.handBox,
        motion
      };
    });
  });
}

function buildLessonsFromLabelFiles(
  labelsFile: SignLabelsFile,
  referencesFile: ReferenceDataFile,
  landmarkFile: ReferenceLandmarkDataFile | null
): LessonUnit[] {
  const referencesById = new Map(referencesFile.references.map((reference) => [reference.id, reference]));
  const landmarkReferencesById = new Map((landmarkFile?.references ?? []).map((reference) => [reference.id, reference]));

  return labelsFile.units.map((unit) => {
    const words = unit.labels
      .map((label): LessonWord => {
        const references = label.referenceIds.flatMap((id) => {
          const reference = referencesById.get(id);
          return reference ? [reference] : [];
        });
        const referenceTemplates = buildReferenceTemplates(label.referenceIds, landmarkReferencesById);

        return {
          id: label.id,
          label: label.label,
          unitId: label.unitId,
          stages: label.initialTemplates,
          templateSets: [label.initialTemplates],
          referenceTemplates,
          references,
          isDynamic: label.isDynamic,
          hasValidStages: hasValidStages(label.initialTemplates) || referenceTemplates.length > 0
        };
      })
      .filter((word) => word.hasValidStages || hasUsableReferenceMedia(word));

    return {
      id: unit.id,
      title: unit.title,
      words,
      isEmpty: unit.empty || words.length === 0
    };
  });
}

export async function loadLessons(): Promise<{ units: LessonUnit[]; validation: DatasetValidationResult }> {
  try {
    const [labelsFile, referencesFile, landmarkFile] = await Promise.all([
      fetchJson<SignLabelsFile>(LABELS_URL),
      fetchJson<ReferenceDataFile>(REFERENCES_URL),
      fetchOptionalJson<ReferenceLandmarkDataFile>(REFERENCE_LANDMARKS_URL)
    ]);
    const validation =
      "validation" in labelsFile && labelsFile.validation
        ? (labelsFile.validation as DatasetValidationResult)
        : validateLegacyDataset(
            Object.fromEntries(
              labelsFile.units.map((unit) => [
                unit.id,
                Object.fromEntries(unit.labels.map((label) => [label.label, label.initialTemplates]))
              ])
            )
          );
    return { units: buildLessonsFromLabelFiles(labelsFile, referencesFile, landmarkFile), validation };
  } catch {
    const raw = await fetchJson<LegacyDataset>(LEGACY_DATASET_URL);
    const validation = validateLegacyDataset(raw);
    const units = migrateLegacyDataset(raw);
    return { units, validation };
  }
}

export function getValidPracticeItems(units: LessonUnit[]): LessonWord[] {
  return units.flatMap((unit) => unit.words.filter((word) => word.hasValidStages || hasUsableReferenceMedia(word)));
}

export function getReferenceMediaItems(units: LessonUnit[]): LessonWord[] {
  return units.flatMap((unit) => unit.words.filter((word) => hasUsableReferenceMedia(word)));
}

export function getRandomPracticeItem(units: LessonUnit[], random = Math.random): LessonWord | null {
  const words = getValidPracticeItems(units);
  if (words.length === 0) return null;
  return words[Math.floor(random() * words.length)] ?? null;
}

export function getUnitById(units: LessonUnit[], unitId: string): LessonUnit | undefined {
  return units.find((unit) => unit.id === unitId);
}

export function createExamWords(unit: LessonUnit, count = 5, random = Math.random): LessonWord[] {
  const words = unit.words.filter((word) => word.hasValidStages || hasUsableReferenceMedia(word));
  if (words.length === 0) return [];
  return [...words].sort(() => 0.5 - random()).slice(0, Math.min(count, words.length));
}
