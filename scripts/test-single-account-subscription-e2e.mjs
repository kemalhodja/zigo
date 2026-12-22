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

const EMAIL = `sub-e2e-${Date.now()}@test.zigo.app`;
const PASSWORD = "ZigoSubTest2026!Secure";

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

function assert(cond, label, detail) {
  if (cond) {
    console.log(`✅ ${label}${detail ? ` — ${detail}` : ""}`);
    return true;
  }
  console.error(`❌ ${label}${detail ? ` — ${detail}` : ""}`);
  return false;
}

async function main() {
  console.log(`\n=== Zigo Tek Hesap Abonelik Senaryosu (${BASE}) ===`);
  console.log(`Test hesabı: ${EMAIL}\n`);
  let userId = null;
  let passed = 0;
  let failed = 0;

  const check = (cond, label, detail) => {
    if (assert(cond, label, detail)) passed++;
    else failed++;
  };

  try {
    // 1. Create Auth user + confirmed email
    const { data: created, error: cErr } = await admin.auth.admin.createUser({
      email: EMAIL,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "Abonelik Test Öğrenci", role: "student" },
    });
    if (cErr || !created?.user) {
      throw new Error(`Auth createUser failed: ${cErr?.message}`);
    }
    userId = created.user.id;

    // Ensure public.users row exists (some triggers create it automatically)
    const { data: existingProfile } = await admin
      .from("users")
      .select("id")
      .eq("id", userId)
      .maybeSingle();

    if (!existingProfile) {
      const { error: uErr } = await admin.from("users").insert({
        id: userId,
        email: EMAIL,
        full_name: "Abonelik Test Öğrenci",
        role: "student",
        is_premium: false,
        created_at: new Date().toISOString(),
      });
      if (uErr) throw new Error(`public.users insert failed: ${uErr.message}`);
    }

    // 2. Live sign-in via /api/auth/sign-in
    const signInRes = await fetch(`${BASE}/api/auth/sign-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
    });
    const signInBody = await signInRes.json();
    const rawCookies = signInRes.headers.getSetCookie?.() ?? signInRes.headers.get("set-cookie");
    const cookies = getCookieHeader(rawCookies);

    check(
      signInRes.status === 200 && Boolean(cookies),
      "Adım 1: Canlı giriş (/api/auth/sign-in)",
      `HTTP ${signInRes.status} ${signInBody?.error ?? "OK"}`,
    );

    // 3. Verify 30-day free trial status
    const s1 = await getStatus(cookies);
    check(
      s1.status === 200 &&
        s1.body.isSubscriber === true &&
        s1.body.isTrial === true &&
        s1.body.trialDaysRemaining >= 29 &&
        s1.body.role === "student",
      "Adım 2: Yeni hesap 30 günlük ücretsiz deneme",
      JSON.stringify(s1.body),
    );

    // 4. Simulate expired trial (35 days ago)
    const past35d = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString();
    const { error: e1 } = await admin
      .from("users")
      .update({ created_at: past35d, is_premium: false, ad_free_until: null })
      .eq("id", userId);
    if (e1) throw new Error(`Expire trial update failed: ${e1.message}`);
    await admin
      .from("user_subscriptions")
      .update({ tier: "free", current_period_end: past35d, trial_ends_at: past35d })
      .eq("user_id", userId);

    const s2 = await getStatus(cookies);
    check(
      s2.status === 200 &&
        s2.body.isSubscriber === false &&
        s2.body.isTrial === false &&
        s2.body.tier === "free",
      "Adım 3: Deneme süresi dolunca Free durumuna düşme",
      JSON.stringify(s2.body),
    );

    // 5. Simulate Google Play Yearly Subscription activation
    const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    const fakeToken = `e2e-token-${Date.now()}`;

    const { error: gpErr } = await admin.from("google_play_purchases").insert({
      user_id: userId,
      plan_id: "zigo-plus-student-yearly",
      product_id: "zigo_plus",
      purchase_token: fakeToken,
      order_id: `GPA.E2E-${Date.now()}`,
      package_name: "com.zigo.education",
      expiry_time: nextYear,
      verified_at: new Date().toISOString(),
    });
    if (gpErr) throw new Error(`google_play_purchases insert failed: ${gpErr.message}`);

    const { error: subErr } = await admin.from("user_subscriptions").upsert(
      {
        user_id: userId,
        tier: "zigo_plus",
        current_period_end: nextYear,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (subErr) throw new Error(`user_subscriptions upsert failed: ${subErr.message}`);

    const { error: uUpdErr } = await admin
      .from("users")
      .update({ is_premium: true, ad_free_until: nextYear })
      .eq("id", userId);
    if (uUpdErr) throw new Error(`users premium update failed: ${uUpdErr.message}`);

    const s3 = await getStatus(cookies);
    check(
      s3.status === 200 &&
        s3.body.isSubscriber === true &&
        s3.body.isTrial === false &&
        s3.body.tier === "zigo_plus" &&
        s3.body.provider === "google_play" &&
        Boolean(s3.body.periodEnd),
      "Adım 4: Google Play yıllık abonelik aktivasyonu",
      JSON.stringify(s3.body),
    );

    // 6. Simulate subscription expiration / cancellation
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

    const s4 = await getStatus(cookies);
    check(
      s4.status === 200 &&
        s4.body.isSubscriber === false &&
        s4.body.isTrial === false &&
        s4.body.tier === "free",
      "Adım 5: Abonelik süresi dolunca Free durumuna dönme",
      JSON.stringify(s4.body),
    );
  } finally {
    if (userId) {
      await admin.from("google_play_purchases").delete().eq("user_id", userId);
      await admin.from("user_subscriptions").delete().eq("user_id", userId);
      await admin.from("users").delete().eq("id", userId);
      await admin.auth.admin.deleteUser(userId);
      console.log(`\n🧹 Test hesabı temizlendi: ${EMAIL}`);
    }
  }

  console.log(`\n=== Sonuç: ${passed} Geçti / ${failed} Başarısız ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error("SENARYO HATASI:", err);
  process.exit(1);
});
