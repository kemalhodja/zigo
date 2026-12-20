import fs from "fs";
import { NextResponse } from "next/server";
import path from "path";

// In-memory cache for the dictionary and filtered pools to avoid disk reads & re-filtering per request
let cachedDictionary: Record<string, { word: string; meaning: string }[]> | null = null;
const cachedFilteredPools = new Map<string, { word: string; meaning: string }[]>();

const BANNED_WORD_SUBSTRINGS = [
  "►",
  "bkz.",
  "halk ağzı",
  "eskimiş",
  "argo",
  "osmanlı",
  "kaba söz",
  "teklifsiz",
  "ilçelerinden",
  "ilçesidir",
  "illerinden",
  "seks",
  "fahişe",
  "eroin",
  "kokain",
  "esrar",
  "rakı",
  "votka",
  "bira",
  "şarap",
  "konyak",
  "ahmak",
  "aptal",
  "bok",
  "zina",
];

function getFilteredWordPool(
  lenStr: string,
  wordLen: number,
  wordList: { word: string; meaning: string }[],
): { word: string; meaning: string }[] {
  const cached = cachedFilteredPools.get(lenStr);
  if (cached) return cached;

  const seen = new Set<string>();
  const filteredWords: { word: string; meaning: string }[] = [];
  for (const item of wordList) {
    const upper = item.word.toLocaleUpperCase("tr-TR").trim();
    if (upper.length !== wordLen) continue;
    if (/[^ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]/.test(upper)) continue;
    const mLower = (item.meaning || "").toLocaleLowerCase("tr-TR").trim();
    if (!mLower || /^\d{2,4}\s/.test(mLower)) continue;
    if (BANNED_WORD_SUBSTRINGS.some((b) => upper.toLocaleLowerCase("tr-TR").includes(b) || mLower.includes(b))) {
      continue;
    }
    if (seen.has(upper)) continue;
    seen.add(upper);
    filteredWords.push({ word: upper, meaning: item.meaning });
  }

  const pool = filteredWords.length > 0 ? filteredWords : wordList;
  cachedFilteredPools.set(lenStr, pool);
  return pool;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lang = searchParams.get("lang") || "TR";
    const levelStr = searchParams.get("level") || "1";
    const level = parseInt(levelStr, 10);
    
    const isDaily = searchParams.get("daily") === "true";
    
    // Fallback for EN since we only have TR full dictionary
    if (lang === "EN") {
      // In a real app we'd fetch EN dictionary from db, but let's just return a generic for now or read from the old dict.
      // We will handle EN fallback in the client.
      return NextResponse.json({ error: "Only TR is supported via API" }, { status: 400 });
    }

    if (!cachedDictionary) {
      const dataPath = path.join(process.cwd(), "data", "tdk-full-dictionary.json");
      const fileData = fs.readFileSync(dataPath, "utf8");
      cachedDictionary = JSON.parse(fileData);
    }

    let wordLen = 4;
    if (isDaily) {
      wordLen = 5;
    } else {
      if (level >= 3 && level <= 5) wordLen = 5;
      if (level >= 6 && level <= 10) wordLen = 6;
      if (level >= 11 && level <= 15) wordLen = 7;
      if (level >= 16 && level <= 20) wordLen = 8;
      if (level >= 21) wordLen = 9;
    }

    const lenStr = wordLen.toString();
    const wordList = cachedDictionary?.[lenStr];

    if (!wordList || wordList.length === 0) {
      return NextResponse.json({ error: "No words found for this length" }, { status: 404 });
    }

    const pool = getFilteredWordPool(lenStr, wordLen, wordList);

    if (isDaily) {
      // Turkey Time (UTC+3) deterministic day string YYYY-MM-DD
      const now = new Date();
      const trTime = new Date(now.getTime() + 3 * 60 * 60 * 1000);
      const dateKey = trTime.toISOString().split("T")[0]; // e.g. "2026-09-03"

      let hash = 0;
      for (let i = 0; i < dateKey.length; i++) {
        hash = (hash << 5) - hash + dateKey.charCodeAt(i);
        hash |= 0; // Convert to 32bit integer
      }
      const positiveHash = Math.abs(hash);
      const dailyWord = pool[positiveHash % pool.length];
      return NextResponse.json({ ...dailyWord, dateKey, isDaily: true });
    }

    const randomWord = pool[Math.floor(Math.random() * pool.length)];

    return NextResponse.json(randomWord);

  } catch (error) {
    console.error("Error fetching dictionary word:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
