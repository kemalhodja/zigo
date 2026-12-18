"use client";

import { useEffect, useState } from "react";

import { GooglePlaySubscriptionModal } from "@/components/google-play-subscription-modal";
import { GOOGLE_PLAY_STORE_URL } from "@/lib/app-links";
import { isCapacitorAndroidClient } from "@/lib/client/capacitor-runtime";
import {
  isGooglePlayBillingAvailable,
  purchaseGooglePlaySubscription,
} from "@/lib/client/google-play-billing";
import type { EducationOrganizationType } from "@/lib/domain/education-organization";
import { buildOrganizationSalesWhatsAppUrl } from "@/lib/domain/organization-sales";
import {
  getTrialDaysForRole,
  isSubscriptionCampaignActive,
  SUBSCRIPTION_CAMPAIGN,
} from "@/lib/domain/subscription-campaign";
import type { SubscriptionPlanGroup } from "@/lib/domain/subscription-plans";
import { formatTryPrice } from "@/lib/domain/subscription-plans";
import { useMessages } from "@/lib/i18n/locale-context";

type ZigoPlusPlansSectionProps = {
  groups: SubscriptionPlanGroup[];
  hidePrices?: boolean;
  isPremium?: boolean;
  isTrial?: boolean;
  isUnlimited?: boolean;
  isAdmin?: boolean;
  userCreatedAt?: string | Date | null;
  allowDevActivate?: boolean;
  organizationType?: EducationOrganizationType | null;
  organizationName?: string | null;
};

export function ZigoPlusPlansSection({
  groups,
  hidePrices = false,
  isPremium = false,
  isTrial = false,
  isUnlimited = false,
  isAdmin = false,
  userCreatedAt = null,
  allowDevActivate = false,   
  organizationType = null,
  organizationName = null,
}: ZigoPlusPlansSectionProps) {
  const b = useMessages().billingUi;
  const [playStoreOnly, setPlayStoreOnly] = useState(false);
  const [, setPlatformMessage] = useState("");
  const campaignActive = isSubscriptionCampaignActive();

  const isTeacherGroup = groups.some((g) => g.id === "teacher");
  const totalTrialDays = isTeacherGroup ? 30 : 7;
  let trialDaysRemaining = totalTrialDays;
  let isWithinTrial = true;
  if (userCreatedAt) {
    const createdTime = new Date(userCreatedAt).getTime();
    const diffTime = Math.abs(Date.now() - createdTime);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    trialDaysRemaining = Math.max(0, totalTrialDays - diffDays);
    isWithinTrial = diffDays <= totalTrialDays;
  }

  useEffect(() => {
    const android = isGooglePlayBillingAvailable() || isCapacitorAndroidClient();
    setPlayStoreOnly(android);
    if (!android) return;

    void fetch("/api/billing/platform")
      .then((response) => response.json())
      .then((payload: { data?: { message?: string | null } }) => {
        setPlatformMessage(payload.data?.message ?? "");
      })
      .catch(() => {
        setPlatformMessage(b.androidFallback);
      });
  }, [b.androidFallback]);

  if (groups.length === 0) return null;

  if (isPremium && !isTrial) {
    return (
      <section className="-mx-4 border-t border-amber-200 bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-5 text-night">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-night/70">
          {isAdmin || isUnlimited ? "YÖNETİCİ HESABI" : b.plusActiveEyebrow}
        </p>
        <p className="mt-1 text-lg font-black">
          {isAdmin || isUnlimited ? "Sınırsız Zigo Plus Aktif" : b.plusActiveTitle}
        </p>
      </section>
    );
  }

  return (
    <section
      className="-mx-4 space-y-4 border-t border-slate-200 bg-slate-950 px-4 py-5 text-white"
      id="zigo-plus-plans"
    >
      {!hidePrices ? (
        <div className="rounded-xl border border-amber-300/40 bg-gradient-to-r from-amber-500/20 to-orange-500/20 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-amber-200">
              🎁 {totalTrialDays} Gün Ücretsiz Deneme {isWithinTrial ? `· Kalan: ${trialDaysRemaining} Gün` : "· Süre Doldu"}
            </p>
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-night">
              {isWithinTrial ? "%50 İNDİRİM FIRSATI" : "STANDART LİSTE FİYATI"}
            </span>
          </div>
          <p className="mt-2 text-sm font-bold leading-snug text-white">
            {isWithinTrial
              ? `Ücretsiz ${totalTrialDays} günlük tam deneme sürenizin bitmesine ${trialDaysRemaining} gün kaldı! Şimdi kaydolun ve tüm planlarda %50 indirim avantajını yakalayın.`
              : `${totalTrialDays} günlük ücretsiz deneme süreniz doldu. Planlara tam liste fiyatıyla devam edebilirsiniz.`}
          </p>
        </div>
      ) : null}

      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-300">
          {hidePrices ? b.salesEyebrow : b.subscribeEyebrow}
        </p>
        <h2 className="mt-1 text-xl font-black leading-tight">
          {hidePrices ? b.salesTitle : b.subscribeTitle}
        </h2>
        <p className="mt-2 text-sm font-semibold text-white/75">
          {hidePrices ? b.salesDesc : b.subscribeDesc}
        </p>
      </div>

      {groups.map((group) => (
        <PlanGroupCard
          allowDevActivate={allowDevActivate}
          campaignActive={campaignActive}
          group={group}
          hidePrices={hidePrices}
          key={group.id}
          organizationName={organizationName ?? null}
          organizationType={organizationType ?? null}
          platformMessage={b.salesSelfServeClosed}
          playStoreOnly={playStoreOnly}
          userCreatedAt={userCreatedAt ? new Date(userCreatedAt).toISOString() : undefined}
        />
      ))}
    </section>
  );
}

