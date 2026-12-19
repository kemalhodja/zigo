import { Award, CheckCircle2, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

export function getLocalizedRoleLabel(
  role: string,
  organizationType?: string | null,
  isVerified?: boolean
): string {
  if (organizationType === "egitim_kurumu") return "Eğitim Kurumu";
  if (organizationType === "egitim_platformu") return "Eğitim Platformu";
  if (organizationType === "yayinevi") return "Yayınevi";
  if (role === "teacher") return isVerified ? "Doğrulanmış Öğretmen" : "Öğretmen";
  if (role === "student") return "Öğrenci";
  if (role === "parent") return "Veli";
  if (role === "admin") return "Yönetici";
  return "Üye";
}

export function extractExperienceYears(bio?: string | null): number {
  if (!bio) return 5;
  const match = bio.match(/(\d{1,2})\+?\s*yıl/i);
  if (!match) return 5;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 50 ? parsed : 5;
}

type ProfileCredibilityStripProps = {
  city?: string | null;
  district?: string | null;
  gradeLevel?: string | null;
  reputationScore?: number | null;
  level?: number | null;
  totalPoints?: number | null;
  isVerified?: boolean;
  isOwnProfile?: boolean;
  hasBio?: boolean;
  hasAvatar?: boolean;
  branchesCount?: number;
  role: string;
};

export function ProfileCredibilityStrip({
  city,
  district,
  gradeLevel,
  reputationScore,
  level,
  totalPoints,
  isVerified = false,
  isOwnProfile = false,
  hasBio = false,
  hasAvatar = false,
  branchesCount = 0,
  role,
}: ProfileCredibilityStripProps) {
  const locationText = [district, city].filter(Boolean).join(", ");
  const completenessChecks = [
    hasAvatar,
    hasBio,
    Boolean(city),
    branchesCount > 0 || role !== "teacher",
    isVerified || role !== "teacher",
  ];
  const completenessPct = Math.round(
    (completenessChecks.filter(Boolean).length / completenessChecks.length) * 100
  );

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {locationText ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700">
            <MapPin className="h-3.5 w-3.5 text-rose-500" />
            <span>{locationText}</span>
          </span>
        ) : null}

        {gradeLevel ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>{gradeLevel}</span>
          </span>
        ) : null}

        {typeof reputationScore === "number" && reputationScore > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>İtibar %{reputationScore}</span>
          </span>
        ) : null}

        {typeof level === "number" && level > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-900">
            <Award className="h-3.5 w-3.5 text-amber-600" />
            <span>
              Seviye {level}
              {typeof totalPoints === "number" && totalPoints > 0
                ? ` · ${totalPoints.toLocaleString("tr-TR")} Puan`
                : ""}
            </span>
          </span>
        ) : null}
      </div>

      {isOwnProfile && completenessPct < 100 ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between font-bold text-blue-950">
              <span>Profil Gücü</span>
              <span>%{completenessPct}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${completenessPct}%` }}
              />
            </div>
          </div>
          <Link
            href="/profile/edit"
            className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1.5 font-bold text-white hover:bg-blue-700"
          >
            Tamamla
          </Link>
        </div>
      ) : isOwnProfile && completenessPct === 100 ? (
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>%100 Güçlü Profil</span>
        </div>
      ) : null}
    </div>
  );
}
