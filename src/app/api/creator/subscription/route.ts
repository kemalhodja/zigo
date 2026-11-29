import { NextResponse } from "next/server";
import { z } from "zod";

import {
  cancelCreatorSubscription,
  checkIsUserSubscribedToCreator,
  getCreatorSubscribersList,
  getCreatorSubscriptionSettings,
  getCreatorSubscriptionStats,
  isEligibleCreator,
  subscribeToCreator,
  updateCreatorSubscriptionSettings,
} from "@/lib/domain/creator-subscription";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const url = new URL(request.url);
    const creatorId = url.searchParams.get("creatorId");

    if (!creatorId) {
      return NextResponse.json({ error: "creatorId parametresi gereklidir." }, { status: 400 });
    }

    const viewer = await getCurrentProfile(supabase);

    const view = url.searchParams.get("view");
    if (view === "subscribers") {
      if (!viewer || viewer.id !== creatorId) {
        return NextResponse.json(
          { error: "Sadece içerik üreticisi kendi abone listesini görebilir." },
          { status: 403 },
        );
      }
      const subscribers = await getCreatorSubscribersList(supabase, creatorId);
      return NextResponse.json({ data: { subscribers } });
    }

    const [settings, isSubscribed, stats] = await Promise.all([
      getCreatorSubscriptionSettings(supabase, creatorId),
      viewer ? checkIsUserSubscribedToCreator(supabase, creatorId, viewer.id) : Promise.resolve(false),
      getCreatorSubscriptionStats(supabase, creatorId),
    ]);

    return NextResponse.json({
      data: {
        creatorId,
        enabled: settings.enabled,
        price: settings.price,
        perks: settings.perks,
        currency: settings.currency,
        isSubscribed,
        totalSubscribers: stats.totalSubscribers,
        estimatedMonthlyRevenue: viewer?.id === creatorId ? stats.estimatedMonthlyRevenue : undefined,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Abonelik bilgileri yüklenemedi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const subscriptionActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("subscribe"),
    creatorId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("cancel"),
    creatorId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("update_settings"),
    enabled: z.boolean(),
    price: z.number().min(0).max(10000),
    perks: z.string().max(1000).optional().nullable(),
  }),
]);

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const viewer = await getCurrentProfile(supabase);

    if (!viewer) {
      return NextResponse.json({ error: "Lütfen önce giriş yapın." }, { status: 401 });
    }

    const rawBody = await request.json();
    const body = subscriptionActionSchema.parse(rawBody);

    if (body.action === "subscribe") {
      const res = await subscribeToCreator(supabase, body.creatorId);
      if (!res.success) {
        return NextResponse.json({ error: res.error || "Abonelik başlatılamadı." }, { status: 400 });
      }
      return NextResponse.json({
        data: {
          success: true,
          requiresCheckout: Boolean(res.requiresCheckout),
          checkoutUrl: res.checkoutUrl ?? null,
          subscriptionId: res.subscriptionId,
          message: res.requiresCheckout
            ? "Ödeme sayfasına yönlendiriliyorsunuz..."
            : "Aboneliğiniz başarıyla başlatıldı!",
        },
      });
    }

    if (body.action === "cancel") {
      const res = await cancelCreatorSubscription(supabase, body.creatorId);
      if (!res.success) {
        return NextResponse.json({ error: res.error || "Abonelik iptal edilemedi." }, { status: 400 });
      }
      return NextResponse.json({
        data: {
          success: true,
          message: "Aboneliğiniz iptal edildi.",
        },
      });
    }

    if (body.action === "update_settings") {
      if (!isEligibleCreator(viewer.role, viewer.organization_type)) {
        return NextResponse.json(
          { error: "Yalnızca öğretmenler, yayınevleri ve eğitim kurumları abonelik ayarlarını düzenleyebilir." },
          { status: 403 },
        );
      }

      const res = await updateCreatorSubscriptionSettings(supabase, {
        enabled: body.enabled,
        price: body.price,
        perks: body.perks,
      });

      if (!res.success) {
        return NextResponse.json({ error: res.error || "Ayarlar kaydedilemedi." }, { status: 400 });
      }

      return NextResponse.json({
        data: {
          success: true,
          message: "Abonelik ayarlarınız güncellendi.",
        },
      });
    }

    return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0]?.message || "Geçersiz istek verisi." : error instanceof Error ? error.message : "İşlem gerçekleştirilemedi.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
