import type { LessonWord, ReferenceDataRecord } from "../types/dataset";
import { getHintPath, PLACEHOLDER_SIGN_PATH } from "./slug";

export function getStageReference(word: LessonWord, stageIndex: number): ReferenceDataRecord | undefined {
  return word.references.find((reference) => reference.stageId === stageIndex);
}

export function hasUsableReferenceMedia(word: LessonWord, stageIndex?: number): boolean {
  const references =
    stageIndex === undefined ? word.references : word.references.filter((reference) => reference.stageId === stageIndex);
  return references.some((reference) => reference.available && reference.mediaPath && reference.mediaType !== "placeholder");
}

export function getAvailableReferences(word: LessonWord): ReferenceDataRecord[] {
  return word.references.filter((reference) => reference.available && reference.mediaType !== "placeholder");
}

export function getLessonStageCount(word: LessonWord): number {
  const referenceStageCount = getAvailableReferences(word).reduce((count, reference) => Math.max(count, reference.stageId + 1), 0);
  const templateStageCount = word.referenceTemplates.reduce((count, template) => Math.max(count, template.stageId + 1), 0);
  return Math.max(word.stages.length, referenceStageCount, templateStageCount, 1);
}

export function hasTemplateForStage(word: LessonWord, stageIndex: number): boolean {
  return Boolean(word.stages[stageIndex]) || word.referenceTemplates.some((template) => template.stageId === stageIndex);
}

export function getReferenceMediaPath(word: LessonWord, stageIndex: number): string {
  const reference = getStageReference(word, stageIndex);
  if (reference) return reference.mediaPath || PLACEHOLDER_SIGN_PATH;
  return getHintPath(word.label, stageIndex);
}

export function getReferenceQualityLabel(word: LessonWord, stageIndex: number): string {
  const reference = getStageReference(word, stageIndex);
  if (!reference) return "Kayıtlı ipucu";
  if (reference.quality === "multi_frame") return "İşaretçe çoklu kare referans";
  if (reference.quality === "single_image") return "İşaretçe tek görsel referans";
  return "Landmark şablonu";
}
