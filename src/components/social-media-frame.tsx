"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import React, { useRef, useState } from "react";

import { PromoVideoEndCard } from "@/components/promo-video-end-card";
import { SocialMediaScene, type SocialMediaSceneName } from "@/components/social-media-scenes";
import { extractVideoPosterUrl, getMediaPlaybackUrl } from "@/lib/domain/video-delivery";

export type MediaFilterPreset = "normal" | "vivid" | "contrast" | "warm" | "bw";

type SocialMediaFrameProps = {
  mediaUrl?: string | null;
  mediaUrls?: string[] | null;
  mediaType?: string | null;
  gradient?: string;
  className?: string;
  children?: ReactNode;
  controls?: boolean;
  scene?: SocialMediaSceneName;
  alt?: string;
  priority?: boolean;
  fetchPriority?: "high" | "low" | "auto";
  objectFit?: "contain" | "cover" | "fill";
  scale?: number;
  filterPreset?: MediaFilterPreset;
  externalUrl?: string | null;
  canOpenExternalLink?: boolean;
  enableKeyboardNav?: boolean;
};

const filterCssMap: Record<MediaFilterPreset, string> = {
  normal: "none",
  vivid: "saturate(1.4) contrast(1.1)",
  contrast: "contrast(1.25) brightness(1.05)",
  warm: "sepia(0.25) saturate(1.2) contrast(1.05)",
  bw: "grayscale(1)",
};

