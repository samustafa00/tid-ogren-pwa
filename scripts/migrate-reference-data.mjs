#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  ensureDir,
  mediaTypeFromPath,
  readJson,
  slugifyTurkish,
  validateDataset,
  writeJson
} from "./shared-dataset.mjs";

const input = process.argv[2] ?? "veri_seti.json";
const outputRoot = process.argv[3] ?? "public/data";
const legacyDir = path.join(outputRoot, "legacy");
const referenceDir = path.join(outputRoot, "reference");
const collectedDir = path.join(outputRoot, "collected");
const labelsDir = path.join(outputRoot, "labels");
const gifsDir = "public/gifs";
const now = new Date().toISOString();

const raw = readJson(input);
const validation = validateDataset(raw);

ensureDir(legacyDir);
ensureDir(referenceDir);
ensureDir(collectedDir);
ensureDir(labelsDir);

writeJson(path.join(legacyDir, "veri_seti_old.json"), raw);

const references = [];
const units = Object.entries(raw).map(([unitId, words]) => {
  const labels = Object.entries(words).map(([label, stages]) => {
    const referenceIds = [];
    const labelSlug = slugifyTurkish(label);
    stages.forEach((stage, stageIndex) => {
      const expectedGif = `${labelSlug}_${stageIndex + 1}.gif`;
      const gifExists = fs.existsSync(path.join(gifsDir, expectedGif));
      const mediaPath = `/gifs/${expectedGif}`;
      const mediaType = mediaTypeFromPath(mediaPath);
      const quality = gifExists && (mediaType === "gif" || mediaType === "video") ? "multi_frame" : "legacy_template";
      const id = `isaretce-${slugifyTurkish(unitId)}-${labelSlug}-${stageIndex + 1}`;
      referenceIds.push(id);
      references.push({
        id,
        source: "isaretce",
        permission: true,
        label,
        unitId,
        stageId: stageIndex,
        mediaPath,
        mediaType,
        description: `${label} isareti icin Isaretce izinli referans icerigi. ${gifExists ? "GIF coklu kare referansi olarak kullanilabilir." : "Gorsel eksik oldugu icin placeholder kullanilir; legacy landmark sablonu zayif referans kabul edilir."}`,
        quality,
        available: gifExists,
        weakReference: quality !== "multi_frame",
        legacyTemplate: stage
      });
    });

    return {
      id: `${slugifyTurkish(unitId)}-${labelSlug}`,
      label,
      unitId,
      stageCount: stages.length,
      isDynamic: stages.length > 1,
      initialTemplates: stages,
      referenceIds
    };
  });

  return {
    id: unitId,
    title: unitId.replaceAll("_", " "),
    empty: labels.length === 0,
    labels
  };
});

writeJson(path.join(referenceDir, "isaretce_references.json"), {
  schemaVersion: "tid-reference-data/v1",
  generatedAt: now,
  sourcePolicy: {
    source: "isaretce",
    permission: true,
    usage: "reference_data",
    note: "Bu icerikler ogretici/ipucu ve baslangic sablonu olarak ayrilir; ana model verisi olarak tek basina kullanilmaz."
  },
  references
});

writeJson(path.join(labelsDir, "sign_labels.json"), {
  schemaVersion: "tid-sign-labels/v1",
  generatedAt: now,
  validation,
  units
});

writeJson(path.join(collectedDir, "user_landmark_dataset.json"), {
  schemaVersion: "tid-collected-landmark-dataset/v1",
  generatedAt: now,
  source: "user_collected_landmarks",
  samples: []
});

console.log(`Legacy backup: ${path.join(legacyDir, "veri_seti_old.json")}`);
console.log(`References: ${references.length}`);
console.log(`Labels: ${units.reduce((total, unit) => total + unit.labels.length, 0)}`);
console.log(`Empty units: ${validation.emptyUnits.length}`);
