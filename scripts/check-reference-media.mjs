#!/usr/bin/env node
import path from "node:path";
import { listGifFiles, readJson } from "./shared-dataset.mjs";

const referencesPath = process.argv[2] ?? "public/data/reference/isaretce_references.json";
const gifDirectory = process.argv[3] ?? "public/gifs";
const data = readJson(referencesPath);
const expected = (data.references ?? [])
  .filter((reference) => reference.available && typeof reference.mediaPath === "string")
  .map((reference) => path.basename(reference.mediaPath))
  .filter((name) => name.endsWith(".gif"));
const existing = listGifFiles(gifDirectory);
const missing = expected.filter((name) => !existing.includes(name));
const referenced = new Set(expected);
const unused = existing.filter((name) => !referenced.has(name));

console.log(`Referenced media: ${expected.length}`);
console.log(`Existing GIFs: ${existing.length}`);
console.log(`Missing referenced media: ${missing.length}`);
for (const name of missing) console.error(`MISSING: ${name}`);
console.log(`Unreferenced extra GIFs: ${unused.length}`);
for (const name of unused) console.warn(`EXTRA: ${name}`);

process.exit(missing.length > 0 ? 1 : 0);
