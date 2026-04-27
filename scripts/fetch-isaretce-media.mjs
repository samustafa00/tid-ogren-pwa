#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  ensureDir,
  mediaTypeFromPath,
  readJson,
  slugifyTurkish,
  writeJson
} from "./shared-dataset.mjs";

const dataRoot = process.argv[2] ?? "public/data";
const gifsDir = process.argv[3] ?? "public/gifs";
const labelsPath = path.join(dataRoot, "labels", "sign_labels.json");
const referencesPath = path.join(dataRoot, "reference", "isaretce_references.json");

const seedLabels = {
  "Ünite_1_Okulun_Bölümleri": ["Sınıf", "Tahta"],
  "Ünite_3_Ailem_ve_Evim": ["Baba", "Kardeş", "Ev", "Oda", "Yatak", "Mutfak", "Masa"],
  "Ünite_4_Hayvanlar_ve_Bitkiler": ["Kedi", "Köpek", "Kuş", "Ağaç", "Çiçek", "Balık"],
  "Ünite_5_Yiyecek_ve_İçecekler": ["Su", "Ekmek", "Çay", "Kahve", "Elma", "Yemek"],
  "Ünite_6_Giyecekler": ["Ayakkabı", "Elbise", "Pantolon", "Gömlek", "Şapka"],
  "Ünite_7_Meslekler": ["Doktor", "Polis", "Avukat", "Mühendis", "Hemşire", "Öğretmen"]
};

const unitTitles = {
  "Ünite_4_Hayvanlar_ve_Bitkiler": "Ünite 4 Hayvanlar ve Bitkiler",
  "Ünite_5_Yiyecek_ve_İçecekler": "Ünite 5 Yiyecek ve İçecekler",
  "Ünite_6_Giyecekler": "Ünite 6 Giyecekler",
  "Ünite_7_Meslekler": "Ünite 7 Meslekler"
};

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function candidateSlugs(label) {
  const slug = slugifyTurkish(label).replaceAll("_", "-");
  return unique([
    slug,
    `${slug}-1-isaret`,
    `${slug}-2-isaret`,
    `${slug}-3-isaret`,
    `${slug}-isaret`
  ]);
}

function absoluteGifUrl(match) {
  if (!match) return null;
  if (match.startsWith("http")) return match;
  return `https://isaretce.com/${match.replace(/^\/+/, "")}`;
}

