import { describe, expect, it } from "vitest";
import { getHintFileName, slugifyTurkish } from "./slug";

describe("slugifyTurkish", () => {
  it("normalizes Turkish labels for GIF paths", () => {
    expect(slugifyTurkish("Teşekkür Ederim")).toBe("tesekkur_ederim");
    expect(slugifyTurkish("İyi Akşamlar")).toBe("iyi_aksamlar");
  });

  it("builds stage based hint names", () => {
    expect(getHintFileName("Merhaba", 2)).toBe("merhaba_3.gif");
  });
});
