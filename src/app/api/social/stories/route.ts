import { NextResponse } from "next/server";
import { z } from "zod";

import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { extractErrorMessage } from "@/lib/domain/api-errors";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createStory, createStorySchema, getActiveStories } from "@/lib/domain/social";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const stories = await getActiveStories(supabase);
    return NextResponse.json({ data: stories });
  } catch (error) {
    const message = extractErrorMessage(error, "Stories could not be loaded.");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isAdmin = await tryIsCurrentUserPlatformAdmin(supabase);
    if (!isAdmin && (profile.role !== "teacher" || !profile.is_verified)) {
      return NextResponse.json({ error: "Only verified teachers can create stories." }, { status: 403 });
    }

    if (!isAdmin) {
      const rateLimit = await checkRateLimitAsync(`social-story:${profile.id}`, 10, 60_000);
      if (!rateLimit.allowed) {
        return NextResponse.json(
          { error: "Çok sık hikaye paylaştın. Lütfen biraz bekle.", code: "RATE_LIMITED" },
          { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
        );
      }
    }

    const body = createStorySchema.parse(await request.json());
    const story = await createStory(supabase, {
      areaId: body.areaId,
      authorId: profile.id,
      caption: body.caption,
      mediaUrl: body.mediaUrl ?? undefined,
      subscribersOnly: body.subscribersOnly,
    });

    return NextResponse.json({ data: story }, { status: 201 });
  } catch (error) {
    const message = error instanceof z.ZodError
      ? "Choose an assigned area, keep the story caption under 500 characters, and use a valid media URL."
      : extractErrorMessage(error, "Story could not be created.");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
