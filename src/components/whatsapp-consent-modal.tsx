"use client";

import { CheckCircle2, ExternalLink, ShieldCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { SharedLinkPaywallModal } from "@/components/shared-link-paywall-modal";
import { useSubscriptionStatus } from "@/lib/hooks/use-subscription-status";

export function resolveWhatsAppGateDecision(
  isSubscriber: boolean,
  hasConsented: boolean,
): "paywall" | "need_consent" | "redirect" {
  if (!isSubscriber) return "paywall";
  if (!hasConsented) return "need_consent";
  return "redirect";
}

type WhatsAppConsentModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  targetUrl: string | null;
  contextTitle?: string;
};

export function WhatsAppConsentModal({
  isOpen,
  onClose,
  onConfirm,
  targetUrl,
  contextTitle = "WhatsApp Yönlendirmesi",
}: WhatsAppConsentModalProps) {
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConsented(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !targetUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-consent-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-emerald-100 bg-white p-6 shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="tap-scale absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200"
        >
          <X className="size-4" />
        </button>

        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25">
          <ShieldCheck className="size-7" />
        </div>

        <h3
          id="whatsapp-consent-title"
          className="text-center text-lg font-black text-night"
        >
          {contextTitle}
        </h3>
        <p className="mt-2 text-center text-xs leading-5 text-slate-600">
          Zigo Plus aboneliğiniz doğrulandı. Devam ettiğinizde Zigo dışındaki{" "}
          <span className="font-bold text-emerald-700">WhatsApp</span> uygulamasına
          yönlendirileceksiniz.
        </p>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100/80">
          <input
            type="checkbox"
            checked={consented}
            onChange={(e) => setConsented(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-emerald-600"
          />
          <span>
            WhatsApp&apos;a yönlendirilmeyi ve ilgili iletişim/paylaşım içeriğinin
            açılmasını kendi iznimle onaylıyorum.
          </span>
        </label>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            disabled={!consented}
            onClick={onConfirm}
            className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-black text-white shadow-md shadow-emerald-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CheckCircle2 className="size-4" />
            <span>İzin Ver ve WhatsApp&apos;a Git</span>
            <ExternalLink className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="tap-scale w-full rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200"
          >
            Vazgeç
          </button>
        </div>
      </div>
    </div>
  );
}

export function useWhatsAppGate() {
  const { isSubscriber } = useSubscriptionStatus();
  const [showPaywall, setShowPaywall] = useState(false);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const [contextTitle, setContextTitle] = useState<string>("WhatsApp Yönlendirmesi");

  const requestWhatsAppRedirect = useCallback(
    (url: string, title = "WhatsApp Yönlendirmesi") => {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // ignore
        }
      }

      if (!isSubscriber) {
        setShowPaywall(true);
        return;
      }

      setContextTitle(title);
      setPendingUrl(url);
    },
    [isSubscriber],
  );

  const handleConfirm = useCallback(() => {
    if (!pendingUrl) return;
    const target = pendingUrl;
    setPendingUrl(null);
    if (typeof window !== "undefined") {
      window.open(target, "_blank", "noopener,noreferrer");
    }
  }, [pendingUrl]);

  const gateModals = (
    <>
      <SharedLinkPaywallModal
        isOpen={showPaywall}
        onClose={() => setShowPaywall(false)}
        targetDomain="WhatsApp"
      />
      <WhatsAppConsentModal
        isOpen={Boolean(pendingUrl)}
        onClose={() => setPendingUrl(null)}
        onConfirm={handleConfirm}
        targetUrl={pendingUrl}
        contextTitle={contextTitle}
      />
    </>
  );

  return {
    isSubscriber,
    requestWhatsAppRedirect,
    gateModals,
  };
}
