import Link from "next/link";
import { redirect } from "next/navigation";

import { QuizArenaListClient } from "@/components/quiz/quiz-arena-list-client";
import { getCurrentProfile } from "@/lib/domain/profiles";
import {
  listApprovedUserQuizzes,
  listOwnUserQuizzes,
} from "@/lib/domain/user-quizzes";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Quizler | Zigo" };
export const dynamic = "force-dynamic";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    approved: { label: "✅ Yayında", cls: "bg-emerald-50 text-emerald-600" },
    pending: { label: "⏳ Onay bekliyor", cls: "bg-amber-50 text-amber-600" },
    rejected: { label: "❌ Reddedildi", cls: "bg-rose-50 text-rose-600" },
  };
  const item = map[status] ?? map.pending;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-black ${item.cls}`}>{item.label}</span>
  );
}

export default async function UserQuizzesPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile) {
    redirect("/auth?redirect=/quizzes");
  }
  if (profile.role !== "student") {
    redirect(profile.role === "parent" ? "/parent" : "/teacher");
  }

  const [approved, mine] = await Promise.all([
    listApprovedUserQuizzes(supabase),
    listOwnUserQuizzes(supabase, profile.id),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white/80 px-4 py-3 backdrop-blur-md">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100"
        >
          ←
        </Link>
        <h1 className="text-lg font-bold text-night">Quiz Arena</h1>
        <div className="w-10" />
      </header>

      <div className="mx-auto max-w-xl lg:max-w-5xl space-y-6 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-fuchsia-500 to-purple-600 p-5 text-white shadow-md flex flex-col justify-between">
            <div>
              <span className="text-[0.65rem] font-black uppercase tracking-wider text-purple-200">
                Quiz Stüdyosu
              </span>
              <h2 className="text-base font-black mt-1">Kendi Testini Yap, Meydan Oku 🏆</h2>
              <p className="mt-1 text-xs font-medium text-white/85">
                LGS (4 şık), YKS (5 şık), D/Y ve ilkokul formatlarında sorular hazırla.
              </p>
            </div>
            <Link
              href="/quizzes/create"
              className="tap-scale mt-4 inline-block w-fit rounded-xl bg-white px-5 py-2 text-xs font-black text-purple-700 shadow hover:brightness-105 transition"
            >
              + Quiz Oluştur
            </Link>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-700 to-rose-600 p-5 text-white shadow-md flex flex-col justify-between">
            <div>
              <span className="text-[0.65rem] font-black uppercase tracking-wider text-rose-200">
                PDF & Optik Form
              </span>
              <h2 className="text-base font-black mt-1">📄 PDF Deneme & Optik Arenası</h2>
              <p className="mt-1 text-xs font-medium text-white/85">
                Bölünmüş ekranda PDF sınav kitapçığını oku, dijital optik forma kodla ve anında netini hesapla.
              </p>
            </div>
            <Link
              href="/quizzes/pdf"
              className="tap-scale mt-4 inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-xl bg-white px-5 py-2 text-xs font-black text-indigo-900 shadow hover:brightness-105 transition"
            >
              Optik Arenaya Git ↗
            </Link>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 p-5 text-white shadow-md flex flex-col justify-between sm:col-span-2 lg:col-span-1">
            <div>
              <span className="text-[0.65rem] font-black uppercase tracking-wider text-emerald-100">
                MEB Açık Uçlu
              </span>
              <h2 className="text-base font-black mt-1">📝 Yazılıya Hazırlık Provası</h2>
              <p className="mt-1 text-xs font-medium text-white/90">
                40 dakikalık gerçek yazılı provası, adım adım örnek çözümler ve puanlama baremiyle kendini ölç.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href="/quizzes/written"
                className="tap-scale inline-block rounded-xl bg-white px-4 py-2 text-xs font-black text-emerald-800 shadow hover:brightness-105 transition"
              >
                Yazılı Provasına Başla →
              </Link>
              {profile &&
              ["teacher", "education_institution", "education_platform", "publisher"].includes(
                String(profile.role),
              ) ? (
                <Link
                  href="/teacher/written-exam"
                  className="tap-scale inline-block rounded-xl border border-white/40 bg-white/15 px-3 py-2 text-xs font-black text-white hover:bg-white/25 transition"
                >
                  Öğretmen Stüdyosu
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        {profile && mine.length > 0 ? (
          <section>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">
              Benim Quizlerim
            </h3>
            <div className="space-y-2">
              {mine.map((quiz) => (
                <Link
                  key={quiz.id}
                  href={`/quizzes/${quiz.id}`}
                  className="block rounded-xl border border-slate-100 bg-white p-4 shadow-sm transition hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-bold text-night">{quiz.title}</p>
                    <StatusBadge status={quiz.status} />
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    👁️ {quiz.play_count} oynanma ·{" "}
                    {new Date(quiz.created_at).toLocaleDateString("tr-TR")}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <QuizArenaListClient quizzes={approved} />
      </div>
    </div>
  );
}
