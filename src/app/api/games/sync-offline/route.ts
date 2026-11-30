import { NextResponse } from "next/server";
import { z } from "zod";

import { respondWithDomainError } from "@/lib/domain/api-errors";
import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { getUserSubscription } from "@/lib/domain/subscription";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { looseFrom } from "@/lib/supabase/untyped-tables";

const VALID_GAME_TYPES = new Set([
  "memory_card",
  "block_puzzle",
  "pipe_connect",
  "word_hunt",
  "word_hunt_daily",
  "zihin_avcisi",
  "math_master",
  "jigsaw_drop",
  "taboo",
  "game_2048",
  "sudoku",
]);

const MAX_SCORE = 250_000;
const MAX_LEVEL = 500;
const MAX_QUEUE_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const offlineItemSchema = z.object({
  timestamp: z.number().finite().nonnegative(),
  data: z.record(z.string(), z.unknown()),
});

const syncOfflineSchema = z.object({
  key: z.string().min(1).max(120).optional(),
  _key: z.string().min(1).max(120).optional(),
  items: z.array(offlineItemSchema).max(50),
});

function turkeyDateString(timestampMs: number): string {
  return new Date(timestampMs + 3 * 60 * 60 * 1000).toISOString().split("T")[0];
}

/**
 * Sync offline queued game sessions or actions when client reconnects.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rl = await checkRateLimitAsync(`games-sync-offline:${profile.id}`, 30, 60 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Çok fazla senkronizasyon isteği gönderdiniz." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = syncOfflineSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz çevrimdışı kuyruk verisi." }, { status: 400 });
    }

    const subscription = await getUserSubscription(supabase, profile.id);
    const isAdmin = Boolean(subscription.isAdmin) || (await tryIsCurrentUserPlatformAdmin(supabase));
    const hasPlus = isAdmin || subscription.isPremium;
    const now = Date.now();
    let syncedCount = 0;
    let skippedCount = 0;

    for (const item of parsed.data.items) {
      if (item.timestamp > now + 60_000 || now - item.timestamp > MAX_QUEUE_AGE_MS) {
        skippedCount++;
        continue;
      }

      const data = item.data;
      let handled = false;

      if (typeof data.played_seconds === "number" && Number.isFinite(data.played_seconds) && data.played_seconds > 0) {
        if (!isAdmin && profile.role === "student") {
          const safeSeconds = Math.min(Math.floor(data.played_seconds), 900);
          const { error: rpcErr } = await (supabase as unknown as {
            rpc: (fn: string, args: Record<string, string | number>) => Promise<{ error: { message: string } | null }>;
          }).rpc("increment_game_seconds", {
            p_user_id: profile.id,
            p_date: turkeyDateString(item.timestamp),
            p_seconds: safeSeconds,
          });
          if (!rpcErr) handled = true;
        } else {
          handled = true;
        }
      }

      const rawGameType = typeof data.game_type === "string" ? data.game_type : null;
      const rawScore = typeof data.score === "number" ? Math.floor(data.score) : null;
      if (
        rawGameType &&
        VALID_GAME_TYPES.has(rawGameType) &&
        rawScore !== null &&
        Number.isFinite(rawScore) &&
        rawScore >= 0 &&
        rawScore <= MAX_SCORE
      ) {
        if (!hasPlus) {
          skippedCount++;
          continue;
        }

        const rawLevel = typeof data.level === "number" && Number.isFinite(data.level)
          ? Math.max(0, Math.min(Math.floor(data.level), MAX_LEVEL))
          : 0;

        const { data: existingData } = await looseFrom(supabase, "game_progress")
          .select("high_score, last_level, total_plays")
          .eq("user_id", profile.id)
          .eq("game_type", rawGameType)
          .maybeSingle();

        const existing = existingData as { high_score?: number; last_level?: number; total_plays?: number } | null;
        const newHighScore = Math.max(rawScore, existing?.high_score ?? 0);
        const newLastLevel = Math.max(rawLevel, existing?.last_level ?? 0);
        const newTotalPlays = (existing?.total_plays ?? 0) + 1;

        if (existing) {
          const { error } = await looseFrom(supabase, "game_progress")
            .update({
              high_score: newHighScore,
              last_level: newLastLevel,
              total_plays: newTotalPlays,
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", profile.id)
            .eq("game_type", rawGameType);
          if (!error) handled = true;
        } else {
          const { error } = await looseFrom(supabase, "game_progress")
            .insert({
              user_id: profile.id,
              game_type: rawGameType,
              high_score: newHighScore,
              last_level: newLastLevel,
              total_plays: newTotalPlays,
              updated_at: new Date().toISOString(),
            });
          if (!error) handled = true;
        }
      }

      if (handled) {
        syncedCount++;
      } else {
        skippedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      syncedCount,
      skippedCount,
      message: `${syncedCount} adet çevrimdışı işlem başarıyla senkronize edildi.`,
    });
  } catch (error) {
    return respondWithDomainError(error, "Çevrimdışı veriler senkronize edilemedi.");
  }
}
