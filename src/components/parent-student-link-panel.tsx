"use client";

import { Check, Copy, Link2, RefreshCw, ShieldCheck, Unlink, UserCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/ui/toast-system";

type ActiveCode = {
  id: string;
  code: string;
  expiresAt: string;
};

type PendingLink = {
  id: string;
  linkCode: string;
  createdAt: string;
  counterpartName: string;
  counterpartGradeLevel: string | null;
  counterpartPoints: number;
};

type ActiveLink = {
  id: string;
  approvedAt: string | null;
  counterpartId: string;
  counterpartName: string;
  counterpartGradeLevel: string | null;
  counterpartPoints: number;
};

type LinkStateResponse = {
  activeCode: ActiveCode | null;
  pendingLinks: PendingLink[];
  activeLinks: ActiveLink[];
  migrationPending?: boolean;
};

export function ParentStudentLinkPanel({ userRole }: { userRole: "student" | "parent" }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [state, setState] = useState<LinkStateResponse>({
    activeCode: null,
    pendingLinks: [],
    activeLinks: [],
  });

  const loadLinks = useCallback(async () => {
    try {
      const res = await fetch("/api/family/student-link", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as LinkStateResponse;
      setState(data);
    } catch {
      // Ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLinks();
  }, [loadLinks]);

  function haptic() {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }
  }

  async function postAction(payload: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch("/api/family/student-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        activeCode?: ActiveCode;
      };
      if (!res.ok) {
        toast.error(data.error || "İşlem tamamlanamadı.");
        return false;
      }
      haptic();
      if (data.message) {
        toast.success(data.message);
      }
      await loadLinks();
      return true;
    } catch {
      toast.error("Bağlantı hatası oluştu.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      haptic();
      toast.success("Davet kodu kopyalandı.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Kod kopyalanamadı.");
    }
  }

  async function handleRequestLink(e: React.FormEvent) {
    e.preventDefault();
    const raw = codeInput.trim();
    if (raw.includes("@")) {
      const ok = await postAction({ action: "request_by_email", email: raw.toLowerCase() });
      if (ok) setCodeInput("");
      return;
    }
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length !== 6) {
      toast.error("Lütfen 6 haneli davet kodunu veya geçerli bir öğrenci e-postası girin.");
      return;
    }
    const ok = await postAction({ action: "request_link", code: cleaned });
    if (ok) {
      setCodeInput("");
    }
  }

  if (loading) {
    return (
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
      </section>
    );
  }

  return (
    <section
      aria-label="Veli Öğrenci Bağlantısı"
      className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Link2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-black text-night">
              {userRole === "student" ? "Veli Bağlantısı (Davet Kodu)" : "Öğrenci Hesabı Bağla"}
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {userRole === "student"
                ? "6 haneli kod üret; velin kodu girdiğinde senin onayınla bağlantı kurulur."
                : "Öğrencinin ürettiği 6 haneli kodu girerek karşılıklı onayla hesabını bağla."}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          KVKK Onaylı
        </span>
      </div>

      {/* Student View: Generate 6-digit invite code & approve/reject incoming parent requests */}
      {userRole === "student" ? (
        <div className="space-y-4">
          {state.pendingLinks.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider text-amber-700">
                Onay Bekleyen Veli İstekleri
              </p>
              {state.pendingLinks.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3"
                >
                  <div>
                    <p className="text-sm font-black text-night">{req.counterpartName}</p>
                    <p className="text-xs font-medium text-slate-600">
                      Hesabına veli olarak bağlanmak istiyor ({req.linkCode})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void postAction({ action: "approve", linkId: req.id })}
                      className="tap-scale inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Onayla
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void postAction({ action: "reject", linkId: req.id })}
                      className="tap-scale inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reddet
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
            {state.activeCode ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Aktif 6 Haneli Veli Davet Kodun (24 saat geçerli)
                  </p>
                  <p className="mt-1 font-mono text-2xl font-black tracking-[0.3em] text-indigo-700">
                    {state.activeCode.code}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(state.activeCode!.code)}
                    className="tap-scale inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-black text-indigo-700 transition hover:bg-indigo-50"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Kopyalandı" : "Kopyala"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void postAction({ action: "generate_code" })}
                    className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-black text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Yenile
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-slate-600">
                  Velinle paylaşmak için tek kullanımlık 6 haneli kod oluştur.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void postAction({ action: "generate_code" })}
                  className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-black text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  6 Haneli Kod Üret
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Parent View: Enter 6-digit student code */
        <div className="space-y-4">
          <form onSubmit={handleRequestLink} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              inputMode="text"
              maxLength={160}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="6 Haneli Kod (A7K9M2) veya Öğrenci E-postası"
              aria-label="6 Haneli Öğrenci Davet Kodu veya E-posta"
              className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-night placeholder:text-xs placeholder:font-semibold placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || codeInput.trim().length < 6}
              className="tap-scale rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
            >
              Bağlantı İsteği Gönder
            </button>
          </form>

          {state.pendingLinks.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider text-amber-700">
                Öğrenci Onayı Bekleyenler
              </p>
              {state.pendingLinks.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-black text-night">{req.counterpartName}</p>
                    <p className="text-xs font-medium text-slate-600">
                      Öğrencinin kendi ekranından onaylaması bekleniyor
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void postAction({ action: "unlink", linkId: req.id })}
                    className="tap-scale rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    İptal Et
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Active Linked Accounts */}
      {state.activeLinks.length > 0 ? (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <p className="text-xs font-black uppercase tracking-wider text-slate-500">
            {userRole === "student" ? "Bağlı Veliler" : "Bağlı Öğrenci Hesapları"}
          </p>
          {state.activeLinks.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <UserCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-black text-night">{item.counterpartName}</p>
                  <p className="text-xs font-semibold text-slate-600">
                    {userRole === "parent"
                      ? `${item.counterpartPoints} XP${item.counterpartGradeLevel ? ` · ${item.counterpartGradeLevel}` : ""}`
                      : "Aktif veli bağlantısı"}
                  </p>
                </div>
              </div>
              {userRole === "parent" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void postAction({ action: "unlink", linkId: item.id })}
                  className="tap-scale inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Bağlantıyı Kes
                </button>
              ) : (
                <span className="rounded-lg bg-emerald-100/80 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                  Aktif
                </span>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
