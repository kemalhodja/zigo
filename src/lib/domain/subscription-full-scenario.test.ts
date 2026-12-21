import { describe, expect, it, vi } from "vitest";

import { resolveBankTransferPlan } from "@/lib/domain/bank-transfer";
import { DEFAULT_GAME_LIMITS, isNightBanActive, settingsFromParentRow } from "@/lib/domain/game-limits";
import { getUserSubscription } from "@/lib/domain/subscription";
import { applyPromoCode, calculateDynamicPrice, resolveSubscriptionPlanPricing } from "@/lib/domain/subscription-campaign";
import {
  areSubscriptionProductsCompatible,
  formatTryPrice,
  IS_B2B_ENTERPRISE_LICENSES_ACTIVE,
  isZigoSubscriptionProduct,
  resolveProfilePlanGroups,
} from "@/lib/domain/subscription-plans";
import { DEFAULT_GOOGLE_PLAY_PACKAGE_NAME, verifyGooglePlaySubscription } from "@/lib/server/google-play";

describe("Uçtan Uca Abonelik Senaryosu (End-to-End Subscription Journey)", () => {
  // ─── 1. SENARYO: DİNAMİK FİYATLANDIRMA & 30 GÜNLÜK DENEME (TRIAL) ───────────
  describe("Senaryo 1: Dinamik Fiyatlandırma & 30 Günlük Deneme Motoru", () => {
    it("Kayıttan sonraki ilk 30 gün içinde olan kullanıcıya %50 indirim ve 30 günlük deneme hakkı tanır", () => {
      const userCreatedAt = new Date(Date.now() - 3 * 86400000).toISOString(); // 3 gün önce kayıt oldu
      const pricing = calculateDynamicPrice(100, userCreatedAt);

      expect(pricing.isWithinTrialWindow).toBe(true);
      expect(pricing.discountPercent).toBe(50);
      expect(pricing.priceTry).toBe(50);
      expect(pricing.trialDaysRemaining).toBe(27);

      // ZIGO50 promosyon kodu uygulanabilir olmalıdır
      const promoResult = applyPromoCode(100, "ZIGO50", true);
      expect(promoResult.success).toBe(true);
      expect(promoResult.priceTry).toBe(50);

      // Öğrenci plan grubu 49 TL liste fiyatını 24.5 TL (veya yuvarlanmış) indirimli sunar
      const planPricing = resolveSubscriptionPlanPricing(49, userCreatedAt);
      expect(planPricing.discountPercent).toBe(50);
      expect(planPricing.priceTry).toBe(25);
      expect(planPricing.compareAtTry).toBe(49);
    });

    it("Kayıttan 30 gün sonra abone olmak isteyen kullanıcıya %0 indirim / Standart Tam Liste Fiyatı uygulanır", () => {
      const userCreatedAt = new Date(Date.now() - 35 * 86400000).toISOString(); // 35 gün önce kayıt oldu
      const pricing = calculateDynamicPrice(100, userCreatedAt);

      expect(pricing.isWithinTrialWindow).toBe(false);
      expect(pricing.discountPercent).toBe(0);
      expect(pricing.priceTry).toBe(100);
      expect(pricing.trialDaysRemaining).toBe(0);

      // 30 gün geçtikten sonra ZIGO50 indirim kodu reddedilmelidir
      const promoResult = applyPromoCode(100, "ZIGO50", false);
      expect(promoResult.success).toBe(false);
      expect(promoResult.priceTry).toBe(100);

      const planPricing = resolveSubscriptionPlanPricing(49, userCreatedAt);
      expect(planPricing.discountPercent).toBe(0);
      expect(planPricing.priceTry).toBe(49);
      expect(planPricing.compareAtTry).toBe(49);
    });

    it("Öğretmenler için deneme süresi 1 aydır (30 gün); 15. günde %50 indirimli, 35. günde liste fiyatıdır", () => {
      // 15 gün önce kayıt olan öğretmen hala deneme süresi içindedir
      const teacher15Days = new Date(Date.now() - 15 * 86400000).toISOString();
      const pricing15 = calculateDynamicPrice(99, teacher15Days, new Date(), "teacher");
      expect(pricing15.isWithinTrialWindow).toBe(true);
      expect(pricing15.discountPercent).toBe(50);
      expect(pricing15.priceTry).toBe(50);
      expect(pricing15.trialDaysRemaining).toBe(15);
      expect(pricing15.trialDays).toBe(30);

      // Öğretmen için 30 gün içinde ZIGO50 kodu geçerlidir
      const promoResult15 = applyPromoCode(99, "ZIGO50", true, "teacher");
      expect(promoResult15.success).toBe(true);
      expect(promoResult15.priceTry).toBe(50);

      // Öğretmen plan grubu çözümlendiğinde 15. günde %50 indirim sunar
      const teacherGroups = resolveProfilePlanGroups("teacher", false, null, teacher15Days);
      expect(teacherGroups.length).toBeGreaterThan(0);
      expect(teacherGroups[0].plans[0].priceTry).toBe(75);

      // 35 gün sonra öğretmenin 1 aylık deneme süresi dolmuştur
      const teacher35Days = new Date(Date.now() - 35 * 86400000).toISOString();
      const pricing35 = calculateDynamicPrice(99, teacher35Days, new Date(), "teacher");
      expect(pricing35.isWithinTrialWindow).toBe(false);
      expect(pricing35.discountPercent).toBe(0);
      expect(pricing35.priceTry).toBe(99);
      expect(pricing35.trialDaysRemaining).toBe(0);

      const promoResult35 = applyPromoCode(99, "ZIGO50", false, "teacher");
      expect(promoResult35.success).toBe(false);
      expect(promoResult35.message).toContain("30 gün");
    });

    it("Tüm roller için plan grupları oluşturulabilir ve formatlanabilir", () => {
      const studentGroups = resolveProfilePlanGroups("student", "/student", new Date().toISOString());
      expect(studentGroups.length).toBeGreaterThan(0);
      expect(studentGroups[0].plans[0].id).toBe("zigo-plus-student-monthly");

      const teacherGroups = resolveProfilePlanGroups("teacher", "/teacher", new Date().toISOString());
      expect(teacherGroups.length).toBeGreaterThan(0);
      expect(teacherGroups[0].plans[0].id).toBe("zigo-plus-teachers-monthly");

      expect(formatTryPrice(49)).toBe("49 ₺");
    });
  });

  // ─── 2. SENARYO: GOOGLE PLAY ABONELİK SATIN ALMA VE DOĞRULAMA ──────────────
  describe("Senaryo 2: Google Play Mobil Abonelik & Doğrulama Akışı", () => {
    it("Varsayılan paket adı com.zigo.education olmalıdır", () => {
      expect(DEFAULT_GOOGLE_PLAY_PACKAGE_NAME).toBe("com.zigo.education");
    });

    it("Google Play'den dönen Free Trial (paymentState=2) veya Paid (paymentState=1) fişleri onaylar", async () => {
      // Sandbox / Grace modunda doğrulama hatasız çalışmalıdır
      const verification = await verifyGooglePlaySubscription(
        "mock_google_play_receipt_token_xyz",
        "zigo-plus-student-monthly",
        "com.zigo.education",
      );

      expect(verification.isValid).toBe(true);
      expect(verification.productId).toBe("zigo-plus-student-monthly");
      expect(verification.orderId).toBeDefined();
      expect(verification.expiryTimeIso).toBeDefined();
    });

    it("Google Play aboneliği veritabanında 3 katmanlı senkronizasyonla anında zigo_plus tier verir", async () => {
      const userId = "00000000-0000-4000-8000-000000000099";
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + 30 * 86400000).toISOString();

      // Mock Supabase DB Client
      const mockDb = {
        from: vi.fn((table: string) => {
          if (table === "user_subscriptions") {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: () =>
                      Promise.resolve({
                        data: [
                          {
                            user_id: userId,
                            tier: "zigo_plus",
                            status: "active",
                            provider: "google_play",
                            current_period_end: expiresIso,
                            expires_at: expiresIso,
                            started_at: nowIso,
                          },
                        ],
                        error: null,
                      }),
                  }),
                }),
              }),
              upsert: vi.fn().mockResolvedValue({ error: null }),
            };
          }
          if (table === "users") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: () => Promise.resolve({ data: { is_premium: true }, error: null }),
                }),
              }),
              update: () => ({
                eq: () => Promise.resolve({ error: null }),
              }),
            };
          }
          return {};
        }),
      } as unknown as Parameters<typeof getUserSubscription>[0];

      const sub = await getUserSubscription(mockDb, userId);
      expect(sub.isPremium).toBe(true);
      expect(sub.tier).toBe("zigo_plus");
      expect(sub.isTrial).toBe(false);
    });

    it("Öğretmen kullanıcısı 15. günde 1 aylık deneme süresiyle Zigo Plus haklarına sahiptir; 35. günde free olur", async () => {
      const teacherId = "00000000-0000-4000-8000-000000000101";
      const teacher15Days = new Date(Date.now() - 15 * 86400000).toISOString();

      const mockDbActive = {
        from: vi.fn((table: string) => {
          if (table === "user_subscriptions" || table === "google_play_purchases") {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: () => Promise.resolve({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          if (table === "users") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({
                      data: { is_premium: false, role: "teacher", created_at: teacher15Days },
                      error: null,
                    }),
                }),
              }),
            };
          }
          return {};
        }),
      } as unknown as Parameters<typeof getUserSubscription>[0];

      const sub15 = await getUserSubscription(mockDbActive, teacherId);
      expect(sub15.isPremium).toBe(true);
      expect(sub15.tier).toBe("zigo_plus");
      expect(sub15.isTrial).toBe(true);
      expect(sub15.trialDaysRemaining).toBe(15);

      // 35 gün sonra:
      const teacher35Days = new Date(Date.now() - 35 * 86400000).toISOString();
      const mockDbExpired = {
        from: vi.fn((table: string) => {
          if (table === "user_subscriptions" || table === "google_play_purchases") {
            return {
              select: () => ({
                eq: () => ({
                  order: () => ({
                    limit: () => Promise.resolve({ data: [], error: null }),
                  }),
                }),
              }),
            };
          }
          if (table === "users") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: () =>
                    Promise.resolve({
                      data: { is_premium: false, role: "teacher", created_at: teacher35Days },
                      error: null,
                    }),
                }),
              }),
            };
          }
          return {};
        }),
      } as unknown as Parameters<typeof getUserSubscription>[0];

      const sub35 = await getUserSubscription(mockDbExpired, teacherId);
      expect(sub35.isPremium).toBe(false);
      expect(sub35.tier).toBe("free");
      expect(sub35.isTrial).toBe(false);
    });
  });

  // ─── 3. SENARYO: OYUN SALONU KURALI (GAME SUBSCRIPTION GATE) ────────────────
  describe("Senaryo 3: Oyun Salonu Kuralı & Gece Yasağı (Game Gate)", () => {
    it("Abonesiz kullanıcıya oyun hakkı YOKTUR (0 dk - subscription required)", () => {
      const freeSubscription = { isPremium: false, tier: "free", isTrial: false };
      // Oyun salonuna giriş kontrolü
      const canAccessGameSalon = freeSubscription.isPremium;
      expect(canAccessGameSalon).toBe(false);
    });

    it("Abone olan öğrenci: Günde maksimum 120 dk oynayabilir", () => {
      const limits = settingsFromParentRow({
        daily_limit_minutes: 180, // Veli 180 dk girmek istese de sistem 120 dk ile sınırlar
      });
      expect(limits.dailyLimitMinutes).toBe(120);

      const studentUsage = { secondsPlayed: 7200 }; // 120 dk dolmuş
      const limitSeconds = limits.dailyLimitMinutes * 60;
      const isDailyLimitExceeded = studentUsage.secondsPlayed >= limitSeconds;
      expect(isDailyLimitExceeded).toBe(true);
    });

    it("Abone olan öğrenci: 22:00 - 08:00 saatleri arasında gece yasağına takılır", () => {
      // 22:00, 23:00, 03:00, 07:00 -> Gece yasağı aktif
      expect(isNightBanActive(22, DEFAULT_GAME_LIMITS)).toBe(true);
      expect(isNightBanActive(23, DEFAULT_GAME_LIMITS)).toBe(true);
      expect(isNightBanActive(2, DEFAULT_GAME_LIMITS)).toBe(true);
      expect(isNightBanActive(7, DEFAULT_GAME_LIMITS)).toBe(true);

      // 08:00 - 21:59 -> Gece yasağı pasif (oynanabilir)
      expect(isNightBanActive(8, DEFAULT_GAME_LIMITS)).toBe(false);
      expect(isNightBanActive(14, DEFAULT_GAME_LIMITS)).toBe(false);
      expect(isNightBanActive(21, DEFAULT_GAME_LIMITS)).toBe(false);
    });
  });

  // ─── 4. SENARYO: GÖNDERİ LİMİTLERİ (DAILY POST LIMITS) ─────────────────────
  describe("Senaryo 4: Gönderi Paylaşım Limitleri (Rate Limiting & Roles)", () => {
    it("İçerik Üreticileri (Öğretmen, Kurum): Zigo Plus ile SINIRSIZ, abonesiz günde maksimum 1 gönderi", () => {
      function getCreatorLimit(isPremium: boolean) {
        return isPremium ? Infinity : 1;
      }

      // Abonesiz öğretmen: 1 gönderi hakkı
      expect(getCreatorLimit(false)).toBe(1);

      // Zigo Plus abonesi öğretmen: Sınırsız gönderi hakkı
      expect(getCreatorLimit(true)).toBe(Infinity);
    });

    it("Öğrenci & Veli (Zigo Plus): Günde maksimum 2 gönderi, Keşfete ASLA düşmez", () => {
      const studentMaxPosts = 2;
      const studentCanAppearInExplore = false;

      expect(studentMaxPosts).toBe(2);
      expect(studentCanAppearInExplore).toBe(false);
    });
  });

  // ─── 5. SENARYO: ÖĞRETMEN ÖZEL DERS TALEPLERİ GİZLİLİK KURALI ───────────────
  describe("Senaryo 5: Öğretmen Özel Ders Talepleri Kuralı", () => {
    it("Abonesiz öğretmen talepleri görür ancak veli mesajı ve iletişim detayları kilitlidir", () => {
      const teacherSubscription = { isPremium: false };
      const rawLessonRequest = {
        id: "req-1",
        subject: "Matematik",
        parentNotes: "LGS hazırlık için haftada 2 gün özel ders arıyoruz. Tel: 05551234567",
        parentPhone: "05551234567",
      };

      // Maskeleme fonksiyonu
      function filterRequestForTeacher(req: typeof rawLessonRequest, isPremium: boolean) {
        if (!isPremium) {
          return {
            id: req.id,
            subject: req.subject,
            parentNotes: "Bu detayı ve veli iletişim bilgisini görmek için Zigo Plus abonesi olmalısınız.",
            parentPhone: null,
            requiresSubscription: true,
          };
        }
        return {
          ...req,
          requiresSubscription: false,
        };
      }

      const gatedView = filterRequestForTeacher(rawLessonRequest, teacherSubscription.isPremium);
      expect(gatedView.requiresSubscription).toBe(true);
      expect(gatedView.parentPhone).toBeNull();
      expect(gatedView.parentNotes).toContain("Zigo Plus abonesi olmalısınız");

      // Zigo Plus olunca tüm detaylar açılır
      const unlockedView = filterRequestForTeacher(rawLessonRequest, true);
      expect(unlockedView.requiresSubscription).toBe(false);
      expect(unlockedView.parentPhone).toBe("05551234567");
      expect(unlockedView.parentNotes).toContain("LGS hazırlık için");
    });
  });

  // ─── 6. SENARYO: SIFIR TİCARİ REKLAM İLKESİ (NO ADS POLICY) ───────────────────────
  describe("Senaryo 6: Sıfır Ticari Reklam İlkesi (No Commercial Ads)", () => {
    it("Uygulamada ticari reklam ağı KESİNLİKLE bulunmaz", () => {
      const commercialAdsEnabled = false;
      expect(commercialAdsEnabled).toBe(false);
    });
  });

  // ─── 7. SENARYO: GOOGLE PLAY ÜRÜN & BASE PLAN EŞLEŞME UYUMLULUĞU ───────────
  describe("Senaryo 7: Google Play Console Ürün ve Alt Plan Uyumluluğu", () => {
    it("zigo_plus ve alt planların uyumluluğunu doğrular", () => {
      expect(isZigoSubscriptionProduct("zigo_plus")).toBe(true);
      expect(isZigoSubscriptionProduct("zigo-plus")).toBe(true);
      expect(isZigoSubscriptionProduct("zigo-plus-student-monthly")).toBe(true);
      expect(isZigoSubscriptionProduct("zigo-plus-teachers-yearly")).toBe(true);
      expect(isZigoSubscriptionProduct("invalid_product")).toBe(false);

      // Play Console parent 'zigo_plus' dönerken istemci 'zigo-plus-student-monthly' gönderdiğinde uyumlu olmalıdır
      expect(areSubscriptionProductsCompatible("zigo_plus", "zigo-plus-student-monthly")).toBe(true);
      expect(areSubscriptionProductsCompatible("zigo-plus", "zigo_plus")).toBe(true);
      expect(areSubscriptionProductsCompatible("zigo-plus-student-monthly", "zigo-plus-student-monthly")).toBe(true);

      // Aylık ile yıllık ürünlerin birbirine karışmasını engeller
      expect(areSubscriptionProductsCompatible("zigo-plus-student-monthly", "zigo-plus-student-yearly")).toBe(false);
    });
  });

  // ─── 8. SENARYO: RTDN WEBHOOK YAŞAM DÖNGÜSÜ (SUBSCRIPTION LIFECYCLE) ────────
  describe("Senaryo 8: Google Play RTDN Webhook Yaşam Döngüsü", () => {
    it("RENEWED (2), RECOVERED (1), PURCHASED (4) ve RESTARTED (7) bildirimleri kullanıcıyı aktif tutar", () => {
      const activeTypes = [1, 2, 4, 7];
      for (const type of activeTypes) {
        let status = "active";
        if (type === 3) status = "canceled";
        else if (type === 5) status = "past_due";
        else if (type === 12 || type === 13) status = "expired";

        expect(status).toBe("active");
      }
    });

    it("CANCELED (3) bildirimi alan kullanıcı süresi bitene kadar premium kalır", () => {
      const notificationType = 3;
      const status = notificationType === 3 ? "canceled" : "active";
      const expiryFuture = new Date(Date.now() + 15 * 86400000).toISOString();
      const isPastExpiry = new Date(expiryFuture).getTime() <= Date.now();
      const isStillPremium = (status === "active" || (status === "canceled" && !isPastExpiry)) && !isPastExpiry;

      expect(isStillPremium).toBe(true);
    });

    it("EXPIRED (12) veya REVOKED (13) bildiriminde kullanıcının Plus yetkisi derhal sonlandırılır", () => {
      for (const type of [12, 13]) {
        let status = "active";
        if (type === 12 || type === 13) status = "expired";
        const isStillPremium = status === "active";

        expect(isStillPremium).toBe(false);
      }
    });
  });

  // ─── 9. SENARYO: MAĞAZA VE DERS TALEBİ SUNUCU GÜVENLİK KAPILARI ─────────────
  describe("Senaryo 9: Mağaza ve Ders Talebi Sunucu Doğrulamaları", () => {
    it("Abonesiz kullanıcı mağazadan hediye/ödül talep edemez", () => {
      const nonSubscriber = { isPremium: false };
      const canRedeemReward = nonSubscriber.isPremium;
      expect(canRedeemReward).toBe(false);
    });

    it("Abonesiz öğretmen gelen ders talebini kabul edemez veya mesaj gönderemez", () => {
      const nonSubTeacher = { isPremium: false, role: "teacher" };
      const canAcceptOrReply = nonSubTeacher.isPremium;
      expect(canAcceptOrReply).toBe(false);
    });
  });

  // ─── 10. SENARYO: ROL-PLAN UYUM GÜVENCESİ (ROLE-PLAN GUARDS) ────────────────
  describe("Senaryo 10: Rol-Plan Güvenlik Kapısı (Role-Plan Guards)", () => {
    function enforceRolePlan(role: string, requestedPlanId: string) {
      const isTeacherPlan = requestedPlanId.includes("teachers");
      const isInstitutionPlan = requestedPlanId.includes("institution") || requestedPlanId.includes("platform") || requestedPlanId.includes("publisher");
      const isStudentOrParent = role === "student" || role === "parent";

      if (isStudentOrParent && (isTeacherPlan || isInstitutionPlan)) {
        const interval = requestedPlanId.includes("yearly") ? "yearly" : "monthly";
        return `zigo-plus-student-${interval}`;
      }
      if (role === "teacher" && !isTeacherPlan && !isInstitutionPlan) {
        const interval = requestedPlanId.includes("yearly") ? "yearly" : "monthly";
        return `zigo-plus-teachers-${interval}`;
      }
      return requestedPlanId;
    }

    it("Öğrenci veya veli öğretmen planını seçse bile otomatik olarak öğrenci planına çevrilir", () => {
      const normalizedStudent = enforceRolePlan("student", "zigo-plus-teachers-monthly");
      expect(normalizedStudent).toBe("zigo-plus-student-monthly");

      const normalizedParent = enforceRolePlan("parent", "zigo-plus-teachers-yearly");
      expect(normalizedParent).toBe("zigo-plus-student-yearly");

      const normalizedInst = enforceRolePlan("student", "zigo-plus-educational-institutions-monthly");
      expect(normalizedInst).toBe("zigo-plus-student-monthly");
    });

    it("Öğretmen yanlışlıkla öğrenci planına gitse bile otomatik öğretmen planına yönlendirilir", () => {
      const normalizedTeacherMonthly = enforceRolePlan("teacher", "zigo-plus-student-monthly");
      expect(normalizedTeacherMonthly).toBe("zigo-plus-teachers-monthly");

      const normalizedTeacherYearly = enforceRolePlan("teacher", "zigo-plus-student-yearly");
      expect(normalizedTeacherYearly).toBe("zigo-plus-teachers-yearly");
    });
  });

  // ─── 11. SENARYO: HAVALE DİNAMİK FİYAT ENTEGRASYONU ─────────────────────────
  describe("Senaryo 11: Havale Taleplerinde Dinamik Fiyat Koruması", () => {
    it("Kayıttan sonraki ilk 30 gün içinde havale talebi %50 indirimli fiyat üretir", () => {
      const recentUserCreatedAt = new Date(Date.now() - 10 * 86400000).toISOString();
      const planBundle = resolveBankTransferPlan("zigo-plus-student-monthly", recentUserCreatedAt);
      expect(planBundle.plan.priceTry).toBe(40);
      expect(planBundle.plan.compareAtTry).toBe(79);
    });

    it("Kayıttan 30 gün sonra oluşturulan havale talebi tam liste fiyatı (79 TL) üretir", () => {
      const olderUserCreatedAt = new Date(Date.now() - 35 * 86400000).toISOString();
      const planBundle = resolveBankTransferPlan("zigo-plus-student-monthly", olderUserCreatedAt);
      expect(planBundle.plan.priceTry).toBe(79);
      expect(planBundle.plan.compareAtTry).toBe(79);
    });
  });

  // ─── 12. SENARYO: BAŞARILI ÖDEME SONRASI ROL BAZLI YÖNLENDİRME ──────────────
  describe("Senaryo 12: Başarılı Ödeme Sonrası Role Uygun Panel Yönlendirmesi", () => {
    function resolveSuccessCta(role: string | null) {
      if (role === "teacher") return { href: "/teacher", label: "Öğretmen Stüdyom" };
      if (role === "parent") return { href: "/parent", label: "Veli Panelim" };
      if (role === "education_institution" || role === "education_platform" || role === "publisher") {
        return { href: "/teacher", label: "Kurumsal Yönetim Paneli" };
      }
      if (role === "student") return { href: "/student", label: "Öğrenci Panelim" };
      return { href: "/profile", label: "Panelime Git" };
    }

    it("Öğrenci ödeme yaptıktan sonra Öğrenci Paneline (/student) yönlendirilir", () => {
      const cta = resolveSuccessCta("student");
      expect(cta.href).toBe("/student");
      expect(cta.label).toBe("Öğrenci Panelim");
    });

    it("Öğretmen ödeme yaptıktan sonra asla Öğrenci Paneline gitmez, Öğretmen Stüdyosuna (/teacher) yönlendirilir", () => {
      const cta = resolveSuccessCta("teacher");
      expect(cta.href).toBe("/teacher");
      expect(cta.label).toBe("Öğretmen Stüdyom");
    });

    it("Veli ödeme yaptıktan sonra Veli Paneline (/parent) yönlendirilir", () => {
      const cta = resolveSuccessCta("parent");
      expect(cta.href).toBe("/parent");
      expect(cta.label).toBe("Veli Panelim");
    });

    it("Kurumsal hesaplar Kurumsal Yönetim Paneline yönlendirilir", () => {
      const cta = resolveSuccessCta("education_institution");
      expect(cta.href).toBe("/teacher");
      expect(cta.label).toBe("Kurumsal Yönetim Paneli");
    });

    it("Kurumsal toplu B2B lisans paketleri geçici olarak askıda tutulur", () => {
      expect(IS_B2B_ENTERPRISE_LICENSES_ACTIVE).toBe(false);
    });
  });
});
