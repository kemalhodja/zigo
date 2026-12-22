"use client";

import { BookOpen, Building2, CheckCircle2, Crown, GraduationCap, MonitorPlay, ShieldCheck, Sparkles, Users, XCircle, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { GooglePlayBadge, GooglePlayIcon } from "@/components/google-play-badge";
import { GooglePlaySubscriptionModal } from "@/components/google-play-subscription-modal";
import { GOOGLE_PLAY_STORE_URL } from "@/lib/app-links";
import { isCapacitorAndroidClient } from "@/lib/client/capacitor-runtime";
import {
  isGooglePlayBillingAvailable,
  purchaseGooglePlaySubscription,
  restoreGooglePlayPurchases,
} from "@/lib/client/google-play-billing";
import {
  calculateDynamicPrice,
  getTrialDaysForRole,
  GOOGLE_PLAY_PROMO_OFFER_ID,
} from "@/lib/domain/subscription-campaign";
import {
  B2B_ENTERPRISE_TIERS,
  formatTryPrice,
  IS_B2B_ENTERPRISE_LICENSES_ACTIVE,
  SUBSCRIPTION_LIST_PRICES,
} from "@/lib/domain/subscription-plans";
import { buildWhatsAppSupportUrl } from "@/lib/domain/support-contact";
import { createClient } from "@/lib/supabase/client";

const ROLE_PLANS = {
  student: {
    title: "Öğrenci",
    icon: GraduationCap,
    gradient: "from-violet-600 to-fuchsia-600",
    monthly: SUBSCRIPTION_LIST_PRICES.student.monthly,
    yearly: SUBSCRIPTION_LIST_PRICES.student.yearly,
    features: [
      "Sınırsız soru çözümü ve harici ders linkleri (YouTube, Vimeo vb.)",
      "Tüm branşlarda detaylı performans analizi",
      "Focus/Pomodoro ve özel çalışma planı",
      "Zeka Oyunları Salonu (günde 2 saat, 08:00–22:00)",
      "Mağaza erişimi ve Zigo Puan harcaması",
      "Kesintisiz odaklı eğitim (sıfır reklam)",
      "Gelişmiş veli raporları (veli hesabı varsa)",
    ],
  },
  parent: {
    title: "Veli",
    icon: Users,
    gradient: "from-cyan-500 to-teal-600",
    monthly: SUBSCRIPTION_LIST_PRICES.parent.monthly,
    yearly: SUBSCRIPTION_LIST_PRICES.parent.yearly,
    features: [
      "Çocuk gelişimi detaylı analitik",
      "Focus/Pomodoro takibi ve raporlar",
      "Mağaza onay ve ödül yönetimi",
      "Gelişmiş aile raporları",
      "Kesintisiz odaklı takip",
    ],
  },
  teacher: {
    title: "Öğretmen",
    icon: Sparkles,
    gradient: "from-amber-500 to-orange-600",
    monthly: SUBSCRIPTION_LIST_PRICES.teacher.monthly,
    yearly: SUBSCRIPTION_LIST_PRICES.teacher.yearly,
    features: [
      "İlk 30 gün tam özellikli ücretsiz deneme",
      "Sınırsız gönderi ve 30 sn tanıtım videosu + harici ders linkleri",
      "Gelen özel ders taleplerini ve veli iletişimini açma",
      "Mini quiz oluşturma ve yayınlama",
      "Sponsorlu tanıtım gönderileri ve sınıf analitiği",
      "Öncelikli stüdyo araçları",
    ],
  },
  institution: {
    title: "Eğitim Kurumu",
    icon: Building2,
    gradient: "from-indigo-400 to-cyan-400",
    monthly: SUBSCRIPTION_LIST_PRICES.institution.monthly,
    yearly: SUBSCRIPTION_LIST_PRICES.institution.yearly,
    features: [
      "100 öğrenciye kadar başlangıç kurumsal lisansı",
      "Kurum vitrini ve branş yönetimi",
      "Toplu kullanıcı (öğretmen/öğrenci/veli) takibi",
      "Kurumsal analitik ve raporlama",
      "Match-Feed branş bazlı içerik dağıtımı",
      "Creator Plus araçları dahil",
    ],
  },
  platform: {
    title: "Eğitim Platformu",
    icon: MonitorPlay,
    gradient: "from-fuchsia-400 to-pink-500",
    monthly: SUBSCRIPTION_LIST_PRICES.platform.monthly,
    yearly: SUBSCRIPTION_LIST_PRICES.platform.yearly,
    features: [
      "Dijital platform vitrini ve resmi rozet",
      "Çok branşlı içerik ve abonelik yönetimi",
      "Match-Feed hedef kitle erişimi",
      "Kurumsal raporlama ve entegrasyon altyapısı",
      "Creator Plus araçları dahil",
    ],
  },
  publisher: {
    title: "Yayınevi",
    icon: BookOpen,
    gradient: "from-emerald-400 to-teal-500",
    monthly: SUBSCRIPTION_LIST_PRICES.publisher.monthly,
    yearly: SUBSCRIPTION_LIST_PRICES.publisher.yearly,
    features: [
      "Yayınevi vitrini ve marka görünürlüğü",
      "Kitap/materyal/soru bankası dağıtımı",
      "Branş bazlı Match-Feed erişimi",
      "Kurumsal raporlama ve Creator Plus araçları",
    ],
  },
} as const;

type RoleKey = keyof typeof ROLE_PLANS;

function getPlanId(role: RoleKey, interval: "monthly" | "yearly"): string {
  if (role === "teacher") return `zigo-plus-teachers-${interval}`;
  if (role === "institution") return `zigo-plus-educational-institutions-${interval}`;
  if (role === "platform") return `zigo-plus-platform-${interval}`;
  if (role === "publisher") return `zigo-plus-publisher-${interval}`;
  // student ve parent aynı learner planını kullanır
  return `zigo-plus-student-${interval}`;
}

function PlanCard({
  role,
  isCurrentRole,
  isSelected,
  preferredInterval,
  userCreatedAt,
  onSelect,
  onOpenModal,
}: {
  role: RoleKey;
  isCurrentRole: boolean;
  isSelected: boolean;
  preferredInterval?: "monthly" | "yearly";
  userCreatedAt?: string | null;
  onSelect: (role: RoleKey) => void;
  onOpenModal: (role: RoleKey, interval: "monthly" | "yearly") => void;
}) {
  const config = ROLE_PLANS[role];
  const monthly = config.monthly;
  const yearly = config.yearly;
  const yearlySavings = Math.round(((monthly * 12 - yearly) / (monthly * 12)) * 100);
  const [interval, setInterval] = useState<"monthly" | "yearly">(preferredInterval ?? "yearly");
  const [isNativePlay, setIsNativePlay] = useState(false);

  useEffect(() => {
    if (preferredInterval) {
      setInterval(preferredInterval);
    }
  }, [preferredInterval]);

  useEffect(() => {
    setIsNativePlay(isGooglePlayBillingAvailable() || isCapacitorAndroidClient());
  }, []);

  const listPrice = interval === "yearly" ? yearly : monthly;
  const dynamicPricing = userCreatedAt
    ? calculateDynamicPrice(listPrice, userCreatedAt, new Date(), role)
    : null;
  const currentPrice = dynamicPricing ? dynamicPricing.priceTry : listPrice;
  const compareAtPrice = dynamicPricing ? dynamicPricing.compareAtTry : listPrice;
  const hasTrialDiscount = compareAtPrice > currentPrice;
  const effectiveMonthly = Math.round(currentPrice / 12);
  const yearlyDiscountMonthlyBaseline = dynamicPricing && hasTrialDiscount
    ? calculateDynamicPrice(monthly, userCreatedAt, new Date(), role).priceTry
    : monthly;
  const isHighlighted = isSelected || isCurrentRole;

  return (
    <div
      onClick={() => onSelect(role)}
      className={`linear-card relative flex flex-col h-full rounded-3xl bg-white p-6 md:p-8 transition-all ${
        isHighlighted
          ? "border-violet-500 ring-2 ring-violet-500/20 shadow-2xl"
          : "border-slate-200 hover:border-slate-300 shadow-lg"
      }`}
    >

      {/* Üst Başlık ve Rol İkonu */}
      <div className="relative flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr ${config.gradient} text-white shadow-lg`}>
            <config.icon className="h-7 w-7" />
          </div>
          <div>
            <h3 className="text-2xl font-black text-night leading-tight">{config.title}</h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 uppercase tracking-wider">
              ✦ Zigo Plus
            </span>
          </div>
        </div>

        {interval === "yearly" && (
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-black text-emerald-700">
            %{yearlySavings} Avantaj
          </span>
        )}
      </div>

      {/* İnteraktif Plan Switcher (Aylık / Yıllık) */}
      <div className="relative mb-5 flex p-1 rounded-2xl bg-slate-100 border border-slate-200">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInterval("monthly");
          }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all ${interval === "monthly"
              ? "bg-white text-night shadow-md"
              : "text-slate-500 hover:text-night"
            }`}
        >
          Aylık Ödeme
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInterval("yearly");
          }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${interval === "yearly"
              ? "bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 text-slate-950 shadow-md font-black"
              : "text-slate-600 hover:text-night"
            }`}
        >
          <span>Yıllık Ödeme</span>
          <span className="whitespace-nowrap text-[10px] bg-slate-950/20 text-slate-950 px-1.5 py-0.5 rounded-full font-black">
            2 Ay Hediye
          </span>
        </button>
      </div>

      {/* Fiyat Gösterimi (Psikolojik / Efektif Fiyat) */}
      <div className="relative mb-6 rounded-2xl bg-gradient-to-br from-slate-50 to-amber-50/40 p-4 border border-slate-100">
        <div className="flex flex-wrap items-baseline gap-2">
          {hasTrialDiscount ? (
            <span className="text-lg font-bold text-slate-400 line-through tabular-nums">
              {compareAtPrice.toLocaleString("tr-TR")} ₺
            </span>
          ) : null}
          <span className="text-4xl font-black text-night tabular-nums tracking-tight">
            {currentPrice.toLocaleString("tr-TR")} ₺
          </span>
          <span className="text-sm font-bold text-slate-500">
            /{interval === "yearly" ? "yıl" : "ay"}
          </span>
          {hasTrialDiscount ? (
            <span className="ml-auto rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-black text-emerald-800">
              %50 Deneme Fırsatı
            </span>
          ) : !userCreatedAt ? (
            <span className="ml-auto rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-800">
              İlk 30 gün: {Math.round(currentPrice * 0.5).toLocaleString("tr-TR")} ₺
            </span>
          ) : null}
        </div>

        {interval === "yearly" ? (
          <p className="mt-1 text-xs font-bold text-emerald-700 flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 fill-current" />
            <span>
              Aylık sadece <strong>{effectiveMonthly} ₺</strong> (Yılda{" "}
              {Math.max(0, yearlyDiscountMonthlyBaseline * 12 - currentPrice)} ₺ cebinizde kalır)
            </span>
          </p>
        ) : (
          <p className="mt-1 text-xs font-medium text-slate-500">
            Dilediğiniz an tek tıkla iptal edilebilir, taahhütsüz.
          </p>
        )}
      </div>

      {/* Özellik Listesi */}
      <div className="mb-6 flex-1">
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-3">Bu Planda Dahil Olanlar</p>
        <ul className="space-y-2.5">
          {config.features.map((feature, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm font-bold text-slate-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Satın Alma & Aksiyon Alanı */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        {isNativePlay ? (
          /* Android Uygulaması: Yalnızca Google Play Aboneliği gösterilir */
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(role);
                onOpenModal(role, interval);
              }}
              className="tap-scale w-full py-3.5 px-5 rounded-2xl text-white font-black text-sm shadow-lg hover:brightness-105 transition flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              <GooglePlayIcon className="size-5 shrink-0" />
              <span>Google Play ile Abone Ol</span>
            </button>

            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-500">Google Play Güvencesiyle</span>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Anında Aktivasyon
              </span>
            </div>
          </>
        ) : (
          /* Web & iOS Ortamı: Zigo Plus şu an yalnızca Google Play'de aktif; Web ve iOS yakında */
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-left">
              <p className="text-xs font-black text-indigo-900">
                📱 Zigo Plus Aboneliği Şu An Yalnızca Google Play&apos;de
              </p>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-600">
                Web ve iOS üzerinden Zigo Plus aboneliği <strong className="text-indigo-800">çok yakında</strong> aktif olacaktır. Şu an yalnızca Android uygulamamız üzerinden Google Play ile abone olabilirsiniz.
              </p>
            </div>

            <a
              href={GOOGLE_PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-scale w-full py-3.5 px-5 rounded-2xl text-white font-black text-sm shadow-lg hover:brightness-105 transition flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600"
            >
              <GooglePlayIcon className="size-5 shrink-0" />
              <span>Google Play&apos;den İndir &amp; Abone Ol</span>
            </a>

            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-500">Web &amp; iOS Yakında</span>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Google Play Aktif
              </span>
            </div>
          </div>
        )}

        {/* Güven Rozetleri (Trust Badges) */}
        <div className="pt-2 grid grid-cols-3 gap-2 border-t border-slate-100 text-center">
          <div className="flex flex-col items-center gap-1">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span className="text-[10px] font-bold text-slate-600">256-Bit SSL</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Zap className="h-4 w-4 text-amber-600" />
            <span className="text-[10px] font-bold text-slate-600">Anında Erişim</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
            <span className="text-[10px] font-bold text-slate-600">Kolay İptal</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureMatrix() {
  const allFeatures = [
    { key: "unlimitedContent", label: "Sınırsız soru/video", roles: ["student", "parent", "teacher"] },
    { key: "analytics", label: "Detaylı analitik", roles: ["student", "parent"] },
    { key: "customStudyPlan", label: "Özel çalışma planı", roles: ["student"] },
    { key: "focus", label: "Focus/Pomodoro", roles: ["student", "parent"] },
    { key: "games", label: "Zeka Oyunları Salonu", roles: ["student"] },
    { key: "store", label: "Mağaza & Puan harcaması", roles: ["student", "parent"] },
    { key: "adFree", label: "Kesintisiz odak deneyimi", roles: ["student", "parent", "teacher"] },
    { key: "advancedReports", label: "Gelişmiş veli raporları", roles: ["parent"] },
    { key: "teacherCreatorPlus", label: "Quiz/Yazılı/Sponsor", roles: ["teacher"] },
    { key: "institutionTools", label: "Kurumsal araçlar", roles: ["institution", "platform", "publisher"] },
  ];

  return (
    <section className="-mx-4 border-y border-slate-100 bg-slate-50 px-4 py-8">
      <h2 className="text-xl font-black text-night mb-6 text-center">Özellik Karşılaştırma Matrisi</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm font-bold">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="text-left py-3 px-2 text-slate-500">Özellik</th>
              {Object.keys(ROLE_PLANS).map((role) => (
                <th key={role} className="py-3 px-2 text-center text-slate-600 font-black whitespace-nowrap">
                  {ROLE_PLANS[role as RoleKey].title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {allFeatures.map((feature) => (
              <tr key={feature.key} className="border-b border-slate-100 hover:bg-white">
                <td className="py-3 px-2 text-slate-700">{feature.label}</td>
                {Object.keys(ROLE_PLANS).map((role) => (
                  <td key={role} className="py-3 px-2 text-center">
                    {feature.roles.includes(role) ? (
                      <CheckCircle2 className="h-5 w-5 mx-auto text-emerald-500" />
                    ) : (
                      <XCircle className="h-5 w-5 mx-auto text-slate-300" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type SubscriptionState = {
  isPremium: boolean;
  isTrial: boolean;
  trialDaysRemaining: number;
  isLoading: boolean;
  role: RoleKey | null;
  userCreatedAt: string | null;
  periodEnd?: string | null;
  provider?: string | null;
  isAdmin?: boolean;
  isUnlimited?: boolean;
};

function usePricingSubscription(): SubscriptionState {
  const [state, setState] = useState<SubscriptionState>({
    isPremium: false,
    isTrial: false,
    trialDaysRemaining: 0,
    isLoading: true,
    role: null,
    userCreatedAt: null,
  });
  const supabase = createClient();

  useEffect(() => {
    let mounted = true;

    async function fetchSubscription() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (mounted) {
            setState({
              isPremium: false,
              isTrial: false,
              trialDaysRemaining: 0,
              isLoading: false,
              role: null,
              userCreatedAt: null,
            });
          }
          return;
        }

        // 0. platform_admins kontrolü (sınırsız Plus)
        try {
          const { data: adminRow } = await supabase
            .from("platform_admins")
            .select("user_id")
            .eq("user_id", user.id)
            .maybeSingle();
          if (adminRow?.user_id) {
            const { data: roleData } = await supabase.from("users").select("role, created_at").eq("id", user.id).maybeSingle();
            const userRole = (roleData?.role && roleData.role in ROLE_PLANS ? roleData.role : null) as RoleKey | null;
            if (mounted) {
              setState({
                isPremium: true,
                isTrial: false,
                trialDaysRemaining: 0,
                isLoading: false,
                role: userRole,
                userCreatedAt: roleData?.created_at ?? null,
                isAdmin: true,
                isUnlimited: true,
              });
            }
            return;
          }
        } catch {
          // silent
        }

        // 1. user_subscriptions kontrolü (multi-row toleranslı)
        try {
          const { data: subs } = await (supabase.from("user_subscriptions") as unknown as {
            select: (cols: string) => {
              eq: (col: string, val: string) => {
                order: (col2: string, opts: { ascending: boolean }) => {
                  limit: (n: number) => Promise<{
                    data: Array<{
                      tier?: string | null;
                      status?: string | null;
                      provider?: string | null;
                      current_period_end?: string | null;
                      expires_at?: string | null;
                    }> | null;
                  }>;
                };
              };
            };
          })
            .select("*")
            .eq("user_id", user.id)
            .order("updated_at", { ascending: false })
            .limit(5);

          if (Array.isArray(subs) && subs.length > 0) {
            const now = Date.now();
            const activeSub = subs.find((s) => {
              const isPlus = s.tier === "zigo_plus" || s.status === "active" || s.status === "trialing";
              if (!isPlus) return false;
              const end = s.current_period_end || s.expires_at;
              return !end || new Date(end).getTime() > now;
            });

            if (activeSub) {
              const { data: roleData } = await supabase.from("users").select("role, created_at").eq("id", user.id).maybeSingle();
              const userRole = (roleData?.role && roleData.role in ROLE_PLANS ? roleData.role : null) as RoleKey | null;
              if (mounted) {
                setState({
                  isPremium: true,
                  isTrial: false,
                  trialDaysRemaining: 0,
                  isLoading: false,
                  role: userRole,
                  userCreatedAt: roleData?.created_at ?? null,
                  periodEnd: activeSub.current_period_end || activeSub.expires_at || null,
                  provider: activeSub.provider ?? null,
                });
              }
              return;
            }
          }
        } catch {
          // silent
        }

        // 1.5. google_play_purchases kontrolü
        try {
          const { data: gpPurchases } = await (supabase.from("google_play_purchases") as unknown as {
            select: (cols: string) => {
              eq: (col: string, val: string) => {
                order: (col2: string, opts: { ascending: boolean }) => {
                  limit: (n: number) => Promise<{
                    data: Array<{
                      expiry_time?: string | null;
                    }> | null;
                  }>;
                };
              };
            };
          })
            .select("expiry_time")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(5);

          if (Array.isArray(gpPurchases) && gpPurchases.length > 0) {
            const now = Date.now();
            const activeGp = gpPurchases.find((gp) => {
              if (!gp.expiry_time) return true;
              return new Date(gp.expiry_time).getTime() > now;
            });

            if (activeGp) {
              const { data: roleData } = await supabase.from("users").select("role, created_at").eq("id", user.id).maybeSingle();
              const userRole = (roleData?.role && roleData.role in ROLE_PLANS ? roleData.role : null) as RoleKey | null;
              if (mounted) {
                setState({
                  isPremium: true,
                  isTrial: false,
                  trialDaysRemaining: 0,
                  isLoading: false,
                  role: userRole,
                  userCreatedAt: roleData?.created_at ?? null,
                  periodEnd: activeGp.expiry_time ?? null,
                  provider: "google_play",
                });
              }
              return;
            }
          }
        } catch {
          // silent
        }

        // 2. users tablosu: role, is_premium & created_at
        const { data: userData } = await supabase
          .from("users")
          .select("role, is_premium, created_at")
          .eq("id", user.id)
          .maybeSingle();

        const userRole = (userData?.role && userData.role in ROLE_PLANS ? userData.role : null) as RoleKey | null;

        if (userData?.is_premium === true) {
          if (mounted) {
            setState({
              isPremium: true,
              isTrial: false,
              trialDaysRemaining: 0,
              isLoading: false,
              role: userRole,
              userCreatedAt: userData?.created_at ?? null,
            });
          }
          return;
        }

        const trialEval = userData?.created_at
          ? calculateDynamicPrice(100, userData.created_at, new Date(), userRole)
          : null;
        const isTrialActive = Boolean(trialEval?.isWithinTrialWindow);
        const trialDaysRemaining = trialEval?.trialDaysRemaining ?? 0;

        if (mounted) {
          setState({
            isPremium: isTrialActive,
            isTrial: isTrialActive,
            trialDaysRemaining,
            isLoading: false,
            role: userRole,
            userCreatedAt: userData?.created_at ?? null,
          });
        }
      } catch {
        if (mounted) {
          setState({
            isPremium: false,
            isTrial: false,
            trialDaysRemaining: 0,
            isLoading: false,
            role: null,
            userCreatedAt: null,
          });
        }
      }
    }

    fetchSubscription();

    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      fetchSubscription();
    });

    return () => {
      mounted = false;
      authListener?.subscription.unsubscribe();
    };
  }, [supabase]);

  return state;
}

export default function PricingPage() {
  const { isPremium, isTrial, trialDaysRemaining, isLoading, role: userRole, userCreatedAt, periodEnd, provider, isAdmin, isUnlimited } = usePricingSubscription();
  const [selectedRole, setSelectedRole] = useState<RoleKey | null>("student");
  const [globalInterval, setGlobalInterval] = useState<"monthly" | "yearly">("yearly");

  // Kullanıcının kayıtlı rolü varsa otomatik olarak sadece kendi rolünü seç ve göster
  useEffect(() => {
    if (userRole && userRole in ROLE_PLANS) {
      setSelectedRole(userRole);
    }
  }, [userRole]);

  const [modalState, setModalState] = useState<{
    role: RoleKey;
    interval: "monthly" | "yearly";
    priceTry: number;
    compareAtTry: number;
    isWithinTrialWindow: boolean;
    trialDays: number;
    planId: string;
  } | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [isNativeClient, setIsNativeClient] = useState(false);

  useEffect(() => {
    setIsNativeClient(isGooglePlayBillingAvailable() || isCapacitorAndroidClient());
  }, []);

  // Auto-restore previously purchased Google Play subscriptions on Android devices
  useEffect(() => {
    let cancelled = false;

    async function attemptAutoRestore() {
      if (typeof window === "undefined" || !isGooglePlayBillingAvailable() || isPremium) return;
      try {
        const purchases = await restoreGooglePlayPurchases();
        if (cancelled || !purchases || purchases.length === 0) return;

        for (const p of purchases) {
          if (!p.purchaseToken) continue;
          const res = await fetch("/api/billing/google-play", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              planId: p.planId || "zigo-plus-student-monthly",
              productId: p.productId || "zigo-plus-student-monthly",
              purchaseToken: p.purchaseToken,
              packageName: p.packageName || "com.zigo.education",
              orderId: p.orderId,
            }),
          });
          if (res.ok && !cancelled) {
            window.location.reload();
            break;
          }
        }
      } catch {
        // Silent catch: auto-restore shouldn't interrupt regular page load
      }
    }

    if (!isLoading && !isPremium) {
      attemptAutoRestore();
    }

    return () => {
      cancelled = true;
    };
  }, [isLoading, isPremium]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isNative = isGooglePlayBillingAvailable() || isCapacitorAndroidClient();
    const params = new URLSearchParams(window.location.search);
    const openPlay = params.get("openPlay");
    const requestedPlan = params.get("planId");
    const requestedRole = params.get("role") as RoleKey | null;

    // Web ortamında Google Play modalı otomatik AÇILMAZ (sadece native Android telefonda açılır)
    if (isNative && (openPlay || requestedPlan || requestedRole)) {
      const activeRole = userRole || (requestedRole && requestedRole in ROLE_PLANS ? requestedRole : "student");
      const targetRole: RoleKey = activeRole;
      const isYearly = Boolean(requestedPlan?.includes("yearly"));
      const interval = isYearly ? "yearly" : "monthly";
      const listPriceTry = isYearly ? ROLE_PLANS[targetRole].yearly : ROLE_PLANS[targetRole].monthly;
      const pricing = userCreatedAt
        ? calculateDynamicPrice(listPriceTry, userCreatedAt, new Date(), targetRole)
        : null;
      const planId = requestedPlan || getPlanId(targetRole, interval);

      setModalState({
        role: targetRole,
        interval,
        priceTry: pricing ? pricing.priceTry : listPriceTry,
        compareAtTry: pricing ? pricing.compareAtTry : listPriceTry,
        isWithinTrialWindow: Boolean(pricing?.isWithinTrialWindow),
        trialDays: pricing?.trialDays ?? getTrialDaysForRole(targetRole),
        planId,
      });
    }
  }, [userCreatedAt, userRole]);

  function handleOpenModal(role: RoleKey, interval: "monthly" | "yearly") {
    setModalError(null);
    const planConfig = ROLE_PLANS[role];
    const listPriceTry = interval === "yearly" ? planConfig.yearly : planConfig.monthly;
    const pricing = userCreatedAt
      ? calculateDynamicPrice(listPriceTry, userCreatedAt, new Date(), role)
      : null;
    const planId = getPlanId(role, interval);

    setModalState({
      role,
      interval,
      priceTry: pricing ? pricing.priceTry : listPriceTry,
      compareAtTry: pricing ? pricing.compareAtTry : listPriceTry,
      isWithinTrialWindow: Boolean(pricing?.isWithinTrialWindow),
      trialDays: pricing?.trialDays ?? getTrialDaysForRole(role),
      planId,
    });
  }

  async function handleConfirmGooglePlay(isPromoApplied: boolean) {
    if (!modalState) return;
    setModalLoading(true);
    setModalError(null);

    const { planId } = modalState;
    const productId = planId;
    let purchaseToken: string | null = null;
    let orderId: string | null = null;
    let resolvedProductId = productId;
    let resolvedPackageName = "com.zigo.education";
    const offerToken = isPromoApplied ? GOOGLE_PLAY_PROMO_OFFER_ID : undefined;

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
      setModalError(friendlyError);
      setModalLoading(false);
      return;
    }

    if (!purchaseToken) {
      setModalError("Google Play ödemesinden purchaseToken alınamadı.");
      setModalLoading(false);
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
        setModalError(payload?.error ?? "Google Play doğrulaması başarısız.");
        setModalLoading(false);
        return;
      }

      setModalState(null);
      const { triggerConfetti } = await import("@/lib/client/confetti");
      triggerConfetti();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      window.location.href = "/billing/success?kind=google_play";
    } catch {
      setModalError("Sunucuya bağlanırken bir hata oluştu.");
      setModalLoading(false);
    }
  }

  async function handleRestorePurchases() {
    setRestoreLoading(true);
    setRestoreMessage(null);
    try {
      const purchases = await restoreGooglePlayPurchases();
      if (!purchases || purchases.length === 0) {
        setRestoreMessage("Google Play hesabınızda aktif bir abonelik bulunamadı.");
        setRestoreLoading(false);
        return;
      }

      let activated = false;
      for (const p of purchases) {
        if (!p.purchaseToken) continue;
        const res = await fetch("/api/billing/google-play", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            planId: p.planId || "zigo-plus-student-monthly",
            productId: p.productId || "zigo-plus-student-monthly",
            purchaseToken: p.purchaseToken,
            packageName: p.packageName || "com.zigo.education",
            orderId: p.orderId,
          }),
        });
        if (res.ok) {
          activated = true;
        }
      }

      if (activated) {
        const { triggerConfetti } = await import("@/lib/client/confetti");
        triggerConfetti();
        await new Promise((resolve) => setTimeout(resolve, 1000));
        window.location.href = "/billing/success?kind=google_play";
      } else {
        setRestoreMessage("Google Play aboneliği sunucuya aktarılamadı.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setRestoreMessage(msg || "Geri yükleme başarısız.");
    } finally {
      setRestoreLoading(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-violet-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-white via-slate-50/50 to-slate-100/30">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-200/20 via-transparent to-transparent pointer-events-none" />
        <div className="max-w-6xl mx-auto px-4 py-12 sm:px-6 lg:px-8 relative">
          <div className="max-w-3xl mx-auto text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white shadow-xl shadow-amber-500/20">
              <Crown className="h-8 w-8" />
            </div>

            <h1 className="mt-6 text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-night">
              {userRole === "parent"
                ? "Çocuğunuzun Başarısını Zigo Plus ile Zirveye Taşıyın"
                : userRole === "student"
                  ? "Sınavlara Hazırlık ve Zeka Oyunları Dünyası Seni Bekliyor"
                  : userRole === "teacher"
                    ? "İçerik Stüdyosu ve Özel Ders Talepleriyle Fark Yaratın"
                    : "Zigo Plus Ayrıcalıkları"}
            </h1>

            <p className="mt-4 text-base sm:text-lg font-bold text-slate-600">
              {userRole
                ? `Hesabınıza özel avantajlı plan. İlk ${getTrialDaysForRole(userRole)} gün içinde %50 indirim fırsatı!`
                : "Rolünüze göre özel fiyatlandırma. Tüm kullanıcılarda ilk 30 gün (1 ay) %50 indirim (Promo: ZIGO50)"}
            </p>

            {isAdmin || isUnlimited ? (
              <div className="mt-5 inline-flex items-center gap-2.5 rounded-full bg-emerald-500/10 px-4 py-2 text-sm font-black text-emerald-800 border border-emerald-500/30 shadow-sm backdrop-blur-md">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-night text-xs">👑</span>
                <span>Yönetici Hesabı: <strong>Sınırsız Zigo Plus Aktif</strong></span>
              </div>
            ) : isPremium && !isTrial ? (
              <div className="mt-5 inline-flex items-center gap-2.5 rounded-full bg-amber-500/10 px-4 py-2 text-sm font-black text-amber-800 border border-amber-500/30 shadow-sm backdrop-blur-md">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-night text-xs">✨</span>
                <span>Zigo Plus Aboneliğiniz <strong>Aktif</strong></span>
              </div>
            ) : isTrial && trialDaysRemaining > 0 ? (
              <div className="mt-5 inline-flex items-center gap-2.5 rounded-full bg-amber-500/10 px-4 py-2 text-sm font-black text-amber-800 border border-amber-500/30 shadow-sm backdrop-blur-md">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-night text-xs">⏳</span>
                <span>30 Günlük Denemenizin Bitmesine <strong>{trialDaysRemaining} Gün Kaldı</strong> (%50 İndirim Fırsatı)</span>
              </div>
            ) : null}

            {isNativeClient && (
              <div className="mt-6 flex flex-col items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleRestorePurchases}
                  disabled={restoreLoading}
                  className="tap-scale inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <span>🔄</span>
                  <span>{restoreLoading ? "Google Play Kontrol Ediliyor…" : "Mevcut Google Play Aboneliğimi Senkronize Et"}</span>
                </button>
                {restoreMessage && (
                  <p className="text-xs font-bold text-amber-700">{restoreMessage}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-10 sm:px-6 lg:px-8">
        {/* 3-Adımlı Abonelik & Deneme Senaryosu Zaman Çizelgesi */}
        <section className="mb-10 rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-violet-600">
                Şeffaf SaaS Abonelik Senaryosu
              </p>
              <h2 className="text-base sm:text-lg font-black text-night">
                30 Günlük Ücretsiz Deneme Nasıl İşler?
              </h2>
            </div>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-black text-emerald-700">
              Sıfır Reklam · Taahhüt Yok
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0047FF] text-xs font-black text-white">
                1
              </span>
              <p className="mt-2 text-sm font-black text-night">1. Gün · Tam Erişim Başlar</p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Kayıt olduğun anda <strong>30 gün (1 ay)</strong> boyunca tüm Zigo Plus özellikleri ücretsiz açılır.
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200/70 bg-amber-50/50 p-4">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-white">
                2
              </span>
              <p className="mt-2 text-sm font-black text-night">1–30. Gün · %50 Fırsat (ZIGO50)</p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Deneme süresi dolmadan abone olursan dinamik motor <strong>%50 indirimli</strong> fiyatı otomatik uygular.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs font-black text-white">
                3
              </span>
              <p className="mt-2 text-sm font-black text-night">İstediğin An İptal Et</p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Tek tıkla iptal edebilirsin; iptal sonrası ödenmiş dönem bitene kadar erişimin devam eder.
              </p>
            </div>
          </div>
        </section>

        {/* Aktif Ücretli Abone Yönetim Paneli */}
        {isPremium && !isTrial && !isAdmin && !isUnlimited ? (
          <section className="mb-10 mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-black text-white">
                  ✓ Zigo Plus Aktif
                </span>
                <h2 className="mt-2 text-xl font-black text-night">
                  {userRole && userRole in ROLE_PLANS
                    ? `${ROLE_PLANS[userRole].title} Zigo Plus Üyeliğiniz Aktif`
                    : "Zigo Plus Üyeliğiniz Aktif"}
                </h2>
                <p className="mt-1 text-xs font-semibold text-slate-600">
                  Tüm premium öğrenme, soru çözümü ve stüdyo ayrıcalıklarına sınırsız erişiminiz var.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold text-slate-600">
                  <span className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1">
                    Ödeme Kanalı:{" "}
                    <strong className="text-night">
                      {provider === "google_play"
                        ? "Google Play"
                        : provider === "bank_transfer"
                          ? "Havale / EFT"
                          : provider === "stripe"
                            ? "Kart (Stripe)"
                            : "Zigo Plus"}
                    </strong>
                  </span>
                  {periodEnd ? (
                    <span className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1">
                      Bitiş / Yenileme:{" "}
                      <strong className="text-night">
                        {new Date(periodEnd).toLocaleDateString("tr-TR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </strong>
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="https://play.google.com/store/account/subscriptions?package=com.zigo.education"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-night shadow-2xs hover:bg-slate-50 transition"
                >
                  Google Play Abonelik Yönetimi
                </a>
                <Link
                  href="/profile/upgrade"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white hover:bg-slate-800 transition"
                >
                  Rol / Plan Yönetimi
                </Link>
                <Link
                  href="/profile"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-700 hover:bg-slate-50 transition"
                >
                  Profilime Dön
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        {userRole && userRole in ROLE_PLANS ? (
          <div className="mx-auto max-w-md">
            <div className="mb-4 text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 border border-violet-200 px-4 py-1.5 text-xs font-black text-violet-700">
                <span>✦</span>
                <span>Hesabınıza özel {ROLE_PLANS[userRole].title} planı gösteriliyor</span>
              </span>
            </div>
            <PlanCard
              isCurrentRole={true}
              isSelected={true}
              key={userRole}
              onOpenModal={handleOpenModal}
              onSelect={setSelectedRole}
              preferredInterval={globalInterval}
              role={userRole}
              userCreatedAt={userCreatedAt}
            />
          </div>
        ) : !isPremium && !isTrial ? (
          // Giriş yapmamış veya rolü bilinmeyen kullanıcılara tüm planlar + Global Dönem Seçici
          <div className="space-y-6">
            <div className="flex justify-center">
              <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setGlobalInterval("yearly")}
                  className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                    globalInterval === "yearly"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:text-night"
                  }`}
                >
                  Yıllık Planlar (En Avantajlı)
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalInterval("monthly")}
                  className={`rounded-xl px-4 py-2 text-xs font-black transition ${
                    globalInterval === "monthly"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:text-night"
                  }`}
                >
                  Aylık Planlar
                </button>
              </div>
            </div>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Object.keys(ROLE_PLANS).map((role) => (
                <PlanCard
                  isCurrentRole={false}
                  isSelected={selectedRole === role}
                  key={role}
                  onOpenModal={handleOpenModal}
                  onSelect={setSelectedRole}
                  preferredInterval={globalInterval}
                  role={role as RoleKey}
                  userCreatedAt={userCreatedAt}
                />
              ))}
            </div>
          </div>
        ) : (
          // Giriş yapmış, rolü belirlenememiş kullanıcıya student planı (varsayılan)
          <div className="mx-auto max-w-md">
            <div className="mb-4 text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-1.5 text-xs font-black text-amber-700">
                <span>⚡</span>
                <span>Standart Zigo Plus planı</span>
              </span>
            </div>
            <PlanCard
              isCurrentRole={true}
              isSelected={true}
              key="student"
              onOpenModal={handleOpenModal}
              onSelect={setSelectedRole}
              preferredInterval={globalInterval}
              role="student"
              userCreatedAt={userCreatedAt}
            />
          </div>
        )}

        {!userRole && <FeatureMatrix />}

        <section className="mt-12 -mx-4 border-y border-slate-100 bg-white px-4 py-8">
          <h2 className="text-xl font-black text-night mb-6 text-center">Sık Sorulan Sorular</h2>
          <dl className="space-y-4 max-w-3xl mx-auto">
            <div className="border border-slate-200 rounded-xl p-4">
              <dt className="font-black text-night mb-1">Ücretsiz deneme süresi nasıl çalışıyor?</dt>
              <dd className="text-slate-600">Tüm kullanıcılar (öğretmen, öğrenci, veli, kurum, platform ve yayınevi) kayıttan sonraki ilk 30 gün (1 ay) boyunca tüm Zigo Plus özelliklerini ücretsiz deneyebilir. Deneme süresi dolmadan önce abone olursanız %50 indirimli dinamik fiyat uygulanır.</dd>
            </div>
            <div className="border border-slate-200 rounded-xl p-4">
              <dt className="font-black text-night mb-1">%50 indirim nasıl uygulanır?</dt>
              <dd className="text-slate-600">Deneme süresi içinde ödeme sayfasında <strong>ZIGO50</strong> promo kodunu girin. İndirim otomatik uygulanır. Deneme süresi geçtikten sonra standart tam liste fiyatı geçerlidir.</dd>
            </div>
            <div className="border border-slate-200 rounded-xl p-4">
              <dt className="font-black text-night mb-1">Abonelik iptali nasıl yapılır?</dt>
              <dd className="text-slate-600">Profil → Abonelik → İptal. İptal ettikten sonra dönem bitimine kadar erişiminiz devam eder. Yenileme yapılmaz.</dd>
            </div>
            <div className="border border-slate-200 rounded-xl p-4">
              <dt className="font-black text-night mb-1">Rol değiştirirsem fiyat değişir mi?</dt>
              <dd className="text-slate-600">Evet. Her rolün kendi fiyatı vardır. Rol değiştirme sayfasından geçiş yapabilir, fark ücreti hesaplanır.</dd>
            </div>
            <div className="border border-slate-200 rounded-xl p-4">
              <dt className="font-black text-night mb-1">Yıllık planda avantaj var mı?</dt>
              <dd className="text-slate-600">Evet. Yıllık plan aylığa göre <strong>%17-33</strong> daha uygun (2–4 ay bedava avantajıyla).</dd>
            </div>
          </dl>
        </section>

        {/* Kurumsal B2B Koltuk & Yıllık Lisans Katmanları */}
        {IS_B2B_ENTERPRISE_LICENSES_ACTIVE ? (
          <section className="mt-12 rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/60 p-6 sm:p-8 shadow-sm">
            <div className="text-center max-w-2xl mx-auto">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-indigo-800">
                🏫 Okul, Kurs &amp; Kurumsal B2B Lisanslar
              </span>
              <h2 className="mt-2.5 text-xl sm:text-2xl font-black text-night">
                Kurumunuzun Öğrenci Sayısına Göre Ölçeklenen Paketler
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm font-semibold text-slate-600">
                Özel okullar, dershaneler, kurs merkezleri ve yayınevleri için koltuk bazlı kurumsal lisanslama ve yıllık fatura avantajı.
              </p>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {B2B_ENTERPRISE_TIERS.map((tier) => {
                const quoteUrl =
                  buildWhatsAppSupportUrl(
                    `Merhaba, Zigo ${tier.name} (${tier.seatRange}) kurumsal paketi için teklif almak istiyorum.`,
                  ) ?? "mailto:destek@zigo.com.tr";

                return (
                  <div
                    key={tier.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                      tier.highlight
                        ? "border-violet-400 bg-white shadow-md ring-2 ring-violet-200"
                        : "border-slate-200 bg-white/90 shadow-xs"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-black text-night">{tier.name}</h3>
                        {tier.highlight && (
                          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-black text-white">
                            En Popüler
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-black text-indigo-700">{tier.seatRange}</p>

                      <div className="mt-4 border-y border-slate-100 py-3">
                        {tier.monthlyTry !== null && tier.yearlyTry !== null ? (
                          <>
                            <p className="text-2xl font-black text-night">
                              {formatTryPrice(tier.monthlyTry)}
                              <span className="text-xs font-bold text-slate-400"> / ay</span>
                            </p>
                            <p className="mt-0.5 text-xs font-bold text-emerald-700">
                              Yıllık lisans: {formatTryPrice(tier.yearlyTry)} (2 ay avantajlı)
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-2xl font-black text-night">Özel Teklif</p>
                            <p className="mt-0.5 text-xs font-bold text-slate-500">
                              Öğrenci sayısına göre yıllık kurumsal sözleşme
                            </p>
                          </>
                        )}
                      </div>

                      <ul className="mt-4 space-y-2 text-xs font-semibold text-slate-700">
                        {tier.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={quoteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-5 tap-scale flex w-full items-center justify-center rounded-xl py-2.5 text-xs font-black transition ${
                        tier.highlight
                          ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm hover:brightness-105"
                          : "bg-slate-900 text-white hover:bg-slate-800"
                      }`}
                    >
                      Kurumsal Teklif &amp; Demo Al
                    </a>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Google Play Güvenli Mobil Ödeme Kartı (Web Ziyaretçileri İçin) */}
        {!isNativeClient && (
          <div className="mt-12 rounded-3xl border border-slate-200/90 bg-gradient-to-br from-slate-900 via-night to-slate-900 p-6 sm:p-8 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center sm:text-left">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-400">
                <span>Google Play ile Mobil Ödeme</span>
              </span>
              <h3 className="text-lg sm:text-xl font-black text-white">
                Android Cihazınızdan Tek Dokunuşla Abone Olun
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 font-medium max-w-lg">
                Zigo Android uygulamasında Zigo Plus aboneliğinizi Google Play hesabınız üzerinden başlatabilir, dilediğiniz an tek tıkla yönetebilirsiniz.
              </p>
            </div>
            <div className="flex flex-col items-center sm:items-end gap-1.5 shrink-0">
              <GooglePlayBadge size="md" />
              <span className="text-[11px] font-semibold text-slate-400">
                Google Play Güvencesiyle
              </span>
            </div>
          </div>
        )}

        <div className="mt-12 text-center">
          <p className="text-sm font-bold text-slate-500 mb-4">
            Reklam yok. Veri satılmaz. Güvenli öğrenme.
          </p>
          <p className="text-xs font-bold text-slate-400">
            Tüm fiyatlar KDV dahildir.{" "}
            {IS_B2B_ENTERPRISE_LICENSES_ACTIVE ? "Kurumsal toplu lisanslar için " : "Destek için "}
            <a
              href={
                buildWhatsAppSupportUrl(
                  IS_B2B_ENTERPRISE_LICENSES_ACTIVE
                    ? "Merhaba, Zigo kurumsal toplu lisans paketleri hakkında bilgi almak istiyorum."
                    : "Merhaba, Zigo abonelik ve destek hakkında bilgi almak istiyorum.",
                ) ?? "mailto:destek@zigo.com.tr"
              }
              target="_blank"
              rel="noopener noreferrer"
              className="text-crystal hover:underline"
            >
              WhatsApp
            </a>{" "}
            veya{" "}
            <a href="mailto:destek@zigo.com.tr" className="text-crystal hover:underline">
              destek@zigo.com.tr
            </a>{" "}
            ile iletişime geçin.
          </p>
        </div>
      </div>

      {isNativeClient && modalState && (
        <GooglePlaySubscriptionModal
          basePriceTry={modalState.priceTry}
          compareAtPriceTry={modalState.compareAtTry}
          errorMessage={modalError}
          isOpen={Boolean(modalState)}
          isWithinTrialWindow={modalState.isWithinTrialWindow}
          loading={modalLoading}
          onClose={() => {
            if (!modalLoading) setModalState(null);
          }}
          onConfirm={handleConfirmGooglePlay}
          planId={modalState.planId}
          selectedInterval={modalState.interval}
          trialDays={modalState.trialDays}
        />
      )}
    </div>
  );
}
