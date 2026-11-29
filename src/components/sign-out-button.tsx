"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

import { performSignOut } from "@/lib/client/sign-out";
import { useMessages } from "@/lib/i18n/locale-context";

type SignOutButtonProps = {
  className?: string;
  dataTestId?: string;
  fullWidth?: boolean;
  showIcon?: boolean;
};

export function SignOutButton({
  className = "rounded-lg bg-slate-100 px-4 py-3 text-sm font-black text-slate-600",
  dataTestId = "sign-out-button",
  fullWidth = true,
  showIcon = false,
}: SignOutButtonProps = {}) {
  const s = useMessages().signOut;
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function signOut() {
    if (isLoading) return;

    setIsLoading(true);
    setMessage("");

    const result = await performSignOut();
    if (!result.ok) {
      setMessage(result.reason === "connection" ? s.connectionFailed : s.failed);
      setIsLoading(false);
    }
  }

  return (
    <div className={fullWidth ? "inline-block w-full" : "inline-block"}>
      <button
        aria-busy={isLoading}
        className={`${fullWidth ? "w-full " : ""}inline-flex items-center justify-center gap-1.5 text-center transition tap-scale ${className} disabled:opacity-60`}
        data-testid={dataTestId}
        disabled={isLoading}
        onClick={signOut}
        type="button"
      >
        {showIcon ? <LogOut aria-hidden="true" className="size-4 shrink-0" /> : null}
        <span>{isLoading ? s.signingOut : s.label}</span>
      </button>
      {message ? <p className="mt-1 text-center text-xs font-bold text-red-600">{message}</p> : null}
    </div>
  );
}
