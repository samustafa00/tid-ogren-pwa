import type { Point3D } from "../types/dataset";

export interface MediaPipeHandedness {
  label?: string;
  score?: number;
}

export interface MediaPipeHandsResults {
  multiHandLandmarks?: Point3D[][];
  multiHandedness?: MediaPipeHandedness[];
  image?: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement;
}

export interface MediaPipeHandsInstance {
  setOptions(options: Record<string, unknown>): void;
  onResults(callback: (results: MediaPipeHandsResults) => void): void;
  send(input: { image: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement }): Promise<void>;
  close?: () => void;
}

export type MediaPipeHandsConstructor = new (options: {
  locateFile: (file: string) => string;
}) => MediaPipeHandsInstance;

declare global {
  interface Window {
    Hands?: MediaPipeHandsConstructor;
  }
}
