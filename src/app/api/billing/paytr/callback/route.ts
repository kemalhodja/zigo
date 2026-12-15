import { NextResponse } from "next/server";

import { activateZigoPlusFromPaytr } from "@/lib/domain/billing";
import { getPaytrConfig, verifyPaytrCallbackHash } from "@/lib/domain/paytr";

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
