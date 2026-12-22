import Link from "next/link";

import { WrittenExamPracticeClient } from "@/components/quiz/written-exam-practice-client";

export const metadata = {
  title: "Yazılıya Hazırlık (MEB Açık Uçlu) | Zigo",
  description:
    "MEB ortak yazılı sistemine uygun açık uçlu sorularla 40 dakikalık yazılı provası yap, puanlama baremiyle kendini değerlendir.",
};

export default function WrittenExamPracticePage() {
  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white/85 px-4 py-3 backdrop-blur-md print:hidden">
        <Link
          href="/quizzes"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100"
          aria-label="Quiz Arena'ya dön"
        >
          ←
        </Link>
        <div className="text-center">
          <h1 className="text-base font-black text-night">📝 MEB Yazılıya Hazırlık</h1>
          <p className="text-[11px] font-medium text-slate-500">
            Açık Uçlu Sınav Provası · Adım Adım Çözüm &amp; Puanlama Baremi
          </p>
        </div>
        <div className="w-10" />
      </header>

      <main className="mx-auto max-w-4xl p-3 sm:p-4">
        <WrittenExamPracticeClient />
      </main>
    </div>
  );
}
