"use client";

import { useState } from "react";

import { type RequiredSignupOptionId } from "@/lib/domain/registration-account";

type SignupCardId =
  | "student"
  | "parent"
  | "teacher"
  | "institution"
  | "platform"
  | "publisher"
  | "other";

type SignupCardOption = {
  id: SignupCardId;
  label: string;
  emoji: string;
  description: string;
  accent: string;
  mappedKind: RequiredSignupOptionId;
  fullWidth?: boolean;
};

const SIGNUP_CARDS: readonly SignupCardOption[] = [
  {
    id: "student",
    label: "Öğrenci",
    emoji: "🎓",
    description: "YKS, LGS ve sınav hazırlığı; quiz, odak ve oyunlar.",
    accent: "from-crystal to-berry",
    mappedKind: "student",
  },
  {
    id: "parent",
    label: "Veli",
    emoji: "👪",
    description: "Öğrenci takibi, gelişim raporları ve aile onayları.",
    accent: "from-aqua to-mint",
    mappedKind: "parent",
  },
  {
    id: "teacher",
    label: "Öğretmen",
    emoji: "👩‍🏫",
    description: "Ders içeriği üret, özel ders ve stüdyo araçlarını kullan.",
    accent: "from-sun to-peach",
    mappedKind: "teacher",
  },
  {
    id: "institution",
    label: "Eğitim Kurumu",
    emoji: "🏫",
    description: "Okul, kurs ve akademi hesabı (Kurumsal tarife).",
    accent: "from-indigo-500 to-cyan-500",
    mappedKind: "institution",
  },
  {
    id: "platform",
    label: "Eğitim Platformu",
    emoji: "💻",
    description: "Dijital kurs ve müfredat içerikleri (Platform tarifesi).",
    accent: "from-fuchsia-500 to-pink-500",
    mappedKind: "platform",
  },
  {
    id: "publisher",
    label: "Yayınevi",
    emoji: "📚",
    description: "Soru bankası, kaynak ve dijital yayınlar (Yayınevi tarifesi).",
    accent: "from-emerald-500 to-teal-500",
    mappedKind: "publisher",
  },
  {
    id: "other",
    label: "Diğer",
    emoji: "🏢",
    description: "Haber, spor, genel kültür vb. içerikler (Eğitim Platformu tarifesi).",
    accent: "from-slate-700 to-indigo-700",
    mappedKind: "platform",
    fullWidth: true,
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
  const [selectedCardId, setSelectedCardId] = useState<SignupCardId | null>(() => value ?? null);

  const activeCardId: SignupCardId | null = (() => {
    if (!value) return null;
    if (selectedCardId === "other" && value === "platform") return "other";
    return value;
  })();

  function handleSelect(option: SignupCardOption) {
    setSelectedCardId(option.id);
    onChange(option.mappedKind);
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

      {/* 7 Hesap Seçeneği: Öğrenci, Veli, Öğretmen, Eğitim Kurumu, Eğitim Platformu, Yayınevi, Diğer */}
      <div className="grid grid-cols-2 gap-2">
        {SIGNUP_CARDS.map((option) => {
          const isActive = activeCardId === option.id;

          return (
            <button
              key={option.id}
              type="button"
              data-testid={`registration-primary-${option.id}`}
              onClick={() => handleSelect(option)}
              aria-pressed={isActive}
              className={`tap-scale relative rounded-xl px-3 py-3 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-crystal focus:ring-offset-2 ${
                option.fullWidth ? "col-span-2" : ""
              } ${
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
                  isActive ? "text-white/85" : "text-slate-400"
                }`}
              >
                {option.description}
              </span>
            </button>
          );
        })}
      </div>

      {!value && (
        <p className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          Devam etmek için yukarıdan bir hesap türü seçin.
        </p>
      )}
    </div>
  );
}

// Legacy export kept for profile-edit usage (includeInstitution variant)
export { RegistrationAccountPicker as RegistrationAccountPickerLegacy };
