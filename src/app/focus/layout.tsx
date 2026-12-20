import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { hasSupabaseEnv } from "@/lib/config";
import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function FocusLayout({ children }: { children: ReactNode }) {
  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      redirect("/auth?next=/focus");
    }

    const isAdmin = await tryIsCurrentUserPlatformAdmin(supabase);
    if (!isAdmin && profile.role !== "student") {
      if (profile.role === "parent") redirect("/parent");
      if (
        profile.role === "teacher" ||
        profile.role === "education_institution" ||
        profile.role === "education_platform" ||
        profile.role === "publisher"
      ) {
        redirect("/teacher");
      }
      redirect("/");
    }
  }

  return children;
}
