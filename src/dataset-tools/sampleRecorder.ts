import type { DataCollectionSample, LessonWord, LiveStageFeatures } from "../types/dataset";

const STORAGE_KEY = "tidCollectedLandmarkSamples";

function createDeviceInfo(): DataCollectionSample["deviceInfo"] {
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    viewport: `${window.innerWidth}x${window.innerHeight}`
  };
}

export function createSampleFromFeatures(
  word: LessonWord,
  stageId: number,
  features: LiveStageFeatures
): DataCollectionSample {
  return {
    schemaVersion: "tid-landmark-sample/v1",
    id: crypto.randomUUID(),
    label: word.label,
    unitId: word.unitId,
    stageId,
    handedness: features.hands.map((hand) => hand.handedness),
    landmarks: features.hands.map((hand) => hand.landmarks),
    normalizedFeatures: features.combinedVector,
    timestamp: new Date().toISOString(),
    deviceInfo: createDeviceInfo()
  };
}

export function loadCollectedSamples(): DataCollectionSample[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const samples = JSON.parse(raw) as DataCollectionSample[];
    return Array.isArray(samples) ? samples : [];
  } catch {
    return [];
  }
}

export function saveCollectedSamples(samples: DataCollectionSample[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(samples));
}

export function appendCollectedSample(sample: DataCollectionSample): DataCollectionSample[] {
  const samples = [...loadCollectedSamples(), sample];
  saveCollectedSamples(samples);
  return samples;
}

export function deleteCollectedSample(sampleId: string): DataCollectionSample[] {
  const samples = loadCollectedSamples().filter((sample) => sample.id !== sampleId);
  saveCollectedSamples(samples);
  return samples;
}

export function countSamplesByLabel(samples: DataCollectionSample[]): Record<string, number> {
  return samples.reduce<Record<string, number>>((counts, sample) => {
    counts[sample.label] = (counts[sample.label] ?? 0) + 1;
    return counts;
  }, {});
}

export function clearCollectedSamples(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function createDatasetExport(samples: DataCollectionSample[]): string {
  return JSON.stringify(
    {
      schemaVersion: "tid-landmark-export/v1",
      exportedAt: new Date().toISOString(),
      sampleCount: samples.length,
      samples
    },
    null,
    2
  );
}