export function SocialMediaFrame({
  mediaUrl,
  mediaUrls,
  mediaType,
  gradient = "from-crystal via-fuchsia-500 to-rose-400",
  className = "zigo-media",
  children,
  controls = false,
  scene = "math",
  alt = "",
  priority = false,
  fetchPriority = "auto",
  objectFit = "contain",
  scale = 1,
  filterPreset = "normal",
  externalUrl,
  canOpenExternalLink,
  enableKeyboardNav = false,
}: SocialMediaFrameProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [videoReady, setVideoReady] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [showEndCard, setShowEndCard] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasExternalCta = Boolean(externalUrl && externalUrl.trim());

  const rawUrls = mediaUrls && mediaUrls.length > 0 ? mediaUrls : mediaUrl ? [mediaUrl] : [];
  const posterUrl = extractVideoPosterUrl(rawUrls[0]);
  const items = rawUrls
    .map((url) => {
      const isVid =
        url.includes(".mp4") ||
        url.includes(".webm") ||
        url.includes(".mov") ||
        url.includes(".m4v");
      return getMediaPlaybackUrl(url, isVid ? undefined : { width: 720, quality: 80, format: "webp" });
    })
    .filter(Boolean) as string[];
  const isCarousel = items.length > 1;
  const hasMedia = items.length > 0;
  
  // Eğer mediaType belirtilmemişse, URL'den video olduğunu anlamaya çalış.
  const firstUrl = items[0] || "";
  const isVideoUrl =
    firstUrl.includes(".mp4") ||
    firstUrl.includes(".webm") ||
    firstUrl.includes(".mov") ||
    firstUrl.includes(".m4v");
  const isVideo = Boolean(hasMedia && (mediaType === "video" || (!mediaType && isVideoUrl)));

  React.useEffect(() => {
    if (!isVideo || !videoRef.current) return;

    const video = videoRef.current;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
            video.play().then(() => setIsPlaying(true)).catch(() => {});
          } else {
            video.pause();
            setIsPlaying(false);
          }
        }
      },
      {
        threshold: [0.1, 0.2, 0.6],
      }
    );

    observer.observe(video);

    return () => {
      observer.unobserve(video);
    };
  }, [isVideo]);

  const fitClass =
    objectFit === "cover" ? "object-cover" : objectFit === "fill" ? "object-fill" : "object-contain";
  const filterCss = filterCssMap[filterPreset] ?? "none";
  const combinedStyle = {
    transform: scale && scale !== 1 ? `scale(${scale})` : undefined,
    filter: filterCss !== "none" ? filterCss : undefined,
  };

  const goToSlide = React.useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, nextIndex));
      const el = containerRef.current;
      if (el && el.clientWidth > 0) {
        el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
      }
      setCurrentIndex(clamped);
    },
    [items.length],
  );

  React.useEffect(() => {
    if (!enableKeyboardNav || !isCarousel) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goToSlide(currentIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToSlide(currentIndex - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enableKeyboardNav, isCarousel, currentIndex, goToSlide]);

  function handleScroll() {
    if (!containerRef.current) return;
    const { scrollLeft, clientWidth } = containerRef.current;
    if (clientWidth > 0) {
      const idx = Math.round(scrollLeft / clientWidth);
      if (idx !== currentIndex && idx >= 0 && idx < items.length) {
        setCurrentIndex(idx);
      }
    }
  }

  return (
    <div
      className={`relative overflow-hidden ${hasMedia ? "bg-night" : `bg-gradient-to-br ${gradient}`} ${className}`}
    >
      {!hasMedia ? (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(255,255,255,0.2),transparent_15rem)]" />
      ) : null}

      {isCarousel ? (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="no-scrollbar flex size-full snap-x snap-mandatory overflow-x-auto"
        >
          {items.map((url, idx) => (
            <div key={url + idx} className="group relative size-full flex-none snap-center">
              {isVideo ? (
                <>
                  {/* Video loading skeleton */}
                  <div
                    className={`absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-center bg-slate-900 transition-opacity duration-500 ${videoReady ? 'opacity-0' : 'opacity-100'}`}
                  >
                    <div className="relative flex size-16 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/20">
                      <svg className="size-7 translate-x-0.5 text-white/80" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                    <div className="mt-3 h-1.5 w-20 animate-pulse rounded-full bg-white/20" />
                  </div>
                  <video
                    aria-label={alt || `Video ${idx + 1}`}
                    className={`size-full transition-all duration-500 ${fitClass} ${videoReady ? 'opacity-100' : 'opacity-0'}`}
                    controls={controls}
                    loop={!controls}
                    muted={!controls}
                    onLoadedMetadata={() => setVideoReady(true)}
                    onLoadedData={() => setVideoReady(true)}
                    onPlay={() => setVideoReady(true)}
                    onClick={(e) => {
                      e.stopPropagation();
                      const video = e.currentTarget;
                      if (video.paused) {
                        video.play().catch(() => {});
                      } else {
                        video.pause();
                      }
                    }}
                    playsInline
                    preload="metadata"
                    src={url}
                    style={combinedStyle}
                  />
                  <button
                    aria-label="Tam Ekran"
                    className="absolute bottom-3 right-3 flex size-8 items-center justify-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur-md transition-opacity hover:bg-black/70 group-hover:opacity-100"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const v = e.currentTarget.parentElement?.querySelector("video");
                      if (v) {
                        if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
                        else if ("webkitRequestFullscreen" in v) (v as HTMLVideoElement & { webkitRequestFullscreen: () => void }).webkitRequestFullscreen();
                      }
                    }}
                    type="button"
                  >
                    <svg aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                  </button>
                </>
              ) : (
                <Image
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  alt={alt ? `${alt} (${idx + 1}/${items.length})` : "Media"}
                  className={`bg-slate-100 animate-in fade-in duration-700 transition-all ${fitClass}`}
                  priority={priority && idx === 0}
                  fetchPriority={fetchPriority}
                  src={url}
                  unoptimized
                  style={combinedStyle}
                />
              )}
            </div>
          ))}
        </div>
      ) : hasMedia ? (
        isVideo ? (
          <div
            className="group relative flex size-full items-center justify-center cursor-pointer"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const v = videoRef.current;
              if (!v) return;
              if (v.paused) {
                v.play().then(() => setIsPlaying(true)).catch(() => {});
              } else {
                v.pause();
                setIsPlaying(false);
              }
            }}
          >
            {/* Video loading skeleton */}
            <div
              className={`absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-center bg-slate-900 transition-opacity duration-500 ${videoReady ? 'opacity-0' : 'opacity-100'}`}
            >
              <div className="relative flex size-16 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/20">
                <svg className="size-7 translate-x-0.5 text-white/80" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <div className="mt-3 h-1.5 w-20 animate-pulse rounded-full bg-white/20" />
            </div>

            <video
              ref={videoRef}
              aria-label={alt || "Video preview"}
              className={`size-full transition-all duration-300 ${fitClass} ${videoReady ? 'opacity-100' : 'opacity-0'}`}
              controls={controls}
              autoPlay
              loop={!hasExternalCta}
              muted={isMuted}
              playsInline
              poster={posterUrl}
              preload="metadata"
              src={items[0]}
              onLoadedMetadata={() => setVideoReady(true)}
              onPlay={() => {
                setIsPlaying(true);
                setShowEndCard(false);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                if (hasExternalCta) setShowEndCard(true);
              }}
              style={combinedStyle}
            />

            {/* End-card CTA when 30s promo video finishes with an attached full-lesson link */}
            {showEndCard && externalUrl && (
              <PromoVideoEndCard
                externalUrl={externalUrl}
                canOpenLink={canOpenExternalLink}
                onReplay={() => {
                  setShowEndCard(false);
                  const v = videoRef.current;
                  if (v) {
                    v.currentTime = 0;
                    v.play().then(() => setIsPlaying(true)).catch(() => {});
                  }
                }}
              />
            )}

            {/* Play overlay when paused */}
            {!isPlaying && !showEndCard && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/25">
                <div className="flex size-16 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md shadow-xl ring-2 ring-white/30 transition-transform">
                  <svg className="size-8 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>
            )}

            {/* Mute / Unmute Button */}
            <button
              aria-label={isMuted ? "Sesi Aç" : "Sesi Kapat"}
              className="absolute bottom-3 right-3 z-30 flex size-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition-all hover:bg-black/80 hover:scale-110 active:scale-95 shadow-md"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!videoRef.current) return;
                const newMuted = !videoRef.current.muted;
                videoRef.current.muted = newMuted;
                setIsMuted(newMuted);
              }}
              type="button"
            >
              {isMuted ? (
                <svg className="size-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                </svg>
              ) : (
                <svg className="size-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                </svg>
              )}
            </button>
          </div>
        ) : (
          <Image
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            alt={alt || "Media"}
            className={`transition-all duration-200 ${fitClass}`}
            priority={priority}
            fetchPriority={fetchPriority}
            src={items[0]}
            unoptimized
            style={combinedStyle}
          />
        )
      ) : null}

      {!hasMedia ? <SocialMediaScene scene={scene} /> : null}

      {hasMedia ? (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/24 via-transparent to-black/5" />
      ) : null}

      {/* Carousel arrows, dots & badge indicator */}
      {isCarousel ? (
        <>
          {currentIndex > 0 ? (
            <button
              aria-label="Önceki slayt"
              className="absolute left-3 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md shadow-md transition hover:bg-black/75 active:scale-95"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goToSlide(currentIndex - 1);
              }}
              type="button"
            >
              <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          ) : null}
          {currentIndex < items.length - 1 ? (
            <button
              aria-label="Sonraki slayt"
              className="absolute right-3 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md shadow-md transition hover:bg-black/75 active:scale-95"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                goToSlide(currentIndex + 1);
              }}
              type="button"
            >
              <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          ) : null}
          <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-black/55 px-2.5 py-0.5 text-[0.65rem] font-black text-white backdrop-blur">
            {currentIndex + 1}/{items.length}
          </span>
          <div className="pointer-events-auto absolute inset-x-0 bottom-2.5 z-20 flex justify-center gap-1.5">
            {items.map((_, idx) => (
              <button
                aria-label={`${idx + 1}. slayta git`}
                key={idx}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  goToSlide(idx);
                }}
                type="button"
                className={`h-1.5 rounded-full transition-all ${
                  idx === currentIndex ? "w-5 bg-white shadow-sm" : "w-1.5 bg-white/55 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}

      {children ? (
        <div className="zigo-media-overlay pointer-events-none relative z-[1] flex size-full flex-col justify-between p-4 text-white">
          {children}
        </div>
      ) : null}
    </div>
  );
}

