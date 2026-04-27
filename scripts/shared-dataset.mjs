import fs from "node:fs";
import path from "node:path";

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

export function slugifyTurkish(value) {
  const map = { "ğ": "g", "ü": "u", "ş": "s", "ı": "i", "ö": "o", "ç": "c" };
  let result = value.trim().toLocaleLowerCase("tr-TR");
  for (const [from, to] of Object.entries(map)) result = result.replaceAll(from, to);
  return result
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function validateDataset(raw) {
  const errors = [];
  const warnings = [];
  const emptyUnits = [];
  let unitCount = 0;
  let wordCount = 0;
  let stageCount = 0;
  let validWordCount = 0;

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { errors: ["Dataset kok yapisi obje olmali."], warnings, emptyUnits, unitCount, wordCount, stageCount, validWordCount };
  }

  for (const [unitId, words] of Object.entries(raw)) {
    unitCount += 1;
    if (!words || typeof words !== "object" || Array.isArray(words)) {
      errors.push(`${unitId}: kelime objesi bekleniyor.`);
      continue;
    }
    const entries = Object.entries(words);
    if (entries.length === 0) {
      emptyUnits.push(unitId);
      warnings.push(`${unitId}: bos unite.`);
      continue;
    }
    for (const [word, stages] of entries) {
      wordCount += 1;
      if (!Array.isArray(stages) || stages.length === 0) {
        errors.push(`${unitId}/${word}: asama listesi bos veya gecersiz.`);
        continue;
      }
      let valid = true;
      for (const [stageIndex, stage] of stages.entries()) {
        if (!Array.isArray(stage) || stage.length === 0 || stage.length > 2) {
          errors.push(`${unitId}/${word}/stage:${stageIndex}: 1 veya 2 el bekleniyor.`);
          valid = false;
          continue;
        }
        for (const [handIndex, hand] of stage.entries()) {
          if (!Array.isArray(hand.parmaklar) || hand.parmaklar.length !== 5) {
            errors.push(`${unitId}/${word}/stage:${stageIndex}/hand:${handIndex}: 5 parmak durumu bekleniyor.`);
            valid = false;
          }
          if (!hand.konum || !Number.isFinite(hand.konum.x) || !Number.isFinite(hand.konum.y)) {
            errors.push(`${unitId}/${word}/stage:${stageIndex}/hand:${handIndex}: gecersiz konum.`);
            valid = false;
          }
        }
      }
      if (valid) {
        validWordCount += 1;
        stageCount += stages.length;
      }
    }
  }

  return { errors, warnings, emptyUnits, unitCount, wordCount, stageCount, validWordCount };
}

export function expectedGifFiles(raw) {
  const files = [];
  for (const words of Object.values(raw)) {
    for (const [word, stages] of Object.entries(words)) {
      if (!Array.isArray(stages)) continue;
      for (let stageIndex = 0; stageIndex < stages.length; stageIndex += 1) {
        files.push(`${slugifyTurkish(word)}_${stageIndex + 1}.gif`);
      }
    }
  }
  return files;
}

export function listGifFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory).filter((name) => path.extname(name).toLowerCase() === ".gif");
}

export function ensureDir(directory) {
  fs.mkdirSync(directory, { recursive: true });
}

export function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export function mediaTypeFromPath(mediaPath) {
  const ext = path.extname(mediaPath).toLowerCase();
  if (ext === ".gif") return "gif";
  if ([".mp4", ".webm", ".mov"].includes(ext)) return "video";
  if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) return "image";
  return "placeholder";
}
