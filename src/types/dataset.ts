export type FingerState = "acik" | "kapali";
export type HandednessLabel = "Left" | "Right" | "Unknown";

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D extends Point2D {
  z?: number;
}

export interface LegacyHandPose {
  parmaklar: FingerState[];
  konum: Point2D;
  eller_arasi_mesafe: number;
}

export type LegacyStage = LegacyHandPose[];
export type LegacyWordStages = LegacyStage[];
export type LegacyDataset = Record<string, Record<string, LegacyWordStages>>;

export interface LessonWord {
  id: string;
  label: string;
  unitId: string;
  stages: LegacyWordStages;
  templateSets: LegacyWordStages[];
  referenceTemplates: ReferenceFeatureTemplate[];
  references: ReferenceDataRecord[];
  isDynamic: boolean;
  hasValidStages: boolean;
}

export interface LessonUnit {
  id: string;
  title: string;
  words: LessonWord[];
  isEmpty: boolean;
}

export interface DatasetValidationResult {
  unitCount: number;
  wordCount: number;
  stageCount: number;
  validWordCount: number;
  emptyUnits: string[];
  errors: string[];
  warnings: string[];
}

export interface NormalizedHand {
  handedness: HandednessLabel;
  handednessScore: number;
  landmarks: Point3D[];
  normalizedLandmarks: Point3D[];
  fingerStates: FingerState[];
  featureVector: number[];
  wrist: Point3D;
  scale: number;
}

export interface LiveStageFeatures {
  handCount: number;
  hands: NormalizedHand[];
  combinedVector: number[];
  interHandDistance: number;
  timestamp: number;
}

export interface GesturePrediction {
  label: string;
  unitId: string;
  stageIndex: number;
  distance: number;
  confidence: number;
  accepted: boolean;
  reason: string;
}

export interface DataCollectionSample {
  schemaVersion: "tid-landmark-sample/v1";
  id: string;
  label: string;
  unitId: string;
  stageId: number;
  handedness: HandednessLabel[];
  landmarks: Point3D[][];
  normalizedFeatures: number[];
  timestamp: string;
  deviceInfo: {
    userAgent: string;
    platform: string;
    viewport: string;
  };
}

export type ReferenceQuality = "single_image" | "multi_frame" | "legacy_template";
export type ReferenceMediaType = "image" | "gif" | "video" | "placeholder";

export interface BoundingBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ReferenceMotionProfile {
  sampleCount: number;
  wristPathLength: number;
  netWristDistance: number;
  startWrist: Point2D;
  endWrist: Point2D;
  centroid: Point2D;
  requiresMotion: boolean;
}

export interface ReferenceFeatureTemplate {
  referenceId: string;
  stageId: number;
  handCount: number;
  vector: number[];
  wrist: Point2D;
  palmCenter: Point2D;
  handBox: BoundingBox2D;
  motion: ReferenceMotionProfile;
}

export interface ReferenceDataRecord {
  id: string;
  source: "isaretce";
  permission: true;
  label: string;
  unitId: string;
  stageId: number;
  mediaPath: string;
  mediaType: ReferenceMediaType;
  description: string;
  quality: ReferenceQuality;
  available: boolean;
  weakReference: boolean;
  legacyTemplate?: LegacyStage;
}

export interface SignLabelRecord {
  id: string;
  label: string;
  unitId: string;
  stageCount: number;
  isDynamic: boolean;
  initialTemplates: LegacyWordStages;
  referenceIds: string[];
}

export interface SignLabelUnit {
  id: string;
  title: string;
  empty: boolean;
  labels: SignLabelRecord[];
}

export interface SignLabelsFile {
  schemaVersion: "tid-sign-labels/v1";
  generatedAt: string;
  validation?: DatasetValidationResult;
  units: SignLabelUnit[];
}

export interface ReferenceDataFile {
  schemaVersion: "tid-reference-data/v1";
  generatedAt: string;
  references: ReferenceDataRecord[];
}

export interface ReferenceLandmarkHand {
  handedness?: HandednessLabel | string;
  handednessScore?: number;
  landmarks: Point3D[];
  normalizedLandmarks: Point3D[];
}

export interface ReferenceLandmarkExample {
  frameIndex: number;
  hands: ReferenceLandmarkHand[];
}

export interface ReferenceLandmarkRecord extends ReferenceDataRecord {
  extractionStatus: "ok" | "media_missing" | "no_hands_detected";
  landmarkExamples: ReferenceLandmarkExample[];
}

export interface ReferenceLandmarkDataFile {
  schemaVersion: "tid-reference-landmarks/v1";
  generatedAt: string;
  source: "isaretce";
  permission: true;
  backend?: string;
  references: ReferenceLandmarkRecord[];
}
