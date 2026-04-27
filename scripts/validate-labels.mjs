#!/usr/bin/env node
import { readJson } from "./shared-dataset.mjs";

const labelsPath = process.argv[2] ?? "public/data/labels/sign_labels.json";
const referencesPath = process.argv[3] ?? "public/data/reference/isaretce_references.json";
const labelsFile = readJson(labelsPath);
const referencesFile = readJson(referencesPath);
const availableReferenceIds = new Set(
  (referencesFile.references ?? []).filter((reference) => reference.available).map((reference) => reference.id)
);
const errors = [];

if (labelsFile.schemaVersion !== "tid-sign-labels/v1") {
  errors.push("schemaVersion tid-sign-labels/v1 olmali.");
}

for (const unit of labelsFile.units ?? []) {
  if (!unit.labels?.length) {
    errors.push(`${unit.id}: aktif label yok.`);
    continue;
  }
  for (const label of unit.labels) {
    const hasTemplate = Array.isArray(label.initialTemplates) && label.initialTemplates.length > 0;
    const hasReference = label.referenceIds?.some((id) => availableReferenceIds.has(id));
    if (!hasTemplate && !hasReference) {
      errors.push(`${unit.id}/${label.label}: template veya kullanilabilir referans yok.`);
    }
  }
}

console.log(`Units: ${(labelsFile.units ?? []).length}`);
console.log(`Labels: ${(labelsFile.units ?? []).reduce((total, unit) => total + (unit.labels?.length ?? 0), 0)}`);
for (const error of errors) console.error(`ERROR: ${error}`);
process.exit(errors.length > 0 ? 1 : 0);
