#!/usr/bin/env node
import { readJson, validateDataset } from "./shared-dataset.mjs";

const filePath = process.argv[2] ?? "public/data/veri_seti.json";
const result = validateDataset(readJson(filePath));

console.log(`Dataset: ${filePath}`);
console.log(`Units: ${result.unitCount}`);
console.log(`Words: ${result.wordCount}`);
console.log(`Valid words: ${result.validWordCount}`);
console.log(`Stages: ${result.stageCount}`);
if (result.emptyUnits.length) console.log(`Empty units: ${result.emptyUnits.join(", ")}`);
for (const warning of result.warnings) console.warn(`WARN: ${warning}`);
for (const error of result.errors) console.error(`ERROR: ${error}`);

process.exit(result.errors.length > 0 ? 1 : 0);
