import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { activateSponsorBoost } from "@/lib/domain/sponsor-activation";
import type { SponsorPackageDuration } from "@/lib/domain/sponsored-pricing";
import {
  findPlanById,
  findPlanGroup,
  resolveSubscriptionPeriodEnd,
} from "@/lib/domain/subscription-plans";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  BankTransferRequestStatus,
  Database,
} from "@/lib/supabase/database.types";

export const reviewBankTransferSchema = z.object({
  requestId: z.string().uuid(),
  status: z.enum(["approved", "rejected", "cancelled"]),
  adminNote: z.string().trim().max(500).optional(),
});

export const createBankTransferSchema = z.object({
  planId: z.string().trim().min(3).max(80),
});

export type BankTransferConfig = {
  id: string;
  label: string | null;
  iban: string;
  accountName: string;
  bankName: string | null;
  branchName: string | null;
  accountNumber: string | null;
};

function normalizeIban(value: string) {
  return value.replaceAll(/\s+/g, "").toUpperCase();
}

function readBankAccountFromEnv(slot: 1 | 2): BankTransferConfig | null {
  const env = (key: string) => process.env[key]?.trim() || null;
  const ibanKey = slot === 1 ? "ZIGO_BANK_IBAN" : "ZIGO_BANK_2_IBAN";
  const nameKey = slot === 1 ? "ZIGO_BANK_ACCOUNT_NAME" : "ZIGO_BANK_2_ACCOUNT_NAME";
  const iban = env(ibanKey);
  const accountName = env(nameKey);

  if (!iban || !accountName) return null;

  const labelKey = slot === 1 ? "ZIGO_BANK_LABEL" : "ZIGO_BANK_2_LABEL";
  const bankNameKey = slot === 1 ? "ZIGO_BANK_NAME" : "ZIGO_BANK_2_NAME";
  const branchKey = slot === 1 ? "ZIGO_BANK_BRANCH" : "ZIGO_BANK_2_BRANCH";
  const accountNoKey = slot === 1 ? "ZIGO_BANK_ACCOUNT_NO" : "ZIGO_BANK_2_ACCOUNT_NO";

  return {
    id: `bank-slot-${slot}`,
    iban: normalizeIban(iban),
    accountName,
    label: env(labelKey) || (slot === 1 ? "Ana Hesap" : null),
    bankName: env(bankNameKey) || (slot === 1 ? "Ziraat Bankası" : null),
    branchName: env(branchKey) || null,
    accountNumber: env(accountNoKey) || null,
  };
}

export function getBankTransferAccounts(): BankTransferConfig[] {
  return [readBankAccountFromEnv(1), readBankAccountFromEnv(2)].filter(
    (account): account is BankTransferConfig => account !== null,
  );
}

export function hasBankTransferConfigured() {
  return getBankTransferAccounts().length > 0;
}

export function getBankTransferConfig(): BankTransferConfig | null {
  return getBankTransferAccounts()[0] ?? null;
}

export function resolveBankTransferPlan(planId: string, userCreatedAt?: string | Date | null) {
  if (planId.startsWith("sponsor-") || planId.includes("sponsor")) {
    const days = planId.includes("30") ? 30 : 7;
    const isPlatform = planId.includes("platform");
    const isInstitution = planId.includes("institution");
    const priceTry = isPlatform
      ? (days === 30 ? 8000 : 2500)
      : isInstitution
        ? (days === 30 ? 10000 : 3000)
        : (days === 30 ? 3000 : 1000);
    const label = `${days} Günlük Sponsorlu Reklam Paketi`;

    return {
      group: {
        id: "sponsor",
        title: "Sponsorlu Reklam Paketi",
        description: `${days} günlük afiş ve video sponsorlu reklam gösterimi.`,
      },
      plan: {
        id: planId,
        title: label,
        intervalLabel: `${days} Günlük`,
        priceTry,
        compareAtTry: priceTry,
        interval: days === 30 ? "monthly" : "weekly",
      },
    };
  }

  const group = findPlanGroup(planId, userCreatedAt);
  const plan = findPlanById(planId, userCreatedAt);
  if (!group || !plan) {
    throw new Error("Geçersiz abonelik planı.");
  }
  return { group, plan };
}

export async function createBankTransferRequest(
  supabase: SupabaseClient<Database>,
  planId: string,
  userCreatedAt?: string | Date | null,
) {
  const { plan } = resolveBankTransferPlan(planId, userCreatedAt);

  const { data, error } = await supabase.rpc("create_bank_transfer_request", {
    p_plan_id: planId,
    p_amount_try: plan.priceTry,
  });

  if (error) throw error;
  return data;
}

