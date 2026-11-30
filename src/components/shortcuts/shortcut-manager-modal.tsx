"use client";

import {
  ArrowDown,
  ArrowUp,
  Check,
  Crown,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  SHORTCUT_COLOR_STYLES,
  SHORTCUT_ICON_LABELS,
  ShortcutIcon,
  triggerShortcutHaptic,
} from "@/components/shortcuts/shortcut-icon";
import { useUserShortcuts } from "@/components/shortcuts/user-shortcuts-provider";
import {
  type CustomShortcut,
  MAX_CUSTOM_SHORTCUTS,
  sanitizeShortcutLabel,
  SHORTCUT_COLOR_KEYS,
  SHORTCUT_ICON_KEYS,
  type ShortcutColorKey,
  type ShortcutIconKey,
} from "@/lib/domain/user-shortcuts";

export function ShortcutManagerModal() {
  const {
    shortcuts,
    catalog,
    currentPageSuggestion,
    isManagerOpen,
    isSaving,
    canUndo,
    statusNote,
    closeManager,
    addShortcut,
    updateShortcut,
    removeShortcut,
    moveShortcut,
    clearShortcuts,
    applyStarterPack,
    undoLastChange,
  } = useUserShortcuts();

  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftIcon, setDraftIcon] = useState<ShortcutIconKey>("sparkles");
  const [draftColor, setDraftColor] = useState<ShortcutColorKey>("crystal");

  const [pinLabel, setPinLabel] = useState("");
  const [pinIcon, setPinIcon] = useState<ShortcutIconKey>("bookmark");
  const [pinColor, setPinColor] = useState<ShortcutColorKey>("crystal");

  useEffect(() => {
    if (!isManagerOpen) return;
    setEditingId(null);
    setSearchQuery("");
    if (currentPageSuggestion) {
      setPinLabel(currentPageSuggestion.label);
      setPinIcon(currentPageSuggestion.icon);
      setPinColor(currentPageSuggestion.color);
    }
  }, [currentPageSuggestion, isManagerOpen]);

  useEffect(() => {
    if (!isManagerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closeManager();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeManager, isManagerOpen]);

  const pinnedHrefs = useMemo(() => new Set(shortcuts.map((item) => item.href)), [shortcuts]);
  const isAtLimit = shortcuts.length >= MAX_CUSTOM_SHORTCUTS;

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q),
    );
  }, [catalog, searchQuery]);

  if (!isManagerOpen) {
    return null;
  }

  function startEditing(item: CustomShortcut) {
    setEditingId(item.id);
    setDraftLabel(item.label);
    setDraftIcon(item.icon);
    setDraftColor(item.color);
  }

  async function saveEditing() {
    if (!editingId) return;
    const clean = sanitizeShortcutLabel(draftLabel);
    if (clean.length < 2) return;
    await updateShortcut(editingId, {
      label: clean,
      icon: draftIcon,
      color: draftColor,
    });
    setEditingId(null);
  }

  async function handlePinCurrentPage() {
    if (!currentPageSuggestion || isAtLimit || pinnedHrefs.has(currentPageSuggestion.href)) {
      return;
    }
    const cleanLabel = sanitizeShortcutLabel(pinLabel) || currentPageSuggestion.label;
    await addShortcut({
      ...currentPageSuggestion,
      label: cleanLabel,
      icon: pinIcon,
      color: pinColor,
    });
  }

  return (
    <div
      aria-labelledby="shortcut-manager-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={closeManager}
      role="dialog"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#0047FF] text-white shadow-xs">
                <Sparkles className="size-4" />
              </span>
              <h2 className="text-base font-black tracking-tight text-night" id="shortcut-manager-title">
                Kişisel Kısayollarım
              </h2>
              <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-black text-[#0047FF]">
                {shortcuts.length} / {MAX_CUSTOM_SHORTCUTS}
              </span>
              {isSaving ? (
                <span className="text-[11px] font-bold text-slate-500">Kaydediliyor…</span>
              ) : null}
            </div>
            <p className="mt-1 text-xs font-semibold text-slate-600">
              En sık kullandığın araç ve konuları sabitle; özel ad ve ikon ver. Masaüstünde Alt+1..6 ile anında aç.
            </p>
          </div>

          <button
            aria-label="Kapat"
            className="tap-scale flex size-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            onClick={closeManager}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Quick Actions: Starter Pack, Undo, Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-black text-slate-800 shadow-2xs hover:bg-slate-100"
                onClick={() => void applyStarterPack()}
                type="button"
              >
                <Sparkles className="size-3.5 text-violet-600" />
                <span>Önerilenleri Yükle</span>
              </button>

              {canUndo ? (
                <button
                  className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs font-black text-amber-950 hover:bg-amber-200"
                  onClick={() => void undoLastChange()}
                  type="button"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Geri Al</span>
                </button>
              ) : null}
            </div>

            {shortcuts.length > 0 ? (
              <button
                className="tap-scale inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                onClick={() => void clearShortcuts()}
                type="button"
              >
                <Trash2 className="size-3.5" />
                <span>Temizle</span>
              </button>
            ) : null}
          </div>

          {statusNote ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
              {statusNote}
            </p>
          ) : null}

          {/* Pin Current Page Card */}
          {currentPageSuggestion && !pinnedHrefs.has(currentPageSuggestion.href) ? (
            <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50/70 via-white to-blue-50/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 text-violet-600" />
                  <span className="text-xs font-black text-slate-900">
                    Açık Sayfayı Kısayol Yap
                  </span>
                  <code className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                    {currentPageSuggestion.href}
                  </code>
                </div>
                {isAtLimit ? (
                  <span className="text-[11px] font-bold text-amber-700">
                    Limit dolu (önce 1 kısayol kaldırın)
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  aria-label="Sayfa kısayolu adı"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#0047FF] focus:outline-none"
                  maxLength={28}
                  onChange={(event) => setPinLabel(event.target.value)}
                  placeholder="Kısayol adı (en fazla 28 karakter)"
                  type="text"
                  value={pinLabel}
                />
                <button
                  className="tap-scale inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-black text-white shadow-xs hover:bg-violet-700 disabled:opacity-50"
                  disabled={isAtLimit || sanitizeShortcutLabel(pinLabel).length < 2}
                  onClick={() => void handlePinCurrentPage()}
                  type="button"
                >
                  <Plus className="size-3.5" />
                  <span>Bu Sayfayı Sabitle</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* My Pinned Shortcuts */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Sabitlenmiş Kısayollar ({shortcuts.length})
            </h3>

            {shortcuts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-5 text-center">
                <p className="text-xs font-black text-slate-800">Henüz kişisel kısayol eklemedin</p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  Aşağıdaki katalogdan tek tıkla ekleyebilir veya yukarıdan önerilen başlangıç setini yükleyebilirsin.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {shortcuts.map((item, index) => {
                  const colorStyle = SHORTCUT_COLOR_STYLES[item.color] ?? SHORTCUT_COLOR_STYLES.crystal;
                  const isEditing = editingId === item.id;

                  return (
                    <div
                      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs"
                      key={item.id}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${colorStyle.iconBg}`}
                          >
                            <ShortcutIcon className="size-4" name={item.icon} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-black text-slate-900">{item.label}</p>
                              <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-black text-slate-500 sm:inline-block">
                                Alt+{index + 1}
                              </span>
                            </div>
                            <p className="truncate text-[11px] font-semibold text-slate-500">{item.href}</p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            aria-label={`${item.label} yukarı taşı`}
                            className="tap-scale rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            disabled={index === 0}
                            onClick={() => void moveShortcut(item.id, "up")}
                            type="button"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            aria-label={`${item.label} aşağı taşı`}
                            className="tap-scale rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                            disabled={index === shortcuts.length - 1}
                            onClick={() => void moveShortcut(item.id, "down")}
                            type="button"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                          <button
                            aria-label={`${item.label} düzenle`}
                            className="tap-scale rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                            onClick={() => (isEditing ? setEditingId(null) : startEditing(item))}
                            type="button"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            aria-label={`${item.label} kaldır`}
                            className="tap-scale rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                            onClick={() => void removeShortcut(item.id)}
                            type="button"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              aria-label="Özel kısayol adı"
                              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 focus:border-[#0047FF] focus:bg-white focus:outline-none"
                              maxLength={28}
                              onChange={(event) => setDraftLabel(event.target.value)}
                              type="text"
                              value={draftLabel}
                            />
                            <button
                              className="tap-scale inline-flex items-center justify-center gap-1 rounded-xl bg-[#0047FF] px-3.5 py-1.5 text-xs font-black text-white disabled:opacity-50"
                              disabled={sanitizeShortcutLabel(draftLabel).length < 2}
                              onClick={() => void saveEditing()}
                              type="button"
                            >
                              <Check className="size-3.5" />
                              <span>Kaydet</span>
                            </button>
                          </div>

                          {/* Color Swatches */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-500 mr-1">Renk:</span>
                            {SHORTCUT_COLOR_KEYS.map((colorKey) => {
                              const swatch = SHORTCUT_COLOR_STYLES[colorKey];
                              const active = draftColor === colorKey;
                              return (
                                <button
                                  aria-label={swatch.label}
                                  className={`tap-scale rounded-lg px-2 py-1 text-[11px] font-black border transition ${
                                    active
                                      ? `${swatch.badgeBg} ring-2 ring-[#0047FF]/30`
                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                  key={colorKey}
                                  onClick={() => setDraftColor(colorKey)}
                                  type="button"
                                >
                                  {swatch.label}
                                </button>
                              );
                            })}
                          </div>

                          {/* Icon Picker */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-500 mr-1">İkon:</span>
                            {SHORTCUT_ICON_KEYS.map((iconKey) => {
                              const active = draftIcon === iconKey;
                              return (
                                <button
                                  aria-label={SHORTCUT_ICON_LABELS[iconKey]}
                                  className={`tap-scale flex size-8 items-center justify-center rounded-lg border transition ${
                                    active
                                      ? "border-[#0047FF] bg-blue-50 text-[#0047FF] ring-2 ring-[#0047FF]/20"
                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                  key={iconKey}
                                  onClick={() => setDraftIcon(iconKey)}
                                  title={SHORTCUT_ICON_LABELS[iconKey]}
                                  type="button"
                                >
                                  <ShortcutIcon className="size-4" name={iconKey} />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Role Tool Catalog */}
          <div className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                Hesabına Özel Araç Kataloğu
              </h3>
              <div className="relative sm:w-56">
                <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  aria-label="Katalogda ara"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#0047FF] focus:bg-white focus:outline-none"
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Araç ara…"
                  type="search"
                  value={searchQuery}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredCatalog.map((item) => {
                const existing = shortcuts.find((entry) => entry.href === item.href);
                const colorStyle = SHORTCUT_COLOR_STYLES[item.color] ?? SHORTCUT_COLOR_STYLES.crystal;
                const disabled = !existing && isAtLimit;

                return (
                  <button
                    className={`tap-scale flex items-center justify-between gap-2.5 rounded-2xl border p-3 text-left transition ${
                      existing
                        ? "border-[#0047FF] bg-blue-50/70 shadow-2xs"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 disabled:opacity-50"
                    }`}
                    disabled={disabled}
                    key={item.id}
                    onClick={() => {
                      triggerShortcutHaptic();
                      if (existing) {
                        void removeShortcut(existing.id);
                      } else {
                        void addShortcut({
                          id: item.id,
                          href: item.href,
                          label: item.label,
                          icon: item.icon,
                          color: item.color,
                          ...(item.requiresPlus ? { requiresPlus: true } : {}),
                        });
                      }
                    }}
                    type="button"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${colorStyle.iconBg}`}
                      >
                        <ShortcutIcon className="size-4" name={item.icon} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-black text-slate-900">{item.label}</span>
                          {item.requiresPlus ? (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-900">
                              <Crown className="size-2.5" />
                              Plus
                            </span>
                          ) : null}
                        </div>
                        <p className="truncate text-[11px] font-medium text-slate-500">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                        existing
                          ? "bg-[#0047FF] text-white"
                          : "border border-slate-200 bg-slate-100 text-slate-700"
                      }`}
                    >
                      {existing ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-5 py-3">
          <span className="text-[11px] font-semibold text-slate-500">
            İstediğin zaman düzenleyebilirsin.
          </span>
          <button
            className="tap-scale rounded-xl bg-night px-4 py-2 text-xs font-black text-white hover:opacity-95"
            onClick={closeManager}
            type="button"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
