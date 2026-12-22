"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

export interface QuizArenaListItem {
  id: string;
  title: string;
  description: string | null;
  play_count: number;
}

const FILTER_CHIPS = [
  "Tümü",
  "Matematik",
  "Fen",
  "Türkçe",
  "LGS",
  "YKS",
  "Yazılı",
] as const;

export function QuizArenaListClient({ quizzes }: { quizzes: QuizArenaListItem[] }) {
  const [query, setQuery] = useState("");
  const [activeChip, setActiveChip] = useState<(typeof FILTER_CHIPS)[number]>("Tümü");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return quizzes.filter((item) => {
      const hay = `${item.title} ${item.description ?? ""}`.toLowerCase();
      if (activeChip !== "Tümü" && !hay.includes(activeChip.toLowerCase())) {
        return false;
      }
      if (q && !hay.includes(q)) {
        return false;
      }
      return true;
    });
  }, [quizzes, query, activeChip]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Öne Çıkanlar
        </h3>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Quiz veya konu ara..."
            className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#0047FF] focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => setActiveChip(chip)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              activeChip === chip
                ? "bg-slate-900 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {chip}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm font-semibold text-slate-400">
          {quizzes.length === 0
            ? "Henüz yayınlanmış quiz yok. İlk yapan sen ol!"
            : "Aramana uygun quiz bulunamadı."}
        </p>
      ) : (
        <div className="space-y-2">
          {filtered.map((quiz) => (
            <Link
              key={quiz.id}
              href={`/quizzes/${quiz.id}`}
              className="block rounded-xl border border-slate-100 bg-white p-4 shadow-sm transition hover:shadow-md"
            >
              <p className="truncate font-bold text-night">{quiz.title}</p>
              {quiz.description ? (
                <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                  {quiz.description}
                </p>
              ) : null}
              <p className="mt-1 text-xs font-semibold text-slate-400">
                👁️ {quiz.play_count} oynanma
              </p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