export async function attachBankTransferReceipt(
  supabase: SupabaseClient<Database>,
  requestId: string,
  receiptStoragePath: string,
) {
  const { data, error } = await supabase.rpc("attach_bank_transfer_receipt", {
    p_request_id: requestId,
    p_receipt_storage_path: receiptStoragePath,
  });

  if (error) throw error;
  return data;
}

export async function reviewBankTransferRequest(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof reviewBankTransferSchema>,
) {
  const parsed = reviewBankTransferSchema.parse(input);
  const reqData = await getBankTransferRequestById(supabase, parsed.requestId);
  const periodEnd =
    parsed.status === "approved"
      ? resolveSubscriptionPeriodEnd(reqData.plan_id)
      : null;

  const { data, error } = await supabase.rpc("review_bank_transfer_request", {
    p_request_id: parsed.requestId,
    p_status: parsed.status as BankTransferRequestStatus,
    p_admin_note: parsed.adminNote ?? undefined,
    p_period_end: periodEnd ?? undefined,
  });

  if (error) throw error;

  // Havale onaylandıysa senkronize et (Abonelik veya Sponsorlu Reklam)
  if (parsed.status === "approved" && reqData.user_id) {
    const db = createAdminClient() ?? supabase;
    const now = new Date();
    const periodEndIso = periodEnd ? new Date(periodEnd).toISOString() : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    if (reqData.plan_id.startsWith("sponsor-") || reqData.plan_id.includes("sponsor")) {
      const days: SponsorPackageDuration = reqData.plan_id.includes("30") ? 30 : 7;
      const { data: userProfile, error: userFetchErr } = await db
        .from("users")
        .select("id, full_name")
        .eq("id", reqData.user_id)
        .single();
      if (userFetchErr || !userProfile) {
        throw new Error(`Sponsor kullanıcı profili bulunamadı: ${userFetchErr?.message ?? reqData.user_id}`);
      }
      await activateSponsorBoost(db, {
        userId: userProfile.id,
        fullName: userProfile.full_name || "Sponsor",
        packageDays: days,
        priceTry: reqData.amount_try,
      });
    } else {
      const { error: usersErr } = await (db.from("users") as unknown as {
        update: (data: Record<string, unknown>) => {
          eq: (col: string, val: string) => Promise<{ error: { message: string } | null }>;
        };
      })
        .update({ is_premium: true, ad_free_until: periodEndIso })
        .eq("id", reqData.user_id);
      if (usersErr) {
        throw new Error(`Havale onayı kullanıcı güncellemesi başarısız: ${usersErr.message}`);
      }

      const { error: subErr } = await (db.from("user_subscriptions") as unknown as {
        upsert: (data: Record<string, unknown>, opts: { onConflict: string }) => Promise<{ error: { message: string } | null }>;
      }).upsert(
        {
          user_id: reqData.user_id,
          tier: "zigo_plus",
          current_period_end: periodEndIso,
          updated_at: now.toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (subErr) {
        throw new Error(`Havale onayı abonelik kaydı başarısız: ${subErr.message}`);
      }
    }
  }

  return data;
}

export async function getBankTransferRequestById(
  supabase: SupabaseClient<Database>,
  requestId: string,
) {
  const { data, error } = await supabase
    .from("bank_transfer_requests")
    .select("*")
    .eq("id", requestId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Havale talebi bulunamadı.");
  return data;
}

export function isBankTransferReadyForReview(
  transfer: { status?: string | null; receipt_storage_path?: string | null } | null | undefined,
): boolean {
  return (
    transfer?.status === "pending" &&
    typeof transfer.receipt_storage_path === "string" &&
    transfer.receipt_storage_path.trim().length > 0
  );
}

export async function getPendingBankTransferQueue(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("bank_transfer_requests")
    .select(
      `
      id, user_id, plan_id, amount_try, status, created_at, reviewed_at, reference_code, receipt_storage_path,
      user:user_id ( id, full_name, email, role, avatar_url, city, school_name, grade_level, organization_type, is_verified, is_premium )
      `,
    )
    .eq("status", "pending")
    .not("receipt_storage_path", "is", null)
    .neq("receipt_storage_path", "")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function getUserBankTransferRequests(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const { data, error } = await supabase
    .from("bank_transfer_requests")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) throw error;
  return data;
}
