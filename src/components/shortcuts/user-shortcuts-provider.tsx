"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { triggerShortcutHaptic } from "@/components/shortcuts/shortcut-icon";
import type { ViewerRole } from "@/lib/domain/role-theme";
import {
  type CustomShortcut,
  getShortcutCatalogForRole,
  getStarterShortcutsForRole,
  MAX_CUSTOM_SHORTCUTS,
  sanitizeCustomShortcuts,
  type ShortcutCatalogItem,
  type ShortcutColorKey,
  type ShortcutIconKey,
  suggestShortcutFromLocation,
} from "@/lib/domain/user-shortcuts";

type UserShortcutsContextValue = {
  shortcuts: CustomShortcut[];
  catalog: ShortcutCatalogItem[];
  starterPack: CustomShortcut[];
  currentPageSuggestion: CustomShortcut | null;
  isManagerOpen: boolean;
  isSaving: boolean;
  canUndo: boolean;
  statusNote: string;
  openManager: () => void;
  closeManager: () => void;
  addShortcut: (item: CustomShortcut) => Promise<void>;
  updateShortcut: (id: string, patch: { label?: string; icon?: ShortcutIconKey; color?: ShortcutColorKey }) => Promise<void>;
  removeShortcut: (id: string) => Promise<void>;
  moveShortcut: (id: string, direction: "up" | "down") => Promise<void>;
  clearShortcuts: () => Promise<void>;
  applyStarterPack: () => Promise<void>;
  undoLastChange: () => Promise<void>;
};

const UserShortcutsContext = createContext<UserShortcutsContextValue | null>(null);

function getStorageKey(userId: string | undefined, viewerRole: ViewerRole): string {
  return `zigo:custom-shortcuts:v1:${userId || viewerRole}`;
}

function getSyncedMarkerKey(userId: string): string {
  return `zigo:custom-shortcuts:synced:${userId}`;
}

function readLocalShortcuts(
  storageKey: string,
  viewerRole: ViewerRole,
  options: { canCreateSocialPost: boolean; isPlatformAdmin: boolean },
): CustomShortcut[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeCustomShortcuts(parsed, viewerRole, options);
  } catch {
    return [];
  }
}

