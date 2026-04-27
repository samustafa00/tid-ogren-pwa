const TURKISH_CHAR_MAP: Record<string, string> = {
  "ğ": "g",
  "ü": "u",
  "ş": "s",
  "ı": "i",
  "ö": "o",
  "ç": "c"
};

export function slugifyTurkish(value: string): string {
  let result = value.trim().toLocaleLowerCase("tr-TR");
  for (const [from, to] of Object.entries(TURKISH_CHAR_MAP)) {
    result = result.replaceAll(from, to);
  }
  return result
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function getHintFileName(label: string, stageIndex: number): string {
  return `${slugifyTurkish(label)}_${stageIndex + 1}.gif`;
}

export function getHintPath(label: string, stageIndex: number): string {
  return `/gifs/${getHintFileName(label, stageIndex)}`;
}

export const PLACEHOLDER_SIGN_PATH = "/placeholder-sign.svg";
