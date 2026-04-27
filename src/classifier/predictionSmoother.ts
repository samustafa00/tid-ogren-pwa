import { recognitionConfig } from "../config/recognition";
import type { GesturePrediction } from "../types/dataset";

export interface SmoothedPredictionState {
  confidence: number;
  accepted: boolean;
  acceptedFrames: number;
  message: string;
}

export class PredictionSmoother {
  private readonly items: GesturePrediction[] = [];

  constructor(
    private readonly windowSize = recognitionConfig.frameWindow,
    private readonly minAcceptedFrames = recognitionConfig.minAcceptedFrames
  ) {}

  add(prediction: GesturePrediction): SmoothedPredictionState {
    this.items.push(prediction);
    while (this.items.length > this.windowSize) this.items.shift();
    return this.getState();
  }

  reset(): void {
    this.items.length = 0;
  }

  getState(): SmoothedPredictionState {
    if (this.items.length === 0) {
      return { confidence: 0, accepted: false, acceptedFrames: 0, message: "Kamera bekleniyor." };
    }

    const acceptedFrames = this.items.filter((item) => item.accepted).length;
    const confidence = this.items.reduce((total, item) => total + item.confidence, 0) / this.items.length;
    const last = this.items[this.items.length - 1];
    return {
      confidence,
      accepted: acceptedFrames >= this.minAcceptedFrames,
      acceptedFrames,
      message: last.reason
    };
  }
}
