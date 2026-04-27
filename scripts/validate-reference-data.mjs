#!/usr/bin/env node
import { readJson } from "./shared-dataset.mjs";

const filePath = process.argv[2] ?? "public/data/reference/isaretce_references.json";
const data = readJson(filePath);
const errors = [];
const warnings = [];

if (data.schemaVersion !== "tid-reference-data/v1") {
  errors.push("schemaVersion tid-reference-data/v1 olmali.");
}

if (!Array.isArray(data.references)) {
  errors.push("references listesi bulunamadi.");
} else {
  for (const [index, reference] of data.references.entries()) {
    const prefix = `references[${index}]`;
    for (const field of ["id", "source", "label", "unitId", "mediaPath", "description", "quality"]) {
      if (!reference[field]) errors.push(`${prefix}.${field} zorunlu.`);
    }
    if (reference.source !== "isaretce") errors.push(`${prefix}.source "isaretce" olmali.`);
    if (reference.permission !== true) errors.push(`${prefix}.permission true olmali.`);
    if (!["single_image", "multi_frame", "legacy_template"].includes(reference.quality)) {
      errors.push(`${prefix}.quality gecersiz.`);
    }
    if (reference.available === false) {
      warnings.push(`${prefix}: medya dosyasi eksik, uygulama placeholder kullanacak.`);
    }
  }
}

console.log(`Reference file: ${filePath}`);
console.log(`References: ${data.references?.length ?? 0}`);
for (const warning of warnings) console.warn(`WARN: ${warning}`);
for (const error of errors) console.error(`ERROR: ${error}`);
process.exit(errors.length > 0 ? 1 : 0);
