"use client";

import Link from "next/link";

import { SocialAvatar, VerifiedBadge } from "@/components/social-primitives";
import { parseOrganizationType } from "@/lib/domain/profiles";
import { getRoleAccentLabel, type ViewerRole } from "@/lib/domain/role-theme";
import { useMessages } from "@/lib/i18n/locale-context";

export type SubmitterProfileSummary = {
  avatarUrl?: string | null;
  city?: string | null;
  email?: string | null;
  fullName: string;
  gradeLevel?: string | null;
  isPremium?: boolean | null;
  isVerified?: boolean | null;
  organizationType?: string | null;
  role?: string | null;
  schoolName?: string | null;
  userId: string;
};

/**
 * Displays a compact, clickable profile card for users who submitted bank-transfer receipts,
 * student verification documents, role upgrade requests, or sponsored ads in admin review queues.
 */
export function AdminSubmitterProfileCard({
  avatarUrl,
  city,
  email,
  fullName,
  gradeLevel,
  isPremium,
  isVerified,
  organizationType,
  role,
  schoolName,
  userId,
}: SubmitterProfileSummary) {
  const m = useMessages();
  const displayName = fullName?.trim() || m.ops.common.unknownUser;
  const parsedOrgType = parseOrganizationType(organizationType);
  const roleLabel = role
    ? getRoleAccentLabel(role as ViewerRole, m, { organizationType: parsedOrgType })
    : null;

  return (
    <div
      className="flex flex-col gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
      data-testid={`submitter-profile-card-${userId}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Link
          aria-label={`${displayName} profiline git`}
          className="shrink-0 transition hover:opacity-85"
          href={`/profile/${userId}`}
        >
          <SocialAvatar
            className="size-10 text-xs"
            imageUrl={avatarUrl}
            label={displayName}
            ring={Boolean(isVerified)}
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              className="truncate text-sm font-black text-night underline-offset-2 hover:text-crystal hover:underline"
              data-testid={`submitter-profile-link-${userId}`}
              href={`/profile/${userId}`}
            >
              {displayName}
            </Link>
            {isVerified ? <VerifiedBadge className="size-3.5" /> : null}
            {roleLabel ? (
              <span className="rounded-md bg-white px-2 py-0.5 text-[0.65rem] font-black text-crystal border border-slate-200">
                {roleLabel}
              </span>
            ) : null}
            {isPremium ? (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[0.65rem] font-black text-amber-700 border border-amber-200">
                ★ Zigo Plus
              </span>
            ) : null}
          </div>

          {email ? <p className="truncate text-xs font-bold text-slate-500">{email}</p> : null}

          <div className="flex flex-wrap items-center gap-1.5 text-[0.65rem] font-bold text-slate-500">
            {city ? (
              <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200/80">
                📍 {city}
              </span>
            ) : null}
            {gradeLevel ? (
              <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200/80 text-crystal">
                🎒 {gradeLevel}
              </span>
            ) : null}
            {schoolName ? (
              <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200/80">
                🏫 {schoolName}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <Link
          className="tap-scale rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[0.7rem] font-black text-sky-700 transition hover:bg-sky-100"
          href={`/profile/${userId}`}
        >
          Profili Gör ↗
        </Link>
        <Link
          className="tap-scale rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[0.7rem] font-black text-violet-700 transition hover:bg-violet-100"
          data-testid={`submitter-admin-link-${userId}`}
          href={`/admin/users/${userId}`}
        >
          360° Detay →
        </Link>
      </div>
    </div>
  );
}
