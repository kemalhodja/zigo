import Link from "next/link";
import { UsersIcon } from "lucide-react";

import { getClassGroupInfo } from "@/lib/domain/class-groups";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export default async function ClassesPage() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase).catch(() => null);
  const classInfo = profile
    ? await getClassGroupInfo(supabase, profile.id).catch(() => null)
    : null;

  const destination =
    profile?.role === "parent"
      ? "/parent"
      : profile?.role === "teacher" ||
          profile?.role === "education_institution" ||
          profile?.role === "education_platform"
        ? "/teacher/homework"
        : "/student";

  return (
    <div className="py-6 px-4 max-w-xl mx-auto">
      <div className="zigo-empty-hero flex flex-col items-center justify-center text-center p-8 min-h-[380px]">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 mb-5 backdrop-blur-md border border-white/20">
          <UsersIcon className="h-8 w-8 text-white" />
        </div>
        <h1 className="zigo-page-title text-white">Sınıf Grubum</h1>

        {classInfo?.group && classInfo.isJoined ? (
          <div className="mt-4 w-full rounded-2xl bg-white/10 border border-white/20 p-4 text-left text-white space-y-1">
            <p className="text-sm font-black">
              {classInfo.group.group_name || `${classInfo.group.grade_level}${classInfo.group.classroom ? `-${classInfo.group.classroom}` : ""}`}
            </p>
            <p className="text-xs text-white/80">
              {classInfo.group.school_name} · {classInfo.group.city} / {classInfo.group.district}
            </p>
            <p className="text-xs font-bold text-amber-200 pt-1">
              👥 {classInfo.memberCount} aktif üye
            </p>
          </div>
        ) : (
          <p className="mt-3 text-white/80 max-w-xs leading-relaxed font-medium text-sm">
            {profile
              ? "Okul ve şube bilgilerinizi panelinizden seçerek sınıf grubunuza katılabilirsiniz."
              : "Sınıf grubunuza katılmak ve sınıf arkadaşlarınızla yarışmak için giriş yapın."}
          </p>
        )}

        <Link
          href={profile ? destination : "/auth?next=/classes"}
          className="mt-6 rounded-2xl bg-white px-5 py-3 text-xs font-black text-night shadow-md hover:bg-slate-100 transition"
        >
          {profile ? "Sınıf Panelini Yönet →" : "Giriş Yap →"}
        </Link>
      </div>
    </div>
  );
}