function writeLocalShortcuts(storageKey: string, items: CustomShortcut[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function UserShortcutsProvider({
  children,
  userId,
  viewerRole,
  canCreateSocialPost,
  isPlatformAdmin,
  initialShortcuts = [],
}: {
  children: ReactNode;
  userId?: string;
  viewerRole: ViewerRole;
  canCreateSocialPost: boolean;
  isPlatformAdmin: boolean;
  initialShortcuts?: CustomShortcut[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const roleOptions = useMemo(
    () => ({ canCreateSocialPost, isPlatformAdmin }),
    [canCreateSocialPost, isPlatformAdmin],
  );
  const storageKey = useMemo(() => getStorageKey(userId, viewerRole), [userId, viewerRole]);

  const [shortcuts, setShortcuts] = useState<CustomShortcut[]>(() =>
    sanitizeCustomShortcuts(initialShortcuts, viewerRole, roleOptions),
  );
  const shortcutsRef = useRef<CustomShortcut[]>(shortcuts);
  shortcutsRef.current = shortcuts;
  const [undoStack, setUndoStack] = useState<CustomShortcut[][]>([]);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [currentSearch, setCurrentSearch] = useState("");

  useEffect(() => {
    setCurrentSearch(typeof window !== "undefined" ? window.location.search : "");
  }, [pathname]);

  // Synchronize SSR initial shortcuts & localStorage safely after mount to avoid hydration mismatches
  useEffect(() => {
    const cleanServer = sanitizeCustomShortcuts(initialShortcuts, viewerRole, roleOptions);
    if (cleanServer.length > 0) {
      setShortcuts(cleanServer);
      writeLocalShortcuts(storageKey, cleanServer);
      if (userId) {
        try {
          window.localStorage.setItem(getSyncedMarkerKey(userId), "1");
        } catch {
          // ignore
        }
      }
      return;
    }

    const local = readLocalShortcuts(storageKey, viewerRole, roleOptions);
    if (local.length > 0) {
      setShortcuts(local);
    } else if (!userId) {
      setShortcuts([]);
    }
  }, [initialShortcuts, roleOptions, storageKey, userId, viewerRole]);

  // Global keyboard shortcuts: Alt+1..Alt+6 launches pinned shortcuts; Ctrl+Shift+K opens manager
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isEditingText =
        Boolean(target) &&
        (target?.tagName === "INPUT" ||
          target?.tagName === "TEXTAREA" ||
          target?.tagName === "SELECT" ||
          Boolean(target?.isContentEditable));

      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsManagerOpen((prev) => !prev);
        return;
      }

      if (isEditingText || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < shortcuts.length) {
        const targetShortcut = shortcuts[index];
        if (targetShortcut) {
          event.preventDefault();
          triggerShortcutHaptic();
          router.push(targetShortcut.href);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router, shortcuts]);

  const persistShortcuts = useCallback(
    async (nextItems: CustomShortcut[], note?: string) => {
      const sanitized = sanitizeCustomShortcuts(nextItems, viewerRole, roleOptions);
      writeLocalShortcuts(storageKey, sanitized);
      if (note) setStatusNote(note);

      if (!userId) {
        return;
      }

      setIsSaving(true);
      try {
        const res = await fetch("/api/profile/shortcuts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: sanitized }),
        });
        const json = (await res.json().catch(() => null)) as {
          data?: { items?: CustomShortcut[] };
          error?: string;
        } | null;

        if (!res.ok) {
          setStatusNote(json?.error || "Kısayol yerel olarak kaydedildi.");
          return;
        }

        if (json?.data?.items) {
          const serverSynced = sanitizeCustomShortcuts(json.data.items, viewerRole, roleOptions);
          setShortcuts(serverSynced);
          writeLocalShortcuts(storageKey, serverSynced);
        }
      } catch {
        setStatusNote("Bağlantı yok — kısayollar cihazda saklandı.");
      } finally {
        setIsSaving(false);
      }
    },
    [roleOptions, storageKey, userId, viewerRole],
  );

  const commitChange = useCallback(
    async (updater: (current: CustomShortcut[]) => CustomShortcut[], note: string) => {
      const previousList = shortcutsRef.current;
      const nextList = sanitizeCustomShortcuts(updater(previousList), viewerRole, roleOptions);
      shortcutsRef.current = nextList;
      setShortcuts(nextList);
      setUndoStack((stack) => [...stack.slice(-9), previousList]);
      triggerShortcutHaptic();
      await persistShortcuts(nextList, note);
    },
    [persistShortcuts, roleOptions, viewerRole],
  );

  const addShortcut = useCallback(
    async (item: CustomShortcut) => {
      await commitChange((current) => {
        if (current.some((entry) => entry.href === item.href)) {
          return current;
        }
        if (current.length >= MAX_CUSTOM_SHORTCUTS) {
          return current;
        }
        return [...current, item];
      }, `"${item.label}" kısayollara eklendi.`);
    },
    [commitChange],
  );

  const updateShortcut = useCallback(
    async (
      id: string,
      patch: { label?: string; icon?: ShortcutIconKey; color?: ShortcutColorKey },
    ) => {
      await commitChange(
        (current) =>
          current.map((entry) =>
            entry.id === id
              ? {
                  ...entry,
                  ...(patch.label !== undefined ? { label: patch.label } : {}),
                  ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
                  ...(patch.color !== undefined ? { color: patch.color } : {}),
                }
              : entry,
          ),
        "Kısayol güncellendi.",
      );
    },
    [commitChange],
  );

  const removeShortcut = useCallback(
    async (id: string) => {
      await commitChange(
        (current) => current.filter((entry) => entry.id !== id),
        "Kısayol kaldırıldı.",
      );
    },
    [commitChange],
  );

  const moveShortcut = useCallback(
    async (id: string, direction: "up" | "down") => {
      await commitChange((current) => {
        const index = current.findIndex((entry) => entry.id === id);
        if (index === -1) return current;
        const swapIndex = direction === "up" ? index - 1 : index + 1;
        if (swapIndex < 0 || swapIndex >= current.length) return current;
        const copy = [...current];
        const [item] = copy.splice(index, 1);
        copy.splice(swapIndex, 0, item);
        return copy;
      }, "Sıralama güncellendi.");
    },
    [commitChange],
  );

  const clearShortcuts = useCallback(async () => {
    await commitChange(() => [], "Tüm kısayollar temizlendi.");
  }, [commitChange]);

  const applyStarterPack = useCallback(async () => {
    const starter = getStarterShortcutsForRole(viewerRole, roleOptions);
    await commitChange(() => starter, "Rolünüze uygun önerilen kısayollar yüklendi.");
  }, [commitChange, roleOptions, viewerRole]);

  const undoLastChange = useCallback(async () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1] ?? [];
    setUndoStack((stack) => stack.slice(0, -1));
    const clean = sanitizeCustomShortcuts(previous, viewerRole, roleOptions);
    setShortcuts(clean);
    triggerShortcutHaptic();
    await persistShortcuts(clean, "Son değişiklik geri alındı.");
  }, [persistShortcuts, roleOptions, undoStack, viewerRole]);

  const catalog = useMemo(
    () => getShortcutCatalogForRole(viewerRole, roleOptions),
    [roleOptions, viewerRole],
  );

  const starterPack = useMemo(
    () => getStarterShortcutsForRole(viewerRole, roleOptions),
    [roleOptions, viewerRole],
  );

  const currentPageSuggestion = useMemo(
    () => suggestShortcutFromLocation(pathname, currentSearch, viewerRole, roleOptions),
    [currentSearch, pathname, roleOptions, viewerRole],
  );

  const value = useMemo<UserShortcutsContextValue>(
    () => ({
      shortcuts,
      catalog,
      starterPack,
      currentPageSuggestion,
      isManagerOpen,
      isSaving,
      canUndo: undoStack.length > 0,
      statusNote,
      openManager: () => {
        triggerShortcutHaptic();
        setStatusNote("");
        setIsManagerOpen(true);
      },
      closeManager: () => setIsManagerOpen(false),
      addShortcut,
      updateShortcut,
      removeShortcut,
      moveShortcut,
      clearShortcuts,
      applyStarterPack,
      undoLastChange,
    }),
    [
      addShortcut,
      applyStarterPack,
      catalog,
      clearShortcuts,
      currentPageSuggestion,
      isManagerOpen,
      isSaving,
      moveShortcut,
      removeShortcut,
      shortcuts,
      starterPack,
      statusNote,
      undoLastChange,
      undoStack.length,
      updateShortcut,
    ],
  );

  return (
    <UserShortcutsContext.Provider value={value}>{children}</UserShortcutsContext.Provider>
  );
}

export function useOptionalUserShortcuts(): UserShortcutsContextValue | null {
  return useContext(UserShortcutsContext);
}

export function useUserShortcuts(): UserShortcutsContextValue {
  const ctx = useContext(UserShortcutsContext);
  if (!ctx) {
    throw new Error("useUserShortcuts must be used within UserShortcutsProvider");
  }
  return ctx;
}
