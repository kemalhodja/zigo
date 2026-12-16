"use client";

import { useState } from "react";

import { type RequiredSignupOptionId } from "@/lib/domain/registration-account";

type PrimaryGroupId = "teacher" | "student" | "parent" | "other";

type OtherSubBranch = {
  id: string;
  label: string;
  emoji: string;
  description: string;
  mappedKind: RequiredSignupOptionId;
};

const PRIMARY_CARDS: readonly {
  id: PrimaryGroupId;
  label: string;
  emoji: string;
  description: string;
  accent: string;
}[] = [
  {
    id: "teacher",
    label: "Öğretmen",
    emoji: "👩‍🏫",
    description: "Ders içeriği üret, özel ders ve stüdyo araçlarını kullan.",
    accent: "from-sun to-peach",
  },
  {
    id: "student",
    label: "Öğrenci",
    emoji: "🎓",
    description: "YKS, LGS ve sınav hazırlığı; quiz, odak ve oyunlar.",
    accent: "from-crystal to-berry",
  },
  {
    id: "parent",
    label: "Veli",
    emoji: "👪",
    description: "Öğrenci takibi, gelişim raporları ve aile onayları.",
    accent: "from-aqua to-mint",
  },
  {
    id: "other",
    label: "Diğer",
    emoji: "🏢",
    description: "Eğitim Kurumu, Yayınevi, Haber, Eğitim Platformu vb.",
    accent: "from-indigo-500 to-violet-600",
  },
] as const;

const OTHER_SUB_BRANCHES: readonly OtherSubBranch[] = [
  {
    id: "institution",
    label: "Eğitim Kurumu",
    emoji: "🏫",
    description: "Okul, kurs ve akademi hesabı (Öğretmen tarifesi)",
    mappedKind: "institution",
  },
  {
    id: "publisher",
    label: "Yayınevi",
    emoji: "📚",
    description: "Soru bankası, kaynak ve dijital yayınlar (Öğretmen tarifesi)",
    mappedKind: "publisher",
  },
  {
    id: "news",
    label: "Haber & Gündem",
    emoji: "📰",
    description: "Haber, bilim ve güncel içerik yayıncısı (Öğretmen tarifesi)",
    mappedKind: "platform",
  },
  {
    id: "platform",
    label: "Eğitim Platformu",
    emoji: "💻",
    description: "Dijital kurs ve müfredat içerikleri (Öğretmen tarifesi)",
    mappedKind: "platform",
  },
  {
    id: "general",
    label: "Spor / Genel Kültür / Diğer",
    emoji: "✨",
    description: "Spor, kültür ve genel içerik üreticisi (Öğretmen tarifesi)",
    mappedKind: "teacher",
  },
] as const;

type RegistrationAccountPickerProps = {
  value: RequiredSignupOptionId | null;
  onChange: (kind: RequiredSignupOptionId) => void;
};

export function RegistrationAccountPicker({
  value,
  onChange,
}: RegistrationAccountPickerProps) {
  const initialOtherSelected =
    value === "institution" || value === "platform" || value === "publisher";

  const [isOtherOpen, setIsOtherOpen] = useState(initialOtherSelected);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(() => {
    if (value === "institution") return "institution";
    if (value === "publisher") return "publisher";
    if (value === "platform") return "platform";
    return null;
  });

  function handlePrimaryClick(groupId: PrimaryGroupId) {
    if (groupId === "other") {
      setIsOtherOpen(true);
      return;
    }
    setIsOtherOpen(false);
    setSelectedBranchId(null);
    onChange(groupId);
  }

  function handleSubBranchClick(branch: OtherSubBranch) {
    setSelectedBranchId(branch.id);
    onChange(branch.mappedKind);
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
          Hesap türü
        </p>
        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-wide text-red-600">
          Zorunlu
        </span>
      </div>

      {/* 4 Primary Roles: Öğretmen, Öğrenci, Veli, Diğer */}
      <div className="grid grid-cols-2 gap-2">
        {PRIMARY_CARDS.map((option) => {
          const isActive =
            option.id === "other"
              ? isOtherOpen || Boolean(selectedBranchId)
              : !isOtherOpen && !selectedBranchId && value === option.id;

          return (
            <button
              key={option.id}
              type="button"
              data-testid={`registration-primary-${option.id}`}
              onClick={() => handlePrimaryClick(option.id)}
              aria-pressed={isActive}
              className={`tap-scale relative rounded-xl px-3 py-3.5 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-crystal focus:ring-offset-2 ${
                isActive
                  ? `bg-gradient-to-br ${option.accent} text-white shadow-md ring-2 ring-white`
                  : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              {isActive && (
                <span className="absolute right-2 top-2 flex size-4 items-center justify-center rounded-full bg-white/30">
                  <svg
                    aria-hidden="true"
                    className="size-2.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    viewBox="0 0 24 24"
                  >
                    <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
              <span className="mb-1 block text-lg leading-none">{option.emoji}</span>
              <span className="block text-sm font-black leading-tight">{option.label}</span>
              <span
                className={`mt-1 block text-[0.68rem] font-semibold leading-4 ${
                  isActive ? "text-white/80" : "text-slate-400"
                }`}
              >
                {option.description}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sub-branches when "Diğer" is selected */}
      {isOtherOpen ? (
        <div className="space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-indigo-800">
              Alt Dal Seçin
            </p>
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
              Öğretmen Fiyatlandırması
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {OTHER_SUB_BRANCHES.map((branch) => {
              const isBranchActive = selectedBranchId === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  data-testid={`registration-other-${branch.id}`}
                  onClick={() => handleSubBranchClick(branch)}
                  aria-pressed={isBranchActive}
                  className={`tap-scale rounded-xl border px-3 py-2.5 text-left transition ${
                    isBranchActive
                      ? "border-indigo-500 bg-indigo-600 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base leading-none">{branch.emoji}</span>
                    <span className="text-xs font-black">{branch.label}</span>
                  </div>
                  <p
                    className={`mt-1 text-[0.65rem] font-medium ${
                      isBranchActive ? "text-indigo-100" : "text-slate-500"
                    }`}
                  >
                    {branch.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* No selection hint */}
      {!value && (
        <p className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          {isOtherOpen
            ? "Devam etmek için yukarıdan bir alt dal seçin."
            : "Devam etmek için yukarıdan bir hesap türü seçin."}
        </p>
      )}
    </div>
  );
}

// Legacy export kept for profile-edit usage (includeInstitution variant)
export { RegistrationAccountPicker as RegistrationAccountPickerLegacy };
