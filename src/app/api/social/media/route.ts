import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const pathSchema = z.string().trim().min(3).max(500).refine(
  (value) => !value.includes("..") && !value.startsWith("/") && !value.includes("\\"),
  "Invalid media path",
);

/** Redirect an authorized media request to a short-lived signed URL (or public fallback). */
export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  const parsed = pathSchema.safeParse(path);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  }

  const admin = createAdminClient();
  if (admin) {
    try {
      const { data: uploadRow } = await (admin.from("media_uploads") as unknown as {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            maybeSingle: () => Promise<{ data: { post_id?: string | null; owner_id?: string | null } | null }>;
          };
        };
      })
        .select("post_id, owner_id")
        .eq("object_path", parsed.data)
        .maybeSingle();

      let isRestricted = false;
      const isUnattachedUpload = Boolean(uploadRow && !uploadRow.post_id);

      if (isUnattachedUpload) {
        isRestricted = true;
        if (!uploadRow?.owner_id) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (user.id !== uploadRow.owner_id) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }

      if (parsed.data.startsWith("board-qa/")) {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
      }

      if (uploadRow?.post_id) {
        const { data: post } = await admin
          .from("social_posts")
          .select("author_id, target_audience, followers_only, author:users!author_id ( role, is_private )")
          .eq("id", uploadRow.post_id)
          .maybeSingle();

        const authorInfo = (post as unknown as {
          author?: { role?: string | null; is_private?: boolean | null } | null;
        })?.author;

        isRestricted =
          Boolean((post as unknown as { followers_only?: boolean | null })?.followers_only) ||
          post?.target_audience === "followers" ||
          authorInfo?.role === "student" ||
          authorInfo?.role === "parent" ||
          Boolean(authorInfo?.is_private);

        if (isRestricted && post?.author_id) {
          const supabase = await createClient();
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
          }
          if (user.id !== post.author_id) {
            const requiresMutual = authorInfo?.role === "student" || authorInfo?.role === "parent";
            const { data: outgoingFollow } = await admin
              .from("follows")
              .select("id")
              .eq("follower_id", user.id)
              .eq("following_id", post.author_id)
              .maybeSingle();
            if (!outgoingFollow) {
              return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            if (requiresMutual) {
              const { data: incomingFollow } = await admin
                .from("follows")
                .select("id")
                .eq("follower_id", post.author_id)
                .eq("following_id", user.id)
                .maybeSingle();
              if (!incomingFollow) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
              }
            }
          }
        }
      }

      const { data: signed } = await admin.storage
        .from("social-media")
        .createSignedUrl(parsed.data, 3600);
      if (signed?.signedUrl) {
        return NextResponse.redirect(signed.signedUrl, {
          status: 302,
          headers: {
            "Cache-Control": "private, max-age=300",
          },
        });
      }
      if (isRestricted || isUnattachedUpload) {
        return NextResponse.json({ error: "Media unavailable" }, { status: 404 });
      }
    } catch {
      return NextResponse.json({ error: "Media unavailable" }, { status: 404 });
    }
  }

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Media service unavailable." }, { status: 503 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  if (!supabaseUrl) {
    return NextResponse.json({ error: "Media service unavailable." }, { status: 503 });
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/social-media/${parsed.data}`;

  return NextResponse.redirect(publicUrl, {
    status: 302,
    headers: {
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
