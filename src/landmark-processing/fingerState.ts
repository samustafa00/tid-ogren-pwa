import type { FingerState, Point3D } from "../types/dataset";
import { distance2D } from "../utils/math";

const FINGER_TIPS = [8, 12, 16, 20];
const FINGER_PIPS = [6, 10, 14, 18];

export function calculateFingerStates(landmarks: Point3D[]): FingerState[] {
  if (landmarks.length < 21) return ["kapali", "kapali", "kapali", "kapali", "kapali"];

  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  const indexMcp = landmarks[5];
  const states: FingerState[] = [];

  const thumbOpen = distance2D(thumbTip, indexMcp) > distance2D(thumbIp, indexMcp) * 1.18;
  states.push(thumbOpen ? "acik" : "kapali");

  for (let index = 0; index < FINGER_TIPS.length; index += 1) {
    const tip = landmarks[FINGER_TIPS[index]];
    const pip = landmarks[FINGER_PIPS[index]];
    const open = distance2D(tip, wrist) > distance2D(pip, wrist) * 1.08;
    states.push(open ? "acik" : "kapali");
  }

  return states;
}

export function fingerStateToNumber(state: FingerState): number {
  return state === "acik" ? 1 : 0;
}

export function countFingerMismatches(expected: FingerState[], actual: FingerState[]): number {
  const length = Math.max(expected.length, actual.length);
  let mismatches = 0;
  for (let index = 0; index < length; index += 1) {
    if (expected[index] !== actual[index]) mismatches += 1;
  }
  return mismatches;
}
