#!/usr/bin/env node
import { expectedGifFiles, listGifFiles, readJson } from "./shared-dataset.mjs";

const datasetPath = process.argv[2] ?? "public/data/veri_seti.json";
const gifDirectory = process.argv[3] ?? "public/gifs";
const raw = readJson(datasetPath);
const expected = expectedGifFiles(raw);
const existing = listGifFiles(gifDirectory);
const missing = expected.filter((name) => !existing.includes(name));
const unused = existing.filter((name) => !expected.includes(name));

console.log(`Expected GIFs: ${expected.length}`);
console.log(`Existing GIFs: ${existing.length}`);
console.log(`Missing GIFs: ${missing.length}`);
for (const name of missing) console.warn(`MISSING: ${name}`);
console.log(`Unused GIFs: ${unused.length}`);
for (const name of unused) console.warn(`UNUSED: ${name}`);

if (missing.length) {
  console.warn("GIF eksikleri uygulamayi kirmiyor; runtime placeholder kullanir.");
}
