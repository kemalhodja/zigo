"use client";

import { Check, Link2, Send, ShieldCheck, Unlink, UserCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useToast } from "@/components/ui/toast-system";

type PendingRequest = {
  id: string;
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
  incomingRequests: PendingRequest[];
  outgoingRequests: PendingRequest[];
  activeLinks: ActiveLink[];
  migrationPending?: boolean;
};

export function ParentStudentLinkPanel({ userRole }: { userRole: "student" | "parent" }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmUnlinkId, setConfirmUnlinkId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [identifierInput, setIdentifierInput] = useState("");
  const [state, setState] = useState<LinkStateResponse>({
    incomingRequests: [],
    outgoingRequests: [],
    activeLinks: [],
  });

  const loadLinks = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/family/student-link", { cache: "no-store" });
      if (!res.ok) {
        setLoadError("Bağlantı listesi yüklenemedi. Lütfen tekrar deneyin.");
        return;
      }
      const data = (await res.json()) as LinkStateResponse;
      setState(data);
    } catch {
      setLoadError("Ağ hatası nedeniyle bağlantı listesi alınamadı.");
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

  async function handleSendRequest(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = identifierInput.trim();
    if (cleaned.length < 2) {
      toast.error(
        userRole === "parent"
          ? "Lütfen öğrencinin e-posta adresini veya adını girin."
          : "Lütfen velinizin e-posta adresini veya adını girin.",
      );
      return;
    }
    const ok = await postAction({ action: "send_request", identifier: cleaned });
    if (ok) {
      setIdentifierInput("");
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
              {userRole === "student" ? "Veli Bağlantısı" : "Öğrenci Hesabı Bağla"}
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {userRole === "student"
                ? "Velinin e-postasıyla bağlantı isteği gönder veya gelen veli isteğini onayla."
                : "Öğrencinin e-posta adresi veya adıyla istek gönder; öğrenci onayladığında bağlanır."}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          KVKK Onaylı
        </span>
      </div>

      {loadError ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadLinks()}
            className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-black text-rose-700 shadow-xs hover:bg-rose-100"
          >
            Tekrar Dene
          </button>
        </div>
      ) : null}

      {/* Send Request Form (Both Student & Parent) */}
      <form onSubmit={handleSendRequest} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          maxLength={160}
          value={identifierInput}
          onChange={(e) => setIdentifierInput(e.target.value)}
          placeholder={
            userRole === "parent"
              ? "Öğrencinin e-posta adresi veya tam adı"
              : "Velinin e-posta adresi veya tam adı"
          }
          aria-label={
            userRole === "parent"
              ? "Öğrencinin e-posta adresi veya tam adı"
              : "Velinin e-posta adresi veya tam adı"
          }
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-night placeholder:text-xs placeholder:font-semibold placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || identifierInput.trim().length < 2}
          className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          İstek Gönder
        </button>
      </form>

      {/* Incoming Requests (Approve; Reject only for Parent) */}
      {state.incomingRequests.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-black uppercase tracking-wider text-amber-700">
            {userRole === "student" ? "Onay Bekleyen Veli İstekleri" : "Onay Bekleyen Öğrenci İstekleri"}
          </p>
          {state.incomingRequests.map((req) => (
            <div
              key={req.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3"
            >
              <div>
                <p className="text-sm font-black text-night">{req.counterpartName}</p>
                <p className="text-xs font-medium text-slate-600">
                  {userRole === "student"
                    ? "Hesabına veli olarak bağlanmak istiyor"
                    : "Seni velisi olarak eklemek istiyor"}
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
                {userRole === "parent" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void postAction({ action: "reject", linkId: req.id })}
                    className="tap-scale inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reddet
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Outgoing Requests */}
      {state.outgoingRequests.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-black uppercase tracking-wider text-slate-500">
            Gönderilen İstekler
          </p>
          {state.outgoingRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
            >
              <div>
                <p className="text-sm font-black text-night">{req.counterpartName}</p>
                <p className="text-xs font-medium text-slate-600">
                  {userRole === "parent"
                    ? "Öğrencinin onaylaması bekleniyor"
                    : "Velinin onaylaması bekleniyor"}
                </p>
              </div>
              {userRole === "parent" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void postAction({ action: "unlink", linkId: req.id })}
                  className="tap-scale rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  İptal Et
                </button>
              ) : (
                <span className="rounded-lg bg-slate-200/70 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                  Bekliyor
                </span>
              )}
            </div>
          ))}
        </div>
      ) : null}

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
                confirmUnlinkId === item.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setConfirmUnlinkId(null);
                        void postAction({ action: "unlink", linkId: item.id });
                      }}
                      className="tap-scale rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
                    >
                      Evet, Kes
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmUnlinkId(null)}
                      className="tap-scale rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                    >
                      Vazgeç
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmUnlinkId(item.id)}
                    className="tap-scale inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Bağlantıyı Kes
                  </button>
                )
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
