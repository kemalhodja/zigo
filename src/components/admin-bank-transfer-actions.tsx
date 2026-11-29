"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminSubmitterProfileCard } from "@/components/admin-submitter-profile-card";
import { findPlanById, formatTryPrice } from "@/lib/domain/subscription-plans";
import { useMessages } from "@/lib/i18n/locale-context";
import type { BankTransferRequestStatus } from "@/lib/supabase/database.types";

type AdminBankTransferRow = {
  id: string;
  user_id?: string;
  plan_id: string;
  amount_try: number;
  reference_code: string;
  status: BankTransferRequestStatus;
  receipt_storage_path: string | null;
  created_at: string;
  user: {
    id?: string;
    full_name: string;
    email: string;
    role: string;
    avatar_url?: string | null;
    city?: string | null;
    school_name?: string | null;
    grade_level?: string | null;
    organization_type?: string | null;
    is_verified?: boolean | null;
    is_premium?: boolean | null;
  } | null;
};

export function AdminBankTransferActions({ request }: { request: AdminBankTransferRow }) {
  const {
    ops: { admin: a, common: c },
  } = useMessages();
  const router = useRouter();
  const [loading, setLoading] = useState<BankTransferRequestStatus | null>(null);
  const [message, setMessage] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const plan = findPlanById(request.plan_id);

  async function review(status: BankTransferRequestStatus) {
    if (loading) return;
    setLoading(status);
    setMessage("");

    try {
      const response = await fetch("/api/admin/bank-transfer/review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: request.id,
          status,
          adminNote: adminNote.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setMessage(payload?.error ?? a.bankTransferReviewFailed);
        setLoading(null);
        return;
      }

      setMessage(status === "approved" ? a.bankTransferApproved : a.bankTransferRejected);
      setAdminNote("");
      router.refresh();
    } catch {
      setMessage(c.connectionFailed);
    } finally {
      setLoading(null);
    }
  }

  async function openReceipt() {
    try {
      const response = await fetch(`/api/admin/bank-transfer/receipt-url?requestId=${request.id}`);
      const payload = (await response.json().catch(() => null)) as { data?: { url?: string }; error?: string } | null;
      if (!response.ok || !payload?.data?.url) {
        setMessage(payload?.error ?? a.bankTransferReceiptFailed);
        return;
      }
      window.open(payload.data.url, "_blank", "noopener,noreferrer");
    } catch {
      setMessage(c.connectionFailed);
    }
  }

  const submitterId = request.user?.id ?? request.user_id;

  return (
    <div className="space-y-3">
      {submitterId ? (
        <AdminSubmitterProfileCard
          avatarUrl={request.user?.avatar_url}
          city={request.user?.city}
          email={request.user?.email}
          fullName={request.user?.full_name ?? c.unknownUser}
          gradeLevel={request.user?.grade_level}
          isPremium={request.user?.is_premium}
          isVerified={request.user?.is_verified}
          organizationType={request.user?.organization_type}
          role={request.user?.role}
          schoolName={request.user?.school_name}
          userId={submitterId}
        />
      ) : null}

      <label className="block">
        <span className="sr-only">{a.bankTransferNoteLabel}</span>
        <input
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[0.7rem] font-semibold text-night placeholder:text-slate-400"
          maxLength={500}
          onChange={(event) => setAdminNote(event.target.value)}
          placeholder={a.bankTransferNotePlaceholder}
          type="text"
          value={adminNote}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-60"
          disabled={Boolean(loading)}
          onClick={() => void review("approved")}
          type="button"
        >
          {loading === "approved" ? "..." : a.bankTransferApprove}
        </button>
        <button
          className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-black text-white disabled:opacity-60"
          disabled={Boolean(loading)}
          onClick={() => void review("rejected")}
          type="button"
        >
          {loading === "rejected" ? "..." : a.bankTransferReject}
        </button>
        {request.receipt_storage_path ? (
          <button
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-black text-night"
            onClick={() => void openReceipt()}
            type="button"
          >
            {a.bankTransferOpenReceipt}
          </button>
        ) : null}
      </div>
      <p className="text-[0.65rem] font-bold text-slate-500">
        <span className={request.plan_id.includes("sponsor") ? "rounded-md bg-amber-100 px-1.5 py-0.5 text-amber-900 font-extrabold" : ""}>
          {request.plan_id.includes("sponsor")
            ? (request.plan_id.includes("30") ? "📢 30 Günlük Sponsorlu Reklam" : "📢 7 Günlük Sponsorlu Reklam")
            : (plan?.intervalLabel ?? request.plan_id)}
        </span>
        {" · "}
        {formatTryPrice(request.amount_try)} · {request.reference_code}
      </p>
      {message ? <p className="rounded-lg bg-slate-50 px-2 py-1 text-[0.65rem] font-bold text-slate-600">{message}</p> : null}
    </div>
  );
}
