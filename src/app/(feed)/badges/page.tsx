import Link from "next/link";
import { MedalIcon } from "lucide-react";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { buildStudentGamification } from "@/lib/domain/student-gamification";
import { createClient } from "@/lib/supabase/server";

export default async function BadgesPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase).catch(() => null);
  const points = profile?.total_points ?? 0;
  const gamification = buildStudentGamification(points);

  const milestones = [
    { id: "starter", title: "İlk Adım", target: 50, icon: "🌱", desc: "50 Zigo Puanına ulaş" },
    { id: "explorer", title: "Bilgi Kaşifi", target: 250, icon: "🧭", desc: "250 Zigo Puanına ulaş" },
    { id: "scholar", title: "Çalışkan Bilgin", target: 750, icon: "🎓", desc: "750 Zigo Puanına ulaş" },
    { id: "master", title: "Zigo Ustası", target: 2000, icon: "👑", desc: "2.000 Zigo Puanına ulaş" },
  ];

  return (
    <div className="py-6 px-4 max-w-xl mx-auto space-y-4">
      <div className="zigo-empty-hero flex flex-col items-center justify-center text-center p-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 mb-3 backdrop-blur-md border border-white/20">
          <MedalIcon className="h-7 w-7 text-amber-300" />
        </div>
        <h1 className="zigo-page-title text-white">Rozetler & Seviye</h1>
        {profile ? (
          <p className="mt-2 text-sm font-bold text-white/90">
            Seviye {gamification.level} · {gamification.leagueLabel} · {points.toLocaleString("tr-TR")} Zigo Puan
          </p>
        ) : (
          <p className="mt-2 text-sm text-white/80 max-w-xs">
            Öğrenme hedeflerini tamamladıkça seviye ve başarı rozetlerin burada açılır.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {milestones.map((badge) => {
          const unlocked = Boolean(profile) && points >= badge.target;
          return (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 transition ${
                unlocked
                  ? "border-amber-200 bg-amber-50/70 shadow-xs"
                  : "border-slate-200 bg-white opacity-75"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">{badge.icon}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[0.65rem] font-black ${
                    unlocked ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {unlocked ? "Açıldı ✓" : `${badge.target} Puan`}
                </span>
              </div>
              <h2 className="mt-2 text-sm font-black text-night">{badge.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{badge.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="text-center pt-2">
        <Link
          href={profile ? "/learn" : "/auth?next=/badges"}
          className="inline-flex rounded-2xl bg-night px-5 py-3 text-xs font-black text-white shadow-sm hover:bg-slate-800 transition"
        >
          {profile ? "Öğrenme Merkezine Dön →" : "Giriş Yap →"}
        </Link>
      </div>
    </div>
  );
}
