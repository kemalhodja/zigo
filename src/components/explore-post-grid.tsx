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
      <section className="-mx-4 sm:mx-0 grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-4 gap-[2px] bg-white sm:rounded-2xl sm:overflow-hidden">
        {tiles.map((tile, index) => (
          <Link
            className="tap-scale group relative block overflow-hidden text-xs font-black text-white aspect-square bg-slate-100"
            href={tile.href ?? (index % 2 === 0 ? "/micro" : "/profile")}
            key={tile.id}
          >
            <SocialMediaFrame
              alt={tile.title}
              className="h-full media-polish"
              gradient={tile.color}
              mediaType={tile.mediaType}
              mediaUrl={tile.mediaUrl}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="sr-only">
                  {tile.mediaType === "video" ? "reel" : index % 3 === 0 ? "post" : "match"}
                </span>
                {tile.mediaType === "video" ? (
                  <span className="flex size-7 items-center justify-center rounded-lg bg-black/35 backdrop-blur transition group-hover:scale-105">
                    <svg aria-hidden="true" className="ml-0.5 size-3" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                ) : null}
              </div>
              <div>
                <span className="grid-tile-caption">{tile.title}</span>
              </div>
            </SocialMediaFrame>
          </Link>
        ))}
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
