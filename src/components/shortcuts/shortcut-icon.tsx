import {
  Bookmark,
  BookOpen,
  Brain,
  Calculator,
  Calendar,
  Clock,
  Compass,
  FileText,
  Gamepad2,
  type LucideIcon,
  MessageSquare,
  PenTool,
  Radio,
  Sparkles,
  Star,
  Trophy,
  Users,
} from "lucide-react";

import type { ShortcutColorKey, ShortcutIconKey } from "@/lib/domain/user-shortcuts";

const ICON_COMPONENTS: Record<ShortcutIconKey, LucideIcon> = {
  sparkles: Sparkles,
  clock: Clock,
  brain: Brain,
  gamepad: Gamepad2,
  trophy: Trophy,
  calculator: Calculator,
  bookmark: Bookmark,
  calendar: Calendar,
  book: BookOpen,
  message: MessageSquare,
  users: Users,
  pen: PenTool,
  radio: Radio,
  file: FileText,
  star: Star,
  compass: Compass,
};

export const SHORTCUT_ICON_LABELS: Record<ShortcutIconKey, string> = {
  sparkles: "Yıldız",
  clock: "Zaman",
  brain: "Tekrar",
  gamepad: "Oyun",
  trophy: "Yarış",
  calculator: "Hesap",
  bookmark: "Kayıt",
  calendar: "Takvim",
  book: "Konu",
  message: "Soru",
  users: "Grup",
  pen: "Test",
  radio: "Canlı",
  file: "Ödev",
  star: "Favori",
  compass: "Keşif",
};

export const SHORTCUT_COLOR_STYLES: Record<
  ShortcutColorKey,
  { badgeBg: string; iconBg: string; pillBorder: string; label: string }
> = {
  crystal: {
    badgeBg: "bg-blue-50 text-[#0047FF] border-blue-200",
    iconBg: "bg-[#0047FF] text-white",
    pillBorder: "border-blue-200/80 bg-blue-50/70 text-[#0047FF] hover:bg-blue-100/80",
    label: "Mavi",
  },
  violet: {
    badgeBg: "bg-violet-50 text-violet-700 border-violet-200",
    iconBg: "bg-violet-600 text-white",
    pillBorder: "border-violet-200/80 bg-violet-50/70 text-violet-800 hover:bg-violet-100/80",
    label: "Mor",
  },
  emerald: {
    badgeBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    iconBg: "bg-emerald-600 text-white",
    pillBorder: "border-emerald-200/80 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/80",
    label: "Yeşil",
  },
  amber: {
    badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
    iconBg: "bg-amber-500 text-slate-950",
    pillBorder: "border-amber-200/80 bg-amber-50/80 text-amber-900 hover:bg-amber-100/80",
    label: "Altın",
  },
  rose: {
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    iconBg: "bg-rose-600 text-white",
    pillBorder: "border-rose-200/80 bg-rose-50/70 text-rose-800 hover:bg-rose-100/80",
    label: "Mercan",
  },
  cyan: {
    badgeBg: "bg-cyan-50 text-cyan-800 border-cyan-200",
    iconBg: "bg-cyan-600 text-white",
    pillBorder: "border-cyan-200/80 bg-cyan-50/70 text-cyan-900 hover:bg-cyan-100/80",
    label: "Turkuaz",
  },
};

export function ShortcutIcon({
  name,
  className = "size-4",
}: {
  name: ShortcutIconKey;
  className?: string;
}) {
  const Icon = ICON_COMPONENTS[name] ?? Sparkles;
  return <Icon aria-hidden="true" className={className} />;
}

/** Triggers a subtle haptic pulse on supported mobile devices without throwing on unsupported browsers. */
export function triggerShortcutHaptic(durationMs = 8) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore blocked vibration in restricted contexts
    }
  }
}
