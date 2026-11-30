import { NextResponse } from "next/server";
import { z } from "zod";

import { isCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { respondWithDomainError } from "@/lib/domain/api-errors";
import { assertModeratedOptionalText } from "@/lib/domain/moderation";
import { getCurrentProfile } from "@/lib/domain/profiles";
import type { ViewerRole } from "@/lib/domain/role-theme";
import {
  isAllowedShortcutPath,
  parseShortcutPreferences,
  sanitizeCustomShortcuts,
  serializeShortcutPreferences,
  updateShortcutsSchema,
} from "@/lib/domain/user-shortcuts";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

function isMissingShortcutSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: string; message?: string };
  const code = record.code ?? "";
  const message = (record.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST204" ||
    message.includes("update_user_shortcut_preferences") ||
    message.includes("shortcut_preferences")
  );
}

export async function GET() {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const isPlatformAdmin = await isCurrentUserPlatformAdmin(supabase);
    const viewerRole = profile.role as ViewerRole;
    const rawPreferences = (profile as { shortcut_preferences?: unknown }).shortcut_preferences;
    const items = parseShortcutPreferences(rawPreferences, viewerRole, { isPlatformAdmin });

    return NextResponse.json({ data: { items } });
  } catch (error) {
    return respondWithDomainError(error, "Kısayollar yüklenemedi.");
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`shortcuts:${profile.id}`, 60, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok hızlı kısayol değişikliği yaptınız. Lütfen biraz bekleyin." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    const body = updateShortcutsSchema.parse(await request.json());
    const isPlatformAdmin = await isCurrentUserPlatformAdmin(supabase);
    const viewerRole = profile.role as ViewerRole;

    for (const item of body.items) {
      assertModeratedOptionalText(item.label);
      if (!isAllowedShortcutPath(item.href, viewerRole, { isPlatformAdmin })) {
        return NextResponse.json(
          { error: "Seçilen kısayol adresi hesabınızla uyumlu değil." },
          { status: 403 },
        );
      }
    }

    const sanitizedItems = sanitizeCustomShortcuts(body.items, viewerRole, { isPlatformAdmin });
    const payload = serializeShortcutPreferences(sanitizedItems);

    const { error } = await supabase.rpc("update_user_shortcut_preferences", {
      next_preferences: payload as unknown as Json,
    });

    if (error) {
      if (isMissingShortcutSchemaError(error)) {
        return NextResponse.json({
          data: { items: sanitizedItems },
          storage: "local_only",
        });
      }
      throw error;
    }

    return NextResponse.json({
      data: { items: sanitizedItems },
      storage: "synced",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Geçersiz kısayol listesi." },
        { status: 400 },
      );
    }

    return respondWithDomainError(error, "Kısayollar kaydedilemedi.");
  }
}
