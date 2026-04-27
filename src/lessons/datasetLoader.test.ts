import { describe, expect, it } from "vitest";
import { createExamWords, getRandomPracticeItem, migrateLegacyDataset, validateLegacyDataset } from "./datasetLoader";
import type { LegacyDataset, LessonUnit } from "../types/dataset";

const sampleDataset: LegacyDataset = {
  "Unit_1": {
    Merhaba: [
      [
        {
          parmaklar: ["acik", "acik", "acik", "acik", "acik"],
          konum: { x: 0.4, y: 0.4 },
          eller_arasi_mesafe: -1
        }
      ]
    ]
  },
  "Unit_Empty": {}
};

describe("datasetLoader", () => {
  it("validates empty units without treating them as fatal", () => {
    const result = validateLegacyDataset(sampleDataset);
    expect(result.errors).toEqual([]);
    expect(result.emptyUnits).toEqual(["Unit_Empty"]);
    expect(result.validWordCount).toBe(1);
  });

  it("migrates empty units as passive lesson units", () => {
    const units = migrateLegacyDataset(sampleDataset);
    expect(units).toHaveLength(2);
    expect(units[1].isEmpty).toBe(true);
  });

  it("random task selection skips empty units", () => {
    const word = getRandomPracticeItem(migrateLegacyDataset(sampleDataset), () => 0.99);
    expect(word?.label).toBe("Merhaba");
  });

  it("does not create exams for empty units", () => {
    const units = migrateLegacyDataset(sampleDataset);
    expect(createExamWords(units[1])).toEqual([]);
  });

  it("allows reference-backed words to enter practice and exams", () => {
    const referenceUnit: LessonUnit = {
      id: "Unit_Reference",
      title: "Reference",
      isEmpty: false,
      words: [
        {
          id: "ref-word",
          label: "Baba",
          unitId: "Unit_Reference",
          stages: [],
          templateSets: [[]],
          referenceTemplates: [
            {
              referenceId: "ref-baba",
              stageId: 0,
              handCount: 1,
              vector: [0.5],
              wrist: { x: 0.5, y: 0.5 },
              palmCenter: { x: 0.5, y: 0.5 },
              handBox: { minX: 0.45, minY: 0.45, maxX: 0.55, maxY: 0.55 },
              motion: {
                sampleCount: 1,
                wristPathLength: 0,
                netWristDistance: 0,
                startWrist: { x: 0.5, y: 0.5 },
                endWrist: { x: 0.5, y: 0.5 },
                centroid: { x: 0.5, y: 0.5 },
                requiresMotion: false
              }
            }
          ],
          isDynamic: false,
          hasValidStages: true,
          references: [
            {
              id: "ref-baba",
              source: "isaretce",
              permission: true,
              label: "Baba",
              unitId: "Unit_Reference",
              stageId: 0,
              mediaPath: "/gifs/baba_1.gif",
              mediaType: "gif",
              description: "Reference",
              quality: "multi_frame",
              available: true,
              weakReference: false
            }
          ]
        }
      ]
    };

    expect(getRandomPracticeItem([referenceUnit])?.label).toBe("Baba");
    expect(createExamWords(referenceUnit)).toHaveLength(1);
  });
});
