"use client";

import { Pencil, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  SHORTCUT_COLOR_STYLES,
  ShortcutIcon,
  triggerShortcutHaptic,
} from "@/components/shortcuts/shortcut-icon";
import { useOptionalUserShortcuts } from "@/components/shortcuts/user-shortcuts-provider";

/** Desktop sidebar section rendering pinned personalized shortcuts and the customize trigger. */
export function CustomShortcutsSidebarSection() {
  const pathname = usePathname();
  const ctx = useOptionalUserShortcuts();
  if (!ctx) return null;
  const { shortcuts, openManager } = ctx;

  return (
    <section aria-label="Kişisel Kısayollarım" className="space-y-1.5 pt-2 border-t border-slate-100">
      <div className="flex items-center justify-between px-3">
        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
          Kısayollarım
        </p>
        <button
          aria-label="Kısayolları düzenle"
          className="tap-scale inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-black text-[#0047FF] hover:bg-blue-50"
          onClick={openManager}
          type="button"
        >
          {shortcuts.length > 0 ? (
            <>
              <Pencil className="size-2.5" />
              <span>Düzenle</span>
            </>
          ) : (
            <>
              <Plus className="size-2.5" />
              <span>Ekle</span>
            </>
          )}
        </button>
      </div>

      {shortcuts.length === 0 ? (
        <button
          className="tap-scale mx-1 flex w-[calc(100%-0.5rem)] items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs font-bold text-slate-600 hover:border-blue-300 hover:bg-blue-50/50 hover:text-[#0047FF] transition"
          onClick={openManager}
          type="button"
        >
          <Sparkles className="size-3.5 shrink-0 text-violet-600" />
          <span className="truncate">Kendi kısayolunu ekle</span>
        </button>
      ) : (
        <div className="space-y-0.5">
          {shortcuts.map((item, index) => {
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
            const style = SHORTCUT_COLOR_STYLES[item.color] ?? SHORTCUT_COLOR_STYLES.crystal;

            return (
              <Link
                className={`tap-scale group flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-bold transition ${
                  isActive
                    ? "bg-blue-50 text-[#0047FF] font-black"
                    : "text-slate-700 hover:bg-slate-50 hover:text-night"
                }`}
                href={item.href}
                key={item.id}
                onClick={() => triggerShortcutHaptic()}
                prefetch={true}
                title={`${item.label} (Alt+${index + 1})`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}>
                    <ShortcutIcon className="size-3.5" name={item.icon} />
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-black text-slate-400 group-hover:text-slate-600">
                  A+{index + 1}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Compact top-bar button to open the custom shortcuts modal on desktop. */
export function CustomShortcutsTopBarButton() {
  const ctx = useOptionalUserShortcuts();
  if (!ctx) return null;
  const { shortcuts, openManager } = ctx;

  return (
    <button
      aria-label="Kişisel kısayollar"
      className="tap-scale flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100/90 px-3 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-200/90 transition shadow-2xs"
      onClick={openManager}
      title="Kişisel Kısayollarım (Ctrl+Shift+K)"
      type="button"
    >
      <Sparkles className="h-3.5 w-3.5 text-[#0047FF]" />
      <span>Kısayollar</span>
      {shortcuts.length > 0 ? (
        <span className="rounded-md bg-[#0047FF] px-1.5 py-0.5 text-[10px] text-white">
          {shortcuts.length}
        </span>
      ) : null}
    </button>
  );
}

/** Mobile & tablet horizontal quick-launch bar rendered inside AppShell. */
export function CustomShortcutsMobileStrip() {
  const pathname = usePathname();
  const ctx = useOptionalUserShortcuts();
  if (!ctx) return null;
  const { shortcuts, openManager } = ctx;

  return (
    <section
      aria-label="Kişisel Kısayollar"
      className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden"
      data-testid="custom-shortcuts-mobile-strip"
    >
      {shortcuts.map((item) => {
        const style = SHORTCUT_COLOR_STYLES[item.color] ?? SHORTCUT_COLOR_STYLES.crystal;
        const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));

        return (
          <Link
            className={`tap-scale inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-black transition ${
              isActive ? "border-[#0047FF] bg-[#0047FF] text-white shadow-xs" : style.pillBorder
            }`}
            href={item.href}
            key={item.id}
            onClick={() => triggerShortcutHaptic()}
          >
            <ShortcutIcon className="size-3.5 shrink-0" name={item.icon} />
            <span className="max-w-[110px] truncate">{item.label}</span>
          </Link>
        );
      })}

      <button
        aria-label={shortcuts.length > 0 ? "Kısayolları düzenle" : "Kendi kısayolunu ekle"}
        className="tap-scale inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white/95 px-2.5 py-1.5 text-xs font-black text-slate-700 hover:border-[#0047FF] hover:text-[#0047FF] transition"
        onClick={openManager}
        type="button"
      >
        {shortcuts.length > 0 ? (
          <>
            <Pencil className="size-3" />
            <span>Düzenle</span>
          </>
        ) : (
          <>
            <Plus className="size-3.5 text-[#0047FF]" />
            <span>Kısayol Ekle</span>
          </>
        )}
      </button>
    </section>
  );
}
