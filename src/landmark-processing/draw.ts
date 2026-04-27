import type { NormalizedHand, Point3D } from "../types/dataset";

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17]
];

function toCanvas(point: Point3D, width: number, height: number, mirror = true): { x: number; y: number } {
  return {
    x: (mirror ? 1 - point.x : point.x) * width,
    y: point.y * height
  };
}

export function drawHandsOverlay(
  context: CanvasRenderingContext2D,
  hands: NormalizedHand[],
  width: number,
  height: number,
  mirror = true
): void {
  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  context.lineJoin = "round";

  for (const hand of hands) {
    context.strokeStyle = hand.handedness === "Right" ? "#2563eb" : "#14b8a6";
    context.fillStyle = "#f8fafc";
    context.lineWidth = 4;

    for (const [from, to] of HAND_CONNECTIONS) {
      const a = toCanvas(hand.landmarks[from], width, height, mirror);
      const b = toCanvas(hand.landmarks[to], width, height, mirror);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }

    for (const point of hand.landmarks) {
      const canvasPoint = toCanvas(point, width, height, mirror);
      context.beginPath();
      context.arc(canvasPoint.x, canvasPoint.y, 3.5, 0, Math.PI * 2);
      context.fill();
    }
  }
}
