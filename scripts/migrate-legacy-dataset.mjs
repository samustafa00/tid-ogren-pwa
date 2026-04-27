#!/usr/bin/env node
import fs from "node:fs";
import { readJson, slugifyTurkish, validateDataset } from "./shared-dataset.mjs";

const input = process.argv[2] ?? "veri_seti.json";
const output = process.argv[3] ?? "public/data/lessons.v1.json";
const raw = readJson(input);
const validation = validateDataset(raw);

const migrated = {
  schemaVersion: "tid-lessons/v1",
  migratedAt: new Date().toISOString(),
  validation,
  units: Object.entries(raw).map(([unitId, words]) => ({
    id: unitId,
    title: unitId.replaceAll("_", " "),
    empty: Object.keys(words).length === 0,
    words: Object.entries(words).map(([label, stages]) => ({
      id: `${slugifyTurkish(unitId)}-${slugifyTurkish(label)}`,
      label,
      dynamic: stages.length > 1,
      stages
    }))
  }))
};

fs.writeFileSync(output, `${JSON.stringify(migrated, null, 2)}\n`, "utf8");
console.log(`Migrated ${input} -> ${output}`);
