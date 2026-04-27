export const recognitionConfig = {
  expectedStageThreshold: 0.72,
  uncertainThreshold: 0.52,
  frameWindow: 12,
  minAcceptedFrames: 8,
  maxHands: 2,
  templateDistanceScale: 3.2,
  referenceDistanceScale: 7.2,
  referenceStageThreshold: 0.62,
  competitiveConfidenceMargin: 0.12,
  spatialDistanceScale: 0.36,
  spatialMinimumConfidence: 0.34,
  spatialConfidenceWeight: 0.24,
  motionConfidenceWeight: 0.18,
  referenceMotionThreshold: 0.18,
  motionMatchRatio: 0.28,
  maxRequiredLiveMotion: 0.16,
  liveHistoryWindow: 18,
  fingerMismatchPenalty: 0.28,
  handCountPenalty: 1.1,
  positionWeight: 0.18,
  interHandDistanceWeight: 0.45,
  lowMotionDistance: 0.035,
  mediaPipe: {
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.55,
    minTrackingConfidence: 0.55
  }
} as const;

export type RecognitionConfig = typeof recognitionConfig;