function parseGifUrl(html) {
  const matches = [
    ...html.matchAll(/https?:\/\/[^"'\s<>]+\.gif/gi),
    ...html.matchAll(/wp-content\/uploads\/[^"'\s<>]+\.gif/gi)
  ].map((match) => match[0].replace(/\\\//g, "/"));
  return absoluteGifUrl(matches[0]);
}

function parseSearchLinks(html) {
  const links = [...html.matchAll(/https?:\/\/isaretce\.com\/isaret\/[^"'\s<>]+\/?/gi)].map((match) => match[0]);
  return unique(links).slice(0, 6);
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "TID-PWA reference media fetcher"
    }
  });
  if (!response.ok) return null;
  return response.text();
}

async function findGifForLabel(label) {
  for (const slug of candidateSlugs(label)) {
    const url = `https://isaretce.com/isaret/${slug}/`;
    const html = await fetchText(url);
    const gifUrl = html ? parseGifUrl(html) : null;
    if (gifUrl) return { pageUrl: url, gifUrl };
  }

  const searchHtml = await fetchText(`https://isaretce.com/?s=${encodeURIComponent(label)}`);
  for (const pageUrl of parseSearchLinks(searchHtml ?? "")) {
    const html = await fetchText(pageUrl);
    const gifUrl = html ? parseGifUrl(html) : null;
    if (gifUrl) return { pageUrl, gifUrl };
  }

  return null;
}

async function downloadBinary(url, outputPath) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "TID-PWA reference media fetcher"
    }
  });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  ensureDir(path.dirname(outputPath));
  fs.writeFileSync(outputPath, buffer);
  return buffer.length;
}

function ensureSeedLabels(labelsFile) {
  for (const [unitId, labels] of Object.entries(seedLabels)) {
    let unit = labelsFile.units.find((item) => item.id === unitId);
    if (!unit) {
      unit = { id: unitId, title: unitTitles[unitId] ?? unitId.replaceAll("_", " "), empty: false, labels: [] };
      labelsFile.units.push(unit);
    }
    unit.empty = false;
    const existingLabels = new Set(unit.labels.map((item) => item.label.toLocaleLowerCase("tr-TR")));
    for (const label of labels) {
      if (existingLabels.has(label.toLocaleLowerCase("tr-TR"))) continue;
      unit.labels.push({
        id: `${slugifyTurkish(unitId)}-${slugifyTurkish(label)}`,
        label,
        unitId,
        stageCount: 1,
        isDynamic: false,
        initialTemplates: [],
        referenceIds: []
      });
    }
  }
}

function upsertReference(referencesFile, labelRecord, stageIndex, mediaPath, available, pageUrl) {
  const id = `isaretce-${slugifyTurkish(labelRecord.unitId)}-${slugifyTurkish(labelRecord.label)}-${stageIndex + 1}`;
  const existing = referencesFile.references.find((item) => item.id === id);
  const mediaType = mediaTypeFromPath(mediaPath);
  const quality = available && (mediaType === "gif" || mediaType === "video") ? "multi_frame" : "single_image";
  const payload = {
    id,
    source: "isaretce",
    permission: true,
    label: labelRecord.label,
    unitId: labelRecord.unitId,
    stageId: stageIndex,
    mediaPath,
    mediaType,
    description: `${labelRecord.label} isareti icin Isaretce izinli referans icerigi.${pageUrl ? ` Kaynak sayfa: ${pageUrl}` : ""}`,
    quality,
    available,
    weakReference: quality !== "multi_frame"
  };

  if (existing) Object.assign(existing, payload);
  else referencesFile.references.push(payload);

  if (!labelRecord.referenceIds.includes(id)) labelRecord.referenceIds.push(id);
}

async function main() {
  const labelsFile = readJson(labelsPath);
  const referencesFile = readJson(referencesPath);
  ensureSeedLabels(labelsFile);
  ensureDir(gifsDir);

  let downloaded = 0;
  let resolved = 0;
  let missing = 0;

  for (const unit of labelsFile.units) {
    for (const labelRecord of unit.labels) {
      const stageCount = Math.max(1, labelRecord.stageCount || labelRecord.initialTemplates?.length || 1);
      const baseName = `${slugifyTurkish(labelRecord.label)}_1.gif`;
      const localPath = path.join(gifsDir, baseName);
      let pageUrl = "";
      let hasMedia = fs.existsSync(localPath);

      if (!hasMedia) {
        const found = await findGifForLabel(labelRecord.label);
        if (found) {
          pageUrl = found.pageUrl;
          const size = await downloadBinary(found.gifUrl, localPath);
          hasMedia = true;
          downloaded += 1;
          console.log(`DOWNLOADED ${labelRecord.label}: ${size} bytes`);
        }
      }

      if (hasMedia) {
        resolved += 1;
        for (let stageIndex = 1; stageIndex < stageCount; stageIndex += 1) {
          const stagePath = path.join(gifsDir, `${slugifyTurkish(labelRecord.label)}_${stageIndex + 1}.gif`);
          if (!fs.existsSync(stagePath)) fs.copyFileSync(localPath, stagePath);
        }
        for (let stageIndex = 0; stageIndex < stageCount; stageIndex += 1) {
        upsertReference(
            referencesFile,
            { ...labelRecord, referenceIds: labelRecord.referenceIds },
            stageIndex,
            `/gifs/${slugifyTurkish(labelRecord.label)}_${stageIndex + 1}.gif`,
            true,
            pageUrl
          );
        }
      } else {
        missing += 1;
        upsertReference(referencesFile, labelRecord, 0, `/gifs/${baseName}`, false, "");
        console.warn(`MISSING ${labelRecord.label}`);
      }
    }
  }

  const availableReferenceIds = new Set(
    referencesFile.references.filter((reference) => reference.available).map((reference) => reference.id)
  );
  for (const unit of labelsFile.units) {
    unit.labels = unit.labels.filter((labelRecord) => {
      const hasTemplate = Array.isArray(labelRecord.initialTemplates) && labelRecord.initialTemplates.length > 0;
      const hasAvailableReference = labelRecord.referenceIds.some((id) => availableReferenceIds.has(id));
      return hasTemplate || hasAvailableReference;
    });
    unit.empty = unit.labels.length === 0;
  }
  const activeReferenceIds = new Set(labelsFile.units.flatMap((unit) => unit.labels.flatMap((label) => label.referenceIds)));
  referencesFile.references = referencesFile.references.filter(
    (reference) => reference.available || activeReferenceIds.has(reference.id)
  );

  labelsFile.generatedAt = new Date().toISOString();
  referencesFile.generatedAt = labelsFile.generatedAt;
  writeJson(labelsPath, labelsFile);
  writeJson(referencesPath, referencesFile);

  console.log(`Resolved labels: ${resolved}`);
  console.log(`Downloaded labels: ${downloaded}`);
  console.log(`Missing labels: ${missing}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
