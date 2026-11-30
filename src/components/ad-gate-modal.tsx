/**
 * AdGateModal — Zigo Plus upgrade prompt (No-Ads Policy: zero rewarded ads).
 */

"use client";

import Link from "next/link";

import { useMessages } from "@/lib/i18n/locale-context";

interface AdGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  actionName: string;
  userId?: string | null;
}

export function AdGateModal({ isOpen, onClose, actionName }: AdGateModalProps) {
  const b = useMessages().billingUi;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md space-y-6 rounded-2xl bg-white p-6 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500">
            <span aria-hidden="true" className="text-2xl font-black text-white">✦</span>
          </div>
          <h2 className="mb-2 text-2xl font-bold text-gray-900">
            {b.adGateTitle.replace("{action}", actionName)}
          </h2>
          <p className="text-gray-600">{b.adGateDesc}</p>
        </div>

        <div className="space-y-3">
          <Link
            className="block w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3 text-center font-semibold text-night transition-all hover:from-amber-500 hover:to-orange-600"
            href="/pricing"
            onClick={onClose}
          >
            {b.adGateOpenPlans}
          </Link>
        </div>

        <button
          className="w-full py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-700"
          onClick={onClose}
          type="button"
        >
          {b.adGateCancel}
        </button>
      </div>
    </div>
  );
}