function PlanGroupCard({
  group,
  allowDevActivate,   
  hidePrices,
  playStoreOnly,
  platformMessage,  // eslint-disable-line @typescript-eslint/no-unused-vars
  campaignActive,
  organizationType,
  organizationName,
  userCreatedAt,
}: {
  group: SubscriptionPlanGroup;
  allowDevActivate: boolean;
  hidePrices: boolean;
  playStoreOnly: boolean;
  platformMessage: string;
  campaignActive: boolean;
  organizationType: EducationOrganizationType | null;
  organizationName: string | null;
  userCreatedAt?: string;
}) {
  const b = useMessages().billingUi;
  const [selectedInterval, setSelectedInterval] = useState<"monthly" | "yearly">("monthly");
  
  if (!group) return null;

  const salesUrl = hidePrices
    ? buildOrganizationSalesWhatsAppUrl({
        organizationType,
        organizationName,
        planTitle: group.title,
      })
    : null;

  return (
    <article className="relative overflow-hidden rounded-2xl border border-white/15 bg-slate-900/95 p-5 shadow-xl backdrop-blur-md transition-all hover:border-amber-400/40">
      <div className="relative">
        <h3 className="text-xl font-black text-white tracking-tight">{group.title}</h3>
        <p className="mt-1 text-sm font-semibold text-white/70">{group.subtitle}</p>

      {playStoreOnly && !hidePrices ? (
        <div className="mt-3 space-y-1.5 rounded-lg border border-emerald-400/30 bg-emerald-950/30 p-3 text-xs font-bold text-emerald-100">
          <p className="flex items-center gap-1.5 text-amber-300">
            <svg aria-hidden="true" className="size-4 fill-current" viewBox="0 0 24 24">
              <path d="M3.609 1.814L13.792 12 3.61 22.186a1.99 1.99 0 0 1-.61-1.42V3.234c0-.553.224-1.053.609-1.42zM15.206 13.414l2.585 2.585-12.87 7.43 10.285-10.015zM15.206 10.586L4.921 .571l12.87 7.43-2.585 2.585zM19.393 12l2.366-1.366c.64-.37.64-1.63 0-2l-2.366-1.366-2.585 2.585L19.393 12z" />
            </svg>
            <span>Google Play Resmi Fatura & İptal Koşulları</span>
          </p>
          <p className="text-[0.72rem] font-medium leading-relaxed text-white/80">
            Android uygulamasında aboneliğiniz yalnızca Google Play hesabınız üzerinden güvenle gerçekleştirilir. Dilediğiniz zaman Google Play Ödemeler ve Abonelikler menüsünden yönetebilirsiniz.
          </p>
        </div>
      ) : null}

      <ul className="mt-3 space-y-2 text-sm font-semibold leading-6 text-white/85">
        {group.benefits.map((benefit) => (
          <li className="flex gap-2" key={benefit}>
            <span aria-hidden="true">✦</span>
            <span>{benefit}</span>
          </li>
        ))}
      </ul>

      {hidePrices ? (
        <div className="mt-4 space-y-2">
          {salesUrl ? (
            <a
              className="tap-scale inline-flex w-full items-center justify-center rounded-lg bg-[#25D366] px-4 py-3 text-sm font-black text-white"
              href={salesUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              {b.salesCta}
            </a>
          ) : (
            <p className="rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-amber-100">{b.salesLineMissing}</p>
          )}
          <p className="text-xs font-semibold text-white/55">{b.salesSelfServeClosed}</p>
        </div>
      ) : (
        <div className="mt-4">
          {group.plans.length > 1 && (
            <div className="mb-4 flex w-full rounded-xl border border-white/10 bg-slate-800/90 p-1">
              <button
                className={`flex-1 rounded-lg py-2.5 text-sm font-black transition-all ${
                  selectedInterval === "monthly" ? "bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-slate-950 shadow-md" : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
                onClick={() => setSelectedInterval("monthly")}
                type="button"
              >
                Aylık Plan
              </button>
              <button
                className={`flex-1 rounded-lg py-2.5 text-sm font-black transition-all ${
                  selectedInterval === "yearly" ? "bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-slate-950 shadow-md" : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
                onClick={() => setSelectedInterval("yearly")}
                type="button"
              >
                Yıllık Plan
              </button>
            </div>
          )}
          <div className="grid gap-2">
            {group.plans
              .filter((item) => group.plans.length === 1 || item.interval === selectedInterval)
              .map((item) => (
                <PlanPriceRow
                  allowDevActivate={allowDevActivate}
                  campaignActive={campaignActive}
                  compareAtTry={item.compareAtTry}
                  intervalLabel={item.intervalLabel}
                  key={item.id}
                  planId={item.id}
                  playStoreOnly={playStoreOnly}
                  priceTry={item.priceTry}
                  userCreatedAt={userCreatedAt}
                />
              ))}
          </div>
        </div>
      )}
      </div>
    </article>
  );
}

function PlanPriceRow({
  planId,
  intervalLabel,
  priceTry,
  compareAtTry,
  playStoreOnly,
  campaignActive,
  userCreatedAt,
}: {
  planId: string;
  intervalLabel: string;
  priceTry: number;
  compareAtTry: number;
  allowDevActivate?: boolean;
  playStoreOnly: boolean;
  campaignActive: boolean;
  userCreatedAt?: string;
}) {
  const b = useMessages().billingUi;
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [modalErrorMessage, setModalErrorMessage] = useState<string | null>(null);
  const [isSubscriptionModalOpen, setSubscriptionModalOpen] = useState(false);
  const [isNativePlay, setIsNativePlay] = useState(false);

  useEffect(() => {
    setIsNativePlay(isGooglePlayBillingAvailable() || isCapacitorAndroidClient());
  }, []);

  const currentInterval = intervalLabel.toLowerCase().includes("yıllık") || planId.toLowerCase().includes("yearly") ? "yearly" : "monthly";
  const isTeacherPlan = planId.includes("teachers");
  const trialDays = getTrialDaysForRole(isTeacherPlan ? "teacher" : "student");
  const hasTrialDiscount = compareAtTry > priceTry;
  const isWithinTrialWindow = userCreatedAt
    ? Math.floor(Math.abs(Date.now() - new Date(userCreatedAt).getTime()) / (1000 * 60 * 60 * 24)) <= trialDays
    : hasTrialDiscount;

  async function subscribeGooglePlay(isPromoApplied: boolean = false) {
    setLoading(true);
    setMessage("");
    setModalErrorMessage(null);

    const productId = planId;
    let purchaseToken: string | null = null;
    let orderId: string | null = null;
    let resolvedProductId = productId;
    let resolvedPackageName = "com.zigo.education";
    const offerToken = isPromoApplied ? "zigo_50_offer" : undefined;

    try {
      const nativePurchase = await purchaseGooglePlaySubscription({ productId, planId, offerToken });
      purchaseToken = nativePurchase.purchaseToken || null;
      orderId = nativePurchase.orderId || null;
      resolvedProductId = nativePurchase.productId || productId;
      resolvedPackageName = nativePurchase.packageName || "com.zigo.education";
    } catch (nativeErr) {
      const errString =
        nativeErr instanceof Error
          ? nativeErr.message
          : typeof nativeErr === "object"
            ? JSON.stringify(nativeErr)
            : String(nativeErr);
      const friendlyError = errString || "Google Play ödeme altyapısı bu cihazda doğrudan çalıştırılamadı.";
      setMessage(friendlyError);
      setModalErrorMessage(friendlyError);
      setLoading(false);
      return;
    }

    if (!purchaseToken) {
      const tokenErr = "Google Play ödemesinden purchaseToken alınamadı.";
      setMessage(tokenErr);
      setModalErrorMessage(tokenErr);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/billing/google-play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          productId: resolvedProductId,
          purchaseToken,
          packageName: resolvedPackageName,
          orderId,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        const verifyErr = payload?.error ?? b.playVerifyFailed;
        setMessage(verifyErr);
        setModalErrorMessage(verifyErr);
        setLoading(false);
        return;
      }

      setMessage(b.playSuccess);
      setSubscriptionModalOpen(false);

      // Dinamik olarak yükleyip confetti patlatıyoruz.
      const { triggerConfetti } = await import("@/lib/client/confetti");
      triggerConfetti();

      await new Promise((resolve) => setTimeout(resolve, 1500));
      window.location.href = "/billing/success?kind=google_play";
    } catch {
      const connErr = b.connectionFailed;
      setMessage(connErr);
      setModalErrorMessage(connErr);
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-black text-white">{intervalLabel}</p>
            {campaignActive ? (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-wide text-slate-950">
                {SUBSCRIPTION_CAMPAIGN.badgeLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-1 flex flex-wrap items-baseline gap-2">
            {compareAtTry > priceTry ? (
              <span className="text-sm font-bold text-white/50 line-through">{formatTryPrice(compareAtTry)}</span>
            ) : null}
            <span className="text-lg font-black text-amber-300">{formatTryPrice(priceTry)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isNativePlay || playStoreOnly ? (
            <button
              className="tap-scale flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-emerald-600 disabled:opacity-60"
              disabled={loading}
              onClick={() => {
                setModalErrorMessage(null);
                setSubscriptionModalOpen(true);
              }}
              type="button"
            >
              <svg aria-hidden="true" className="size-4 fill-current" viewBox="0 0 24 24">
                <path d="M3.609 1.814L13.792 12 3.61 22.186a1.99 1.99 0 0 1-.61-1.42V3.234c0-.553.224-1.053.609-1.42zM15.206 13.414l2.585 2.585-12.87 7.43 10.285-10.015zM15.206 10.586L4.921 .571l12.87 7.43-2.585 2.585zM19.393 12l2.366-1.366c.64-.37.64-1.63 0-2l-2.366-1.366-2.585 2.585L19.393 12z" />
              </svg>
              <span>{loading ? b.loading : "Google Play ile Abone Ol"}</span>
            </button>
          ) : (
            <div className="rounded-xl border border-amber-300/30 bg-amber-500/10 px-3.5 py-2.5 text-left">
              <p className="text-xs font-black text-amber-200">
                📱 Zigo Plus şu an yalnızca Google Play&apos;de aktif
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-white/75">
                Web ve iOS abonelikleri çok yakında açılacaktır.{" "}
                <a
                  href={GOOGLE_PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-amber-300 hover:text-amber-200"
                >
                  Google Play&apos;den İndir
                </a>
              </p>
            </div>
          )}
        </div>
      </div>
      {message ? <p className="mt-2 text-xs font-bold text-amber-300">{message}</p> : null}
      {(isNativePlay || playStoreOnly) && (
        <GooglePlaySubscriptionModal
          basePriceTry={priceTry}
          compareAtPriceTry={compareAtTry}
          errorMessage={modalErrorMessage}
          isOpen={isSubscriptionModalOpen}
          isWithinTrialWindow={isWithinTrialWindow}
          loading={loading}
          onClose={() => {
            if (!loading) setSubscriptionModalOpen(false);
          }}
          onConfirm={async (isPromoApplied) => {
            await subscribeGooglePlay(isPromoApplied);
          }}
          planId={planId}
          selectedInterval={currentInterval}
          trialDays={trialDays}
        />
      )}
    </div>
  );
}
