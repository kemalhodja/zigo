import { createClient } from "@supabase/supabase-js";

const BASE = process.env.ZIGO_PROD_URL?.trim() || "https://www.zigo.com.tr";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ROLE_CASES = [
  { label: "student", dbRole: "student", orgType: null, planId: "zigo-plus-student-yearly" },
  { label: "parent", dbRole: "parent", orgType: null, planId: "zigo-plus-student-yearly" },
  { label: "teacher", dbRole: "teacher", orgType: null, planId: "zigo-plus-teachers-yearly" },
  { label: "education_institution", dbRole: "teacher", orgType: "egitim_kurumu", planId: "zigo-plus-educational-institutions-yearly" },
  { label: "education_platform", dbRole: "teacher", orgType: "egitim_platformu", planId: "zigo-plus-platform-yearly" },
  { label: "publisher", dbRole: "teacher", orgType: "yayinevi", planId: "zigo-plus-publisher-yearly" },
];

function getCookieHeader(setCookie) {
  if (!setCookie) return "";
  const parts = Array.isArray(setCookie) ? setCookie : [setCookie];
  return parts.map((item) => item.split(";")[0]).join("; ");
}

async function getStatus(cookies) {
  const res = await fetch(`${BASE}/api/subscriptions/status`, {
    headers: { Cookie: cookies },
    cache: "no-store",
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function testRole(rc) {
  const email = `gp-e2e-${rc.label}-${Date.now()}@test.zigo.app`;
  const password = "ZigoRoleTest2026!Secure";
  let userId = null;
  const failures = [];

  const check = (cond, label, detail) => {
    if (cond) {
      console.log(`  ✅ ${label}`);
    } else {
      console.error(`  ❌ ${label} — ${detail}`);
      failures.push(`${label}: ${detail}`);
    }
  };

  console.log(`\n▶ Hesap Türü: ${rc.label} (dbRole=${rc.dbRole}, orgType=${rc.orgType ?? "null"}, plan=${rc.planId})`);

  try {
    const { data: created, error: cErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `GP Test ${rc.label}`, role: rc.dbRole },
    });
    if (cErr || !created?.user) throw new Error(`createUser: ${cErr?.message}`);
    userId = created.user.id;

    // Wait briefly or ensure public.users row exists with exact role + organization_type
    const { data: existingProfile } = await admin
      .from("users")
      .select("id")
      .eq("id", userId)
      .maybeSingle();

    if (!existingProfile) {
      const { error: iErr } = await admin.from("users").insert({
        id: userId,
        email,
        full_name: `GP Test ${rc.label}`,
        role: rc.dbRole,
        organization_type: rc.orgType,
        is_premium: false,
        created_at: new Date().toISOString(),
      });
      if (iErr) throw new Error(`users insert: ${iErr.message}`);
    } else {
      const { error: uErr } = await admin
        .from("users")
        .update({ role: rc.dbRole, organization_type: rc.orgType })
        .eq("id", userId);
      if (uErr) throw new Error(`users role update: ${uErr.message}`);
    }

    // Live Sign-In
    const signInRes = await fetch(`${BASE}/api/auth/sign-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const cookies = getCookieHeader(
      signInRes.headers.getSetCookie?.() ?? signInRes.headers.get("set-cookie"),
    );
    check(signInRes.status === 200 && Boolean(cookies), "Giriş (sign-in)", `HTTP ${signInRes.status}`);

    // Step A: 30-day free trial
    const sTrial = await getStatus(cookies);
    check(
      sTrial.status === 200 &&
        sTrial.body.isSubscriber === true &&
        sTrial.body.isTrial === true &&
        sTrial.body.trialDaysRemaining >= 29 &&
        sTrial.body.role === rc.dbRole &&
        sTrial.body.provider === null,
      "30 günlük ücretsiz deneme",
      JSON.stringify(sTrial.body),
    );

    // Step B: Expired trial -> Free
    const past35d = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString();
    await admin
      .from("users")
      .update({ created_at: past35d, is_premium: false, ad_free_until: null })
      .eq("id", userId);
    await admin
      .from("user_subscriptions")
      .update({ tier: "free", current_period_end: past35d, trial_ends_at: past35d })
      .eq("user_id", userId);

    const sExpired = await getStatus(cookies);
    check(
      sExpired.status === 200 &&
        sExpired.body.isSubscriber === false &&
        sExpired.body.isTrial === false &&
        sExpired.body.tier === "free",
      "Deneme bitince Free durumu",
      JSON.stringify(sExpired.body),
    );

    // Step C: Google Play Yearly activation
    const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    const token = `gp-e2e-${rc.label}-${Date.now()}`;

    const { error: gpErr } = await admin.from("google_play_purchases").insert({
      user_id: userId,
      plan_id: rc.planId,
      product_id: "zigo_plus",
      purchase_token: token,
      order_id: `GPA.${rc.label.toUpperCase()}.${Date.now()}`,
      package_name: "com.zigo.education",
      expiry_time: nextYear,
      verified_at: new Date().toISOString(),
    });
    if (gpErr) throw new Error(`gp insert: ${gpErr.message}`);

    await admin.from("user_subscriptions").upsert(
      {
        user_id: userId,
        tier: "zigo_plus",
        current_period_end: nextYear,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    await admin
      .from("users")
      .update({ is_premium: true, ad_free_until: nextYear })
      .eq("id", userId);

    const sPaid = await getStatus(cookies);
    check(
      sPaid.status === 200 &&
        sPaid.body.isSubscriber === true &&
        sPaid.body.isTrial === false &&
        sPaid.body.tier === "zigo_plus" &&
        sPaid.body.provider === "google_play" &&
        Boolean(sPaid.body.periodEnd),
      "Google Play abonelik aktivasyonu",
      JSON.stringify(sPaid.body),
    );

    // Step D: Expiration / cancellation -> Free
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    await admin
      .from("google_play_purchases")
      .update({ expiry_time: oneHourAgo })
      .eq("user_id", userId);
    await admin
      .from("user_subscriptions")
      .update({ tier: "free", current_period_end: oneHourAgo })
      .eq("user_id", userId);
    await admin
      .from("users")
      .update({ is_premium: false, ad_free_until: oneHourAgo })
      .eq("id", userId);

    const sAfterCancel = await getStatus(cookies);
    check(
      sAfterCancel.status === 200 &&
        sAfterCancel.body.isSubscriber === false &&
        sAfterCancel.body.isTrial === false &&
        sAfterCancel.body.tier === "free",
      "Abonelik bitince Free dönüşü",
      JSON.stringify(sAfterCancel.body),
    );
  } finally {
    if (userId) {
      await admin.from("google_play_purchases").delete().eq("user_id", userId);
      await admin.from("user_subscriptions").delete().eq("user_id", userId);
      await admin.from("users").delete().eq("id", userId);
      await admin.auth.admin.deleteUser(userId);
    }
  }

  return failures;
}

async function main() {
  console.log(`=== Zigo Tüm 6 Hesap Türü Google Play Abonelik Senaryosu (${BASE}) ===`);
  const allFailures = [];
  for (const rc of ROLE_CASES) {
    const f = await testRole(rc);
    if (f.length > 0) allFailures.push({ role: rc.role, failures: f });
  }

  console.log("\n=== GENEL ÖZET ===");
  if (allFailures.length === 0) {
    console.log("🎉 6/6 hesap türü (30/30 kontrol) BAŞARILI!");
  } else {
    console.error(`❌ ${allFailures.length} rolde hata bulundu:`, JSON.stringify(allFailures, null, 2));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("E2E ERROR:", err);
  process.exit(1);
});
