import { cookies } from "next/headers";

import {
  DEFAULT_GAME_LIMITS,
  type GameLimitSettings,
  settingsFromParentRow,
} from "@/lib/domain/game-limits";
import { readActiveChildProfileId } from "@/lib/server/active-child-profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type ParentSettingsRow = {
  daily_limit_minutes?: number | null;
  night_ban_enabled?: boolean | null;
  night_ban_start?: string | null;
  night_ban_end?: string | null;
};

/**
 * Öğrenci veya seçili child_profile için parent_game_settings okur; yoksa varsayılan döner.
 * Öğrenci kendi hesabıyla girdiğinde family_student_links üzerinden bağlı velinin ayarını çözer.
 */
export async function resolveStudentGameLimits(studentUserId?: string): Promise<GameLimitSettings> {
  const supabase = await createClient();
  const db = createAdminClient() ?? supabase;
  if (!db) return { ...DEFAULT_GAME_LIMITS };

  const cookieStore = await cookies();
  const childProfileId = readActiveChildProfileId(cookieStore);
  if (childProfileId) {
    const { data } = await (db as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (col: string, val: string) => {
            maybeSingle: () => Promise<{ data: ParentSettingsRow | null }>;
          };
        };
      };
    })
      .from("parent_game_settings")
      .select("daily_limit_minutes, night_ban_enabled, night_ban_start, night_ban_end")
      .eq("child_profile_id", childProfileId)
      .maybeSingle();

    if (data) return settingsFromParentRow(data);
  }

  if (studentUserId) {
    try {
      const { data: link } = await (db as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            eq: (col: string, val: string) => {
              eq: (col2: string, val2: string) => {
                limit: (n: number) => {
                  maybeSingle: () => Promise<{ data: { guardian_id?: string | null } | null }>;
                };
              };
            };
          };
        };
      })
        .from("family_student_links")
        .select("guardian_id")
        .eq("student_id", studentUserId)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();

      if (link?.guardian_id) {
        const { data: settingsRows } = await (db as unknown as {
          from: (t: string) => {
            select: (c: string) => {
              eq: (col: string, val: string) => {
                order: (col2: string, opts: { ascending: boolean }) => {
                  limit: (n: number) => Promise<{ data: ParentSettingsRow[] | null }>;
                };
              };
            };
          };
        })
          .from("parent_game_settings")
          .select("daily_limit_minutes, night_ban_enabled, night_ban_start, night_ban_end")
          .eq("parent_user_id", link.guardian_id)
          .order("daily_limit_minutes", { ascending: true })
          .limit(1);

        if (settingsRows?.[0]) {
          return settingsFromParentRow(settingsRows[0]);
        }
      }
    } catch {
      // Fallback to default game limits if link query fails
    }
  }

  return { ...DEFAULT_GAME_LIMITS };
}
