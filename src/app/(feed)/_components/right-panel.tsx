import { ArrowRightIcon, CheckCircle2Icon, TrophyIcon } from "lucide-react";
import { unstable_cache } from "next/cache";
import Link from "next/link";

import { createAdminClient } from "@/lib/supabase/admin";

import { FocusBlockWidget } from "./focus-block-widget";

const getCachedLeaderboard = unstable_cache(
  async () => {
    const db = createAdminClient();
    if (!db) return [];
    const { data: topUsers } = await db
      .from("users")
      .select("id, full_name, total_points")
      .gt("total_points", 0)
      .order("total_points", { ascending: false })
      .limit(3);
    return topUsers ?? [];
  },
  ["right-panel-leaderboard"],
  { revalidate: 60 },
);

const getCachedCommunityStats = unstable_cache(
  async () => {
    const db = createAdminClient();
    if (!db) return { teacherCount: 0, postCount: 0 };
    const [{ count: teacherCount }, { count: postCount }] = await Promise.all([
      db.from("users").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("is_verified", true),
      db.from("social_posts").select("*", { count: "exact", head: true }).eq("is_discoverable", true),
    ]);
    return { teacherCount: teacherCount ?? 0, postCount: postCount ?? 0 };
  },
  ["right-panel-community-stats"],
  { revalidate: 60 },
);

export async function LeaderboardWidget() {
  const topUsers = await getCachedLeaderboard();

  const ranks =
    topUsers && topUsers.length > 0
      ? topUsers.map((u, i) => ({
          id: u.id,
          rank: i + 1,
          name: u.full_name || "Zigo Öğrencisi",
          xp: u.total_points || 0,
          color:
            i === 0
              ? "text-amber-500"
              : i === 1
                ? "text-slate-400"
                : "text-orange-400",
          bg:
            i === 0
              ? "bg-amber-50"
              : i === 1
                ? "bg-slate-50"
                : "bg-orange-50",
        }))
      : [];

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrophyIcon className="h-5 w-5 text-amber-500" />
          <h3 className="text-sm font-black text-slate-800">Liderlik Tablosu</h3>
        </div>
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
          Top 3
        </span>
      </div>

      {ranks.length > 0 ? (
        <div className="space-y-2">
          {ranks.map((r) => (
            <div
              key={r.id}
              className="group flex items-center justify-between rounded-xl p-2 transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${r.color} ${r.bg}`}
                >
                  {r.rank}
                </span>
                <span className="truncate text-sm font-bold text-slate-700">{r.name}</span>
              </div>
              <span className="shrink-0 text-xs font-black text-slate-500 transition-colors group-hover:text-amber-600">
                {r.xp} XP
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs font-semibold text-slate-500">
          Yeni dönem sıralaması için ilk odak bloğunu tamamla.
        </p>
      )}

      <Link
        href="/badges"
        className="group mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-50 py-2.5 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <span>Tümünü Gör</span>
        <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
      </Link>
    </div>
  );
}

export async function VerifiedCommunityWidget() {
  const { teacherCount, postCount } = await getCachedCommunityStats();

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckCircle2Icon className="h-5 w-5 text-[#0047FF]" />
          <h3 className="text-sm font-black text-slate-800">Doğrulanmış Ekosistem</h3>
        </div>
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#0047FF]">
          Canlı Veri
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-lg font-black text-night">{teacherCount ?? 0}</p>
          <p className="text-[11px] font-semibold text-slate-500">Doğrulanmış Öğretmen</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-lg font-black text-night">{postCount ?? 0}</p>
          <p className="text-[11px] font-semibold text-slate-500">Ders Paylaşımı</p>
        </div>
      </div>

      <Link
        href="/explore"
        className="mt-3 block w-full rounded-xl bg-slate-900 py-2.5 text-center text-xs font-black text-white transition hover:bg-slate-800"
      >
        Öğretmen Akışını Keşfet
      </Link>
    </div>
  );
}

export function RightPanel() {
  const serverNow = Date.now();
  const currentYear = new Date(serverNow).getFullYear();

  return (
    <div className="flex flex-col gap-4">
      <FocusBlockWidget initialNow={serverNow} />
      <LeaderboardWidget />
      <VerifiedCommunityWidget />

      {/* Footer Links */}
      <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-2 px-2 text-[11px] font-medium text-slate-400">
        <Link href="/about" className="hover:text-slate-600 hover:underline">
          Hakkımızda
        </Link>
        <Link href="/legal/privacy" className="hover:text-slate-600 hover:underline">
          Gizlilik ve Şartlar
        </Link>
        <Link href="/help" className="hover:text-slate-600 hover:underline">
          Yardım Merkezi
        </Link>
        <span className="w-full text-center text-[10px] text-slate-400">
          © {currentYear} Zigo Eğitim Teknolojileri A.Ş.
        </span>
      </div>
    </div>
  );
}
