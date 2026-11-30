import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

import { WORD_DICTIONARY } from "./word-dictionary";

describe("Word Hunt dictionary integrity", () => {
  it("contains zero profanity, TDK redirect junk, duplicates, or wrong-length words", () => {
    const bannedPatterns = ["►", "343", "ilçelerinden", "seks", "bok", "ahmak", "aptal", "konyak", "narkoz"];

    for (const [lang, buckets] of Object.entries(WORD_DICTIONARY)) {
      for (const [lenKey, entries] of Object.entries(buckets)) {
        const expectedLen = Number(lenKey);
        const seen = new Set<string>();
        expect(entries.length).toBeGreaterThanOrEqual(15);

        for (const entry of entries) {
          expect(entry.word, `${lang}[${lenKey}] "${entry.word}"`).toHaveLength(expectedLen);
          expect(seen.has(entry.word), `Duplicate ${lang}[${lenKey}] "${entry.word}"`).toBe(false);
          seen.add(entry.word);

          const lowerWord = entry.word.toLocaleLowerCase("tr-TR");
          const lowerMeaning = entry.meaning.toLocaleLowerCase("tr-TR");
          for (const bad of bannedPatterns) {
            expect(lowerWord.includes(bad), `Banned "${bad}" in ${entry.word}`).toBe(false);
            expect(lowerMeaning.includes(bad), `Banned "${bad}" in meaning of ${entry.word}`).toBe(false);
          }
        }
      }
    }
  });

  it("includes curated everyday 4-6 letter words in en-words.json with valid lengths", () => {
    const jsonPath = path.join(process.cwd(), "public", "dictionaries", "en-words.json");
    const dict = JSON.parse(fs.readFileSync(jsonPath, "utf8")) as Record<string, string[]>;

    for (const [lenKey, words] of Object.entries(dict)) {
      const expectedLen = Number(lenKey);
      for (const w of words) {
        expect(w).toHaveLength(expectedLen);
      }
    }

    expect(dict["5"]).toContain("WATER");
    expect(dict["5"]).toContain("APPLE");
    expect(dict["5"]).toContain("HOUSE");
    expect(dict["4"]).toContain("BOOK");
    expect(dict["6"]).toContain("SCHOOL");
  });
});
