"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { SocialMediaFrame } from "@/components/social-media-frame";

export type ExploreTile = {
  id: string;
  title: string;
  span: string;
  color: string;
  href: string;
  mediaUrl: string | null;
  mediaType: string;
};

type ExplorePostGridProps = {
  initialTiles: ExploreTile[];
  initialHasMore: boolean;
  query: string;
  activeFormat: string;
  emptyTitle: string;
  emptyDesc: string;
};

const EXPLORE_NOTE_STYLES = [
  { bg: "bg-gradient-to-br from-sky-50 to-indigo-100/90", badge: "bg-sky-600 text-white", label: "Ders Notu" },
  { bg: "bg-gradient-to-br from-emerald-50 to-teal-100/90", badge: "bg-emerald-600 text-white", label: "Özet" },
  { bg: "bg-gradient-to-br from-amber-50 to-orange-100/90", badge: "bg-amber-500 text-white", label: "İpucu" },
  { bg: "bg-gradient-to-br from-violet-50 to-fuchsia-100/90", badge: "bg-violet-600 text-white", label: "Altın Kural" },
] as const;

function hashTileId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function ExplorePostGrid({
  initialTiles,
  initialHasMore,
  query,
  activeFormat,
  emptyTitle,
  emptyDesc,
}: ExplorePostGridProps) {
  const [tiles, setTiles] = useState<ExploreTile[]>(initialTiles);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTiles(initialTiles);
    setHasMore(initialHasMore);
    setLoadError(false);
  }, [initialTiles, initialHasMore, query, activeFormat]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams({
        offset: String(tiles.length),
        limit: "30",
        format: activeFormat,
      });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      const res = await fetch(`/api/explore?${params.toString()}`);
      if (!res.ok) {
        setLoadError(true);
        return;
      }
      const json = (await res.json()) as {
        tiles?: ExploreTile[];
        hasMore?: boolean;
      };
      const incoming = json.tiles ?? [];
      setTiles((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const merged = [...prev];
        for (const item of incoming) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
      setHasMore(Boolean(json.hasMore) && incoming.length > 0);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, tiles.length, activeFormat, query]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loadError) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "400px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadError, loadMore]);

  if (tiles.length === 0) {
    return (
      <section className="-mx-4 sm:mx-0 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-4 gap-[2px] bg-white sm:rounded-2xl sm:overflow-hidden">
        <div className="col-span-3 sm:col-span-4 lg:col-span-4 px-6 py-14 text-center">
          <span className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-slate-100 shadow-lg shadow-slate-100">
            <svg aria-hidden="true" className="size-9 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
          </span>
          <h2 className="mt-5 text-xl font-black text-night">{emptyTitle}</h2>
          <p className="mx-auto mt-2 max-w-72 text-sm font-semibold leading-6 text-slate-400">{emptyDesc}</p>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="-mx-4 sm:mx-0 grid grid-cols-2 sm:grid-cols-4 grid-flow-dense gap-1.5 sm:gap-2.5 bg-transparent">
        {tiles.map((tile, index) => {
          const h = hashTileId(tile.id);
          const isFeatured = index % 9 === 0;
          const isWide = !isFeatured && index % 7 === 2;
          const isTypographicCard = tile.mediaType !== "video" && tile.mediaType !== "carousel" && h % 3 === 0;
          const noteStyle = EXPLORE_NOTE_STYLES[h % EXPLORE_NOTE_STYLES.length];

          const spanClass = isFeatured
            ? "col-span-2 row-span-2 aspect-square"
            : isWide
              ? "col-span-2 aspect-[2/1]"
              : "col-span-1 aspect-square";

          if (isTypographicCard) {
            return (
              <Link
                className={`tap-scale group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/60 p-3.5 sm:p-5 ${spanClass} ${noteStyle.bg} transition-all hover:shadow-md`}
                href={tile.href ?? (index % 2 === 0 ? "/micro" : "/profile")}
                key={tile.id}
              >
                <span className={`self-start rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-xs ${noteStyle.badge}`}>
                  {noteStyle.label}
                </span>
                <p className={`${isFeatured ? "text-base sm:text-lg" : "text-xs sm:text-sm"} font-extrabold leading-snug text-slate-900 line-clamp-4`}>
                  {tile.title}
                </p>
              </Link>
            );
          }

          return (
            <Link
              className={`tap-scale group relative block overflow-hidden rounded-2xl border border-slate-200/60 text-xs font-black text-white bg-slate-50 ${spanClass} transition-all hover:shadow-md`}
              href={tile.href ?? (index % 2 === 0 ? "/micro" : "/profile")}
              key={tile.id}
            >
              <SocialMediaFrame
                alt={tile.title}
                className="h-full media-polish"
                gradient={tile.color}
                mediaType={tile.mediaType}
                mediaUrl={tile.mediaUrl}
                objectFit="cover"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="sr-only">{tile.title}</span>
                </div>
              </SocialMediaFrame>
              {tile.mediaType === "carousel" && (
                <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-800 shadow-xs">
                  Slayt
                </span>
              )}
              {isFeatured && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 pt-10">
                  <p className="text-sm sm:text-base font-black leading-snug text-white line-clamp-2">
                    {tile.title}
                  </p>
                </div>
              )}
            </Link>
          );
        })}
      </section>

      {hasMore ? (
        <div ref={sentinelRef} className="flex flex-col items-center gap-2 py-4">
          {loadError ? (
            <p className="text-xs font-bold text-rose-600">
              İçerikler yüklenirken bağlantı kesildi.
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loading}
            className="tap-scale rounded-2xl border border-slate-200 bg-white px-6 py-2.5 text-xs font-black text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            {loading ? "Yükleniyor..." : loadError ? "Yeniden Dene" : "Daha Fazla Göster"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
