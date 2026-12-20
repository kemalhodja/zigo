import { NextResponse } from "next/server";

import { activateZigoPlusFromPaytr } from "@/lib/domain/billing";
import { getPaytrConfig, verifyPaytrCallbackHash } from "@/lib/domain/paytr";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";

export async function POST(request: Request) {
  const config = getPaytrConfig();
  if (!config) {
    return new NextResponse("PAYTR_NOT_CONFIGURED", { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new NextResponse("INVALID_FORM", { status: 400 });
  }

  const merchantOid = String(formData.get("merchant_oid") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const totalAmount = String(formData.get("total_amount") ?? "").trim();
  const hash = String(formData.get("hash") ?? "").trim();

  const isValid = verifyPaytrCallbackHash({
    merchantOid,
    status,
    totalAmount,
    hash,
    merchantKey: config.merchantKey,
    merchantSalt: config.merchantSalt,
  });

  if (!isValid) {
    return new NextResponse("PAYTR notification failed: bad hash", { status: 400 });
  }

  if (status === "success") {
    try {
      const adminDb = createAdminClient();
      if (adminDb) {
        const { data: order, error: orderFetchErr } = await asUntyped(adminDb)
          .from("paytr_orders")
          .select("merchant_oid, expected_amount_kurus, status")
          .eq("merchant_oid", merchantOid)
          .maybeSingle();

        if (orderFetchErr) {
          console.error("[PAYTR_ORDER_FETCH_ERROR]", orderFetchErr.message);
          return new NextResponse("ORDER_LOOKUP_ERROR", { status: 500 });
        }

        const typedOrder = order as {
          merchant_oid?: string;
          expected_amount_kurus?: number;
          status?: string;
        } | null;

        if (typedOrder) {
          if (typedOrder.status === "paid") {
            return new NextResponse("OK", {
              status: 200,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            });
          }

          const paidAmountKurus = Number(totalAmount);
          if (
            !Number.isFinite(paidAmountKurus) ||
            paidAmountKurus < (typedOrder.expected_amount_kurus ?? Infinity)
          ) {
            console.error("[PAYTR_AMOUNT_MISMATCH]", { merchantOid, totalAmount, expected: typedOrder.expected_amount_kurus });
            return new NextResponse("AMOUNT_MISMATCH", { status: 400 });
          }

          const { data: claimed, error: claimErr } = await asUntyped(adminDb)
            .from("paytr_orders")
            .update({ status: "paid", paid_at: new Date().toISOString() })
            .eq("merchant_oid", merchantOid)
            .eq("status", "pending")
            .select("merchant_oid")
            .maybeSingle();

          if (claimErr) {
            console.error("[PAYTR_ORDER_CLAIM_ERROR]", claimErr.message);
            return new NextResponse("ORDER_CLAIM_ERROR", { status: 500 });
          }
          if (!claimed) {
            // Already claimed by a concurrent retry
            return new NextResponse("OK", {
              status: 200,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            });
          }
        }
      }

      await activateZigoPlusFromPaytr(merchantOid);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Activation failed";
      console.error("[PAYTR_CALLBACK_ACTIVATION_ERROR]", msg);
      return new NextResponse("ACTIVATION_ERROR", { status: 500 });
    }
  }

  // PayTR requires literal "OK" plain-text response to stop retries
  return new NextResponse("OK", {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
